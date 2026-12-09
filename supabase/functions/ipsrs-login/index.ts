// Fungsi server LOGIN IPSRS (09-12-2026, temuan audit R43, keputusan KA IPSRS: penyelesaian profesional).
// Menggantikan daftar nama login yang dulu tertulis di frontend/modules/auth/auth.js.
//
// Alur: tampilan mengirim nama dan password ke sini. Server mencari email akun lewat
// public.resolve_login_email (nama panggilan di staff_login_alias, kode petugas, atau email lama),
// lalu login ke Supabase Auth di sisi server dan mengembalikan token sesi ke tampilan.
// Pengaman:
//  1. Pesan gagal SAMA untuk nama yang tidak dikenal dan password salah, dengan waktu jawab minimal yang sama,
//     sehingga nama login tidak bisa ditebak dari pesan maupun lamanya jawaban.
//  2. Batas percobaan gagal: 8 kali per nama dan 30 kali per alamat dalam 15 menit (lhi_login_gate).
//  3. IP dan nama asli tidak disimpan; yang dicatat hanya hash dengan garam rahasia server.
import { createClient } from "npm:@supabase/supabase-js@2.116.0";

const encoder = new TextEncoder();
const PESAN_GAGAL = "Username atau password salah.";
const PESAN_SIBUK = "Server login sedang sibuk. Silakan coba lagi sebentar.";
const PESAN_BATAS = "Terlalu banyak percobaan login. Silakan coba lagi setelah 15 menit.";
const WAKTU_MINIMAL_GAGAL_MS = 900;

// Temuan R137 (09-12-2026): bila secret LHI_ALLOWED_ORIGINS kosong, dulu semua asal diterima.
// Sekarang bawaannya alamat aplikasi resmi; secret hanya dipakai untuk menambah atau mengganti daftar.
const ASAL_APLIKASI_RESMI = "https://laporan-harian-ipsrs.rspc.workers.dev";

function corsFor(origin: string | null) {
  const allowed = new Set(
    String(Deno.env.get("LHI_ALLOWED_ORIGINS") || ASAL_APLIKASI_RESMI)
      .split(",").map((value) => value.trim()).filter(Boolean),
  );
  if (!origin || (allowed.size > 0 && !allowed.has(origin))) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "600",
    "Vary": "Origin",
  };
}

function response(body: unknown, status: number, cors: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store, max-age=0", "Pragma": "no-cache" },
  });
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function normalizeName(value: unknown) {
  return String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

async function waitUntil(startedAt: number, minimumMs: number) {
  const left = minimumMs - (Date.now() - startedAt) + Math.floor(Math.random() * 150);
  if (left > 0) await new Promise((resolve) => setTimeout(resolve, left));
}

Deno.serve(async (req: Request) => {
  const cors = corsFor(req.headers.get("origin"));
  if (!cors) return new Response("Forbidden origin.", { status: 403 });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return response({ ok: false, msg: "Method not allowed." }, 405, cors);

  const startedAt = Date.now();
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const publishableKey = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}")["default"]
      || Deno.env.get("SUPABASE_ANON_KEY");
    if (!url || !serviceKey || serviceKey.length < 32 || !publishableKey) {
      return response({ ok: false, msg: PESAN_SIBUK }, 503, cors);
    }

    const body = await req.json().catch(() => ({}));
    const name = normalizeName(body?.username);
    const password = String(body?.password ?? "");
    if (!name || !password || name.length > 100 || password.length > 200) {
      await waitUntil(startedAt, WAKTU_MINIMAL_GAGAL_MS);
      return response({ ok: false, msg: PESAN_GAGAL }, 401, cors);
    }

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    // Hanya header yang ditimpa oleh Cloudflare; header lain bisa dipalsukan pengirim.
    const address = String(req.headers.get("cf-connecting-ip") || "tanpa-alamat").trim();
    const ipHash = await sha256(serviceKey + ":login-ip:" + address);
    const nameHash = await sha256(serviceKey + ":login-nama:" + name);

    const gate = await admin.rpc("lhi_login_gate", { p_ip_hash: ipHash, p_name_hash: nameHash });
    if (gate.error) return response({ ok: false, msg: PESAN_SIBUK }, 503, cors);
    if (!gate.data?.allowed) {
      await waitUntil(startedAt, WAKTU_MINIMAL_GAGAL_MS);
      return response({ ok: false, msg: PESAN_BATAS }, 429, cors);
    }

    const resolved = await admin.rpc("resolve_login_email", { p_name: name });
    if (resolved.error) return response({ ok: false, msg: PESAN_SIBUK }, 503, cors);
    const email = typeof resolved.data === "string" ? resolved.data : "";

    let session: any = null;
    if (email) {
      const authClient = createClient(url, publishableKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const signIn = await authClient.auth.signInWithPassword({ email, password });
      if (signIn.error) {
        const status = Number((signIn.error as any).status || 0);
        // Gangguan Supabase Auth (batas permintaan atau server) bukan kesalahan petugas: tidak dihitung gagal.
        if (status === 429 || status >= 500) return response({ ok: false, msg: PESAN_SIBUK }, 503, cors);
      } else {
        session = signIn.data?.session || null;
      }
    }

    if (!session) {
      await admin.rpc("lhi_login_record", { p_ip_hash: ipHash, p_name_hash: nameHash, p_success: false });
      await waitUntil(startedAt, WAKTU_MINIMAL_GAGAL_MS);
      return response({ ok: false, msg: PESAN_GAGAL }, 401, cors);
    }

    await admin.rpc("lhi_login_record", { p_ip_hash: ipHash, p_name_hash: nameHash, p_success: true });
    return response({
      ok: true,
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_in: session.expires_in,
      expires_at: session.expires_at,
      token_type: session.token_type,
    }, 200, cors);
  } catch {
    return response({ ok: false, msg: PESAN_SIBUK }, 503, cors);
  }
});
