// Jatah libur petugas IPSRS (keputusan KA IPSRS 08-12-2026, temuan audit B2):
// setiap petugas berhak libur 2 hari dalam seminggu, sehingga hari tanpa LHI sampai
// 2 hari per minggu tidak dihitung tidak patuh. Satu minggu dihitung Senin sampai Minggu.
// Untuk rekap bulanan, minggu yang terpotong awal atau akhir bulan tetap mendapat jatah
// 2 hari untuk potongan minggu itu. Dipakai bersama oleh Monitoring, Rekap, dan Dashboard
// supaya ketiga angka selalu sama.
export const JATAH_LIBUR_PER_MINGGU = 2;

const DAY_MS = 86400000;

function dateMs(iso: string) {
  return Date.parse(String(iso).slice(0, 10) + "T00:00:00Z");
}

function isoOf(ms: number) {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Tanggal Senin pada minggu tanggal tersebut (format YYYY-MM-DD). */
export function seninMinggu(iso: string) {
  const ms = dateMs(iso);
  const dow = new Date(ms).getUTCDay(); // 0 Minggu, 1 Senin, ... 6 Sabtu
  const mundur = (dow + 6) % 7;
  return isoOf(ms - mundur * DAY_MS);
}

/**
 * Hitung hari wajib dan hari terisi dalam rentang [start, end] (termasuk kedua ujung),
 * dipotong per minggu Senin sampai Minggu.
 * wajib       : jumlah hari dikurangi jatah libur per potongan minggu (tidak pernah negatif)
 * terisiWajib : hari terisi yang dihitung terhadap hari wajib (paling banyak sama dengan wajib)
 * belum       : hari wajib yang belum terisi
 * hariIsi     : semua hari yang benar-benar ada LHI-nya
 */
export function hitungKepatuhan(hariTerisi: Set<string>, start: string, end: string) {
  let wajib = 0, terisiWajib = 0, hariIsi = 0;
  if (!start || !end || end < start) return { wajib, terisiWajib, belum: 0, hariIsi };
  const potongan = new Map<string, { n: number; f: number }>();
  for (let ms = dateMs(start); ms <= dateMs(end); ms += DAY_MS) {
    const iso = isoOf(ms);
    const key = seninMinggu(iso);
    const seg = potongan.get(key) || { n: 0, f: 0 };
    seg.n++;
    if (hariTerisi.has(iso)) { seg.f++; hariIsi++; }
    potongan.set(key, seg);
  }
  for (const seg of potongan.values()) {
    const w = Math.max(0, seg.n - JATAH_LIBUR_PER_MINGGU);
    wajib += w;
    terisiWajib += Math.min(seg.f, w);
  }
  return { wajib, terisiWajib, belum: Math.max(0, wajib - terisiWajib), hariIsi };
}

/**
 * Status satu hari untuk satu petugas.
 * SUDAH_ISI              : ada LHI pada tanggal itu
 * BELUM_TERJADI          : tanggal di masa depan
 * BELUM_ISI_JATAH_LIBUR  : belum ada LHI, tetapi jatah libur minggu itu belum habis
 *                          (hari kosong sejak Senin sebelum tanggal ini kurang dari 2)
 * BELUM_ISI              : belum ada LHI dan jatah libur minggu itu sudah habis
 */
export function statusHari(hariTerisi: Set<string>, tanggal: string, hariIni: string) {
  if (hariTerisi.has(tanggal)) return "SUDAH_ISI";
  if (tanggal > hariIni) return "BELUM_TERJADI";
  let kosong = 0;
  for (let ms = dateMs(seninMinggu(tanggal)); ms < dateMs(tanggal); ms += DAY_MS) {
    if (!hariTerisi.has(isoOf(ms))) kosong++;
  }
  return kosong < JATAH_LIBUR_PER_MINGGU ? "BELUM_ISI_JATAH_LIBUR" : "BELUM_ISI";
}
