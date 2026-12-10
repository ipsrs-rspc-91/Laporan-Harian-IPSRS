// Bagian dari fungsi server ipsrs-api: kerangka modul aksi baru.
// Salin menjadi supabase/functions/ipsrs-api/actions/<nama-modul>.ts, lalu daftarkan handleContoh
// di ACTION_MODULES (index.ts). Aksi: apiContohDaftar
import { NOT_HANDLED } from "../lib/dispatch.ts";
import { audit } from "../lib/audit.ts";

const AKSI = new Set(["apiContohDaftar"]);

export async function handleContoh(a: string, d: any, s: any, db: any, _ctx: any, _req?: Request): Promise<any> {
  // Baris pertama wajib: aksi yang bukan milik modul ini langsung dilewatkan, sehingga modul lain tidak terpengaruh.
  if (!AKSI.has(a)) return NOT_HANDLED;

  if (a === "apiContohDaftar") {
    // Hak akses diperiksa di server, bukan di tampilan.
    if (s.role !== "KA_IPSRS") return { ok: false, msg: "Hanya KA IPSRS yang dapat membuka data ini." };
    const { data, error } = await db.from("contoh_tabel").select("id,nama").order("id");
    if (error) throw error;
    await audit(db, s, "CONTOH_DIBUKA", null, "Membuka daftar contoh");
    return { ok: true, data: data || [] };
  }
  return NOT_HANDLED;
}
