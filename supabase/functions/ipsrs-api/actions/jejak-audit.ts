// Bagian dari fungsi server ipsrs-api: modul JEJAK AUDIT (10-12-2026, keputusan KA IPSRS: layar khusus KA).
// Aksi: apiGetJejakAudit, apiGetJejakAuditJenis, apiUnduhJejakAudit
// Hanya membaca audit_log; satu-satunya tulisan adalah catatan bahwa KA mengunduh jejak audit.
import { NOT_HANDLED } from "../lib/dispatch.ts";
import { audit } from "../lib/audit.ts";
import { fetchAllPages } from "../lib/util.ts";

const AKSI = new Set(["apiGetJejakAudit", "apiGetJejakAuditJenis", "apiUnduhJejakAudit"]);
const KOLOM = "audit_id,timestamp,staff_id,username,action,report_id,keterangan,field_changed,old_value,new_value,version_before,version_after";
const UKURAN_HALAMAN = 100;
const BATAS_UNDUH = 20000;

function tanggalWib(t: unknown, cadangan: string): string {
  const v = String(t || "");
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : cadangan;
}

function saringan(d: any) {
  const hariIni = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const awalBulan = hariIni.slice(0, 8) + "01";
  let dari = tanggalWib(d.dari, awalBulan), sampai = tanggalWib(d.sampai, hariIni);
  if (dari > sampai) [dari, sampai] = [sampai, dari];
  return {
    dari, sampai,
    staffId: String(d.staffId || "").trim().slice(0, 64),
    aksi: String(d.aksi || "").trim().slice(0, 64),
    cari: String(d.cari || "").trim().slice(0, 100),
  };
}

function terapkan(q: any, f: ReturnType<typeof saringan>) {
  q = q.gte("timestamp", f.dari + "T00:00:00+07:00").lte("timestamp", f.sampai + "T23:59:59.999+07:00");
  if (f.staffId) q = q.eq("staff_id", f.staffId);
  if (f.aksi) q = q.eq("action", f.aksi);
  // Tanda % dan _ di teks cari diperlakukan sebagai huruf biasa, bukan pola.
  if (f.cari) q = q.ilike("keterangan", "%" + f.cari.replace(/[\\%_]/g, (c) => "\\" + c) + "%");
  return q.order("timestamp", { ascending: false }).order("audit_id", { ascending: false });
}

export async function handleJejakAudit(a: string, d: any, s: any, db: any, _ctx: any, _req?: Request): Promise<any> {
  if (!AKSI.has(a)) return NOT_HANDLED;
  if (s.role !== "KA_IPSRS") return { ok: false, msg: "Jejak audit hanya dapat dibuka KA IPSRS." };

  if (a === "apiGetJejakAuditJenis") {
    const { data, error } = await db.from("audit_log_jenis").select("action,jumlah,terakhir").order("jumlah", { ascending: false });
    if (error) throw error;
    return { ok: true, data: data || [] };
  }

  const f = saringan(d || {});

  if (a === "apiGetJejakAudit") {
    const halaman = Math.max(0, Math.floor(Number(d && d.halaman) || 0));
    const awal = halaman * UKURAN_HALAMAN;
    // halaman-tunggal-aman: layar sengaja meminta 100 baris per halaman (range), jumlah total dari count.
    const { data, error, count } = await terapkan(db.from("audit_log").select(KOLOM, { count: "exact" }), f).range(awal, awal + UKURAN_HALAMAN - 1);
    if (error) throw error;
    return { ok: true, data: data || [], total: count || 0, halaman, ukuran: UKURAN_HALAMAN, saringan: f };
  }

  if (a !== "apiUnduhJejakAudit") return NOT_HANDLED;
  // apiUnduhJejakAudit: seluruh baris sesuai saringan (dibaca bertahap), dibatasi agar file tetap wajar.
  const { count, error: errHitung } = await terapkan(db.from("audit_log").select("audit_id", { count: "exact", head: true }), f);
  if (errHitung) throw errHitung;
  if ((count || 0) > BATAS_UNDUH) {
    return { ok: false, msg: "Hasil saringan " + count + " baris, melebihi batas unduh " + BATAS_UNDUH + " baris. Persempit tanggal atau pilih petugas/tindakan." };
  }
  const rows = await fetchAllPages(() => terapkan(db.from("audit_log").select(KOLOM), f));
  await audit(db, s, "JEJAK_AUDIT_DIUNDUH", null, "Mengunduh jejak audit " + f.dari + " sampai " + f.sampai + " (" + rows.length + " baris)");
  return { ok: true, data: rows, total: rows.length, saringan: f };
}
