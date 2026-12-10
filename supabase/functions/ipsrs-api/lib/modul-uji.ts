// Bagian dari fungsi server ipsrs-api: saklar modul uji coba (MASTER_PROJECT Bagian 6.4, 10-12-2026).
// Dipakai aksi server modul baru untuk menolak akun yang belum berhak selama modul masih diuji,
// dan untuk mencatat error server modul sebagai dasar hitungan 30 hari lancar.

export const TAHAP_MODUL = ["UJI_KA", "BERTAHAP", "SEMUA", "TETAP"];
export const HARI_PEMANTAUAN = 30;

/** Boleh tidaknya akun ini memakai modul pada tahapnya sekarang. Modul tanpa saklar dianggap belum boleh. */
export function bolehPakai(baris: any, s: any): boolean {
  if (!baris) return false;
  if (s?.role === "KA_IPSRS") return true;
  if (baris.tahap === "SEMUA" || baris.tahap === "TETAP") return true;
  if (baris.tahap === "BERTAHAP") return Array.isArray(baris.petugas_terpilih) && baris.petugas_terpilih.includes(String(s?.staff_id || ""));
  return false;
}

/** Penjaga aksi server modul uji: null bila boleh, atau jawaban penolakan. */
export async function jagaModulUji(db: any, kode: string, s: any): Promise<any> {
  const { data, error } = await db.from("modul_uji").select("kode,tahap,petugas_terpilih").eq("kode", kode).maybeSingle();
  if (error) throw error;
  return bolehPakai(data, s) ? null : { ok: false, code: "MODUL_UJI_TERTUTUP", msg: "Fitur ini masih dalam uji coba dan belum dibuka untuk akun Anda." };
}

/** Catat error server modul uji (tidak pernah melempar error baru). */
export async function catatErrorServerModul(db: any, kode: string, s: any, err: any) {
  try {
    await db.from("modul_uji_error").insert({ kode, sumber: "SERVER", staff_id: s?.staff_id || null, pesan: String(err?.message || err).slice(0, 500) });
  } catch (_e) { /* pencatatan error tidak boleh menggagalkan jawaban */ }
}

/** Jumlah hari penuh tanpa error sejak pemantauan dimulai (atau sejak error terakhir). */
export function hariLancar(mulaiPantauAt: string | null, errorTerakhirAt: string | null, sekarang = Date.now()): number {
  if (!mulaiPantauAt) return 0;
  const mulai = Math.max(Date.parse(mulaiPantauAt), errorTerakhirAt ? Date.parse(errorTerakhirAt) : 0);
  return Number.isFinite(mulai) ? Math.max(0, Math.floor((sekarang - mulai) / 86400000)) : 0;
}
