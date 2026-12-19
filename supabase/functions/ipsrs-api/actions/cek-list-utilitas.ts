// Bagian dari fungsi server ipsrs-api: modul uji coba Cek List Utilitas (MASTER_PROJECT Bagian 6.4).
// Aksi: apiCekListShift, apiCekListData. Minimal 1 cek list (item apa pun di area Cek List Utilitas) pada setiap shift
// (keputusan KA IPSRS 12-12-2026). Peringatan tampil selama shift berjalan belum ada cek list, termasuk saat login.
// Pembagian waktu shift untuk perhitungan (WIB): jam koordinasi serah terima dihitung untuk shift yang masuk.
//   Pagi  07:00 sampai 13:30 (dinas 07:00-14:00)
//   Siang 13:30 sampai 20:00 (dinas 13:30-20:30)
//   Malam 20:00 sampai 07:00 hari berikutnya (dinas 20:00-07:30), tercatat pada tanggal mulai shift.
import { NOT_HANDLED } from "../lib/dispatch.ts";
import { jagaModulUji, catatErrorServerModul } from "../lib/modul-uji.ts";
import { fetchAllPages } from "../lib/util.ts";
import { reportPolicyBatch } from "../lib/laporan-akses.ts";

const KODE = "cek-list-utilitas";
const AREA = "Cek List Utilitas";
const HARI_RIWAYAT = 7;
export const SHIFT = [
  { kode: "PAGI", nama: "Pagi", mulai: 420, selesai: 810, dinas: "07:00-14:00" },
  { kode: "SIANG", nama: "Siang", mulai: 810, selesai: 1200, dinas: "13:30-20:30" },
  { kode: "MALAM", nama: "Malam", mulai: 1200, selesai: 1860, dinas: "20:00-07:30" },
];

function tambahHari(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function jamMenit(m: number) {
  const x = ((m % 1440) + 1440) % 1440;
  return String(Math.floor(x / 60)).padStart(2, "0") + ":" + String(x % 60).padStart(2, "0");
}
/** Shift untuk tanggal (YYYY-MM-DD) dan pukul (HH:MM) WIB: { tanggal shift, kode }. */
export function shiftDari(tanggal: string, pukul: string) {
  const [h, mi] = String(pukul || "00:00").split(":").map((x) => Number(x) || 0);
  const m = h * 60 + mi;
  if (m >= 420 && m < 810) return { tanggal, kode: "PAGI" };
  if (m >= 810 && m < 1200) return { tanggal, kode: "SIANG" };
  if (m >= 1200) return { tanggal, kode: "MALAM" };
  return { tanggal: tambahHari(tanggal, -1), kode: "MALAM" };
}
/** Menit sejak tengah malam tanggal shift sampai batas akhir shift. */
function batasAkhir(tanggalShift: string, kode: string) {
  const sh = SHIFT.find((x) => x.kode === kode)!;
  return Date.parse(tanggalShift + "T00:00:00+07:00") + sh.selesai * 60000;
}
function sekarangWib(now = Date.now()) {
  const w = new Date(now + 7 * 3600000);
  return { tanggal: w.toISOString().slice(0, 10), pukul: w.toISOString().slice(11, 16) };
}

/** Status cek list per shift: shift berjalan dan shift yang terlewat dalam beberapa hari terakhir. */
export function hitungStatus(laporan: { tanggal: string; pukul: string }[], now = Date.now()) {
  const ada = new Set(laporan.map((r) => { const s = shiftDari(String(r.tanggal), String(r.pukul || "").slice(0, 5)); return s.tanggal + "|" + s.kode; }));
  const kini = sekarangWib(now);
  const berjalan = shiftDari(kini.tanggal, kini.pukul);
  const shBerjalan = SHIFT.find((x) => x.kode === berjalan.kode)!;
  const akhir = batasAkhir(berjalan.tanggal, berjalan.kode);
  const sisa = Math.max(0, Math.ceil((akhir - now) / 60000));
  const sudah = ada.has(berjalan.tanggal + "|" + berjalan.kode);
  const terlewat: any[] = [];
  for (let i = HARI_RIWAYAT; i >= 0; i--) {
    const t = tambahHari(berjalan.tanggal, -i);
    for (const sh of SHIFT) {
      if (batasAkhir(t, sh.kode) > now) continue;
      if (batasAkhir(t, sh.kode) < now - HARI_RIWAYAT * 86400000) continue;
      if (!ada.has(t + "|" + sh.kode)) terlewat.push({ tanggal: t, shift: sh.nama, dinas: sh.dinas });
    }
  }
  return {
    area: AREA,
    shift: { tanggal: berjalan.tanggal, kode: berjalan.kode, nama: shBerjalan.nama, dinas: shBerjalan.dinas,
      hitung: jamMenit(shBerjalan.mulai) + "-" + jamMenit(shBerjalan.selesai), sudah, sisa_menit: sisa,
      peringatan: !sudah },
    terlewat, hari_riwayat: HARI_RIWAYAT,
  };
}

// ---------- Data angka cek list untuk unduhan dan grafik (keputusan KA IPSRS 12-12-2026) ----------
// Angka dibaca dari kolom Tindakan laporan Cek List yang berformat baku (diisi otomatis oleh jendela cek list),
// sehingga satu sumber dengan laporan: laporan yang diedit atau dihapus otomatis ikut. Catatan lama yang ditulis
// bebas tidak dibaca dan hanya dihitung jumlahnya.
// Batas maksimal dari KA IPSRS; Tekanan Pompa belum punya batas.
export const PARAMETER = [
  { cek: "LVMDP", label: "LVMDP", kode: "suhuTrafo", nama: "Suhu Trafo", satuan: "°C", batas: 80 },
  { cek: "LVMDP", label: "LVMDP", kode: "suhuRuangan", nama: "Suhu Ruangan", satuan: "°C", batas: 45 },
  { cek: "LVMDP", label: "LVMDP", kode: "ampereTertinggi", nama: "Ampere Tertinggi", satuan: "A", batas: 1200 },
  { cek: "CHILLER", label: "Chiller", kode: "suhuIn", nama: "Suhu In", satuan: "°C", batas: 20 },
  { cek: "CHILLER", label: "Chiller", kode: "suhuOut", nama: "Suhu Out", satuan: "°C", batas: 20 },
  { cek: "CHILLER", label: "Chiller", kode: "tekananPompa", nama: "Tekanan Pompa", satuan: "bar", batas: null },
  { cek: "CHILLER", label: "Chiller", kode: "discharge", nama: "Discharge", satuan: "psi", batas: 400 },
  { cek: "CHILLER", label: "Chiller", kode: "suction", nama: "Suction", satuan: "psi", batas: 120 },
];
const MAKS_HARI_DATA = 400;

function lolosRegex(t: string) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
/** Baca angka dari Tindakan berformat baku, contoh "LVMDP: Suhu Trafo 45 °C; ... Chiller: Suhu In 12 °C; ...". */
export function bacaTindakan(teks: string) {
  const hasil: Record<string, number> = {};
  const t = String(teks || "");
  for (const label of ["LVMDP", "Chiller"]) {
    const bagian = new RegExp("(?:^|[.\\s])" + label + ":\\s*([^.]*)", "i").exec(t);
    if (!bagian) continue;
    for (const p of PARAMETER.filter((x) => x.label === label)) {
      const m = new RegExp(lolosRegex(p.nama) + "\\s+(-?\\d+(?:,\\d+)?)", "i").exec(bagian[1]);
      if (m) hasil[p.cek + "." + p.kode] = Number(m[1].replace(",", "."));
    }
  }
  return hasil;
}
// Tanggal harus nyata (2026-02-31 ditolak) agar tidak menjadi error server yang merusak hitungan hari lancar (audit 12-12-2026).
function tanggalSah(v: any) {
  const t = String(v || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return "";
  const d = new Date(t + "T00:00:00Z");
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === t ? t : "";
}

export async function handleCekListUtilitas(a: string, d: any, s: any, db: any, _ctx: any, _req?: Request): Promise<any> {
  if (a !== "apiCekListShift" && a !== "apiCekListData") return NOT_HANDLED;
  // Grafik Cek List (apiCekListData) dibuka untuk semua petugas yang login (keputusan KA IPSRS 19-12-2026) agar bisa
  // memantau bersama dan memberi saran. Form Input Cek List dan pengingat per shift (apiCekListShift) tetap
  // mengikuti saklar modul uji. Nama, status, dan keterangan di grafik tetap mengikuti hak lihat laporan.
  if (a === "apiCekListShift") {
    const tolak = await jagaModulUji(db, KODE, s);
    if (tolak) return tolak;
  }
  if (a === "apiCekListData") {
    try {
      const kini = sekarangWib().tanggal;
      if ((d?.sampai && !tanggalSah(d.sampai)) || (d?.dari && !tanggalSah(d.dari))) return { ok: false, msg: "Tanggal tidak sah." };
      const sampai = tanggalSah(d?.sampai) || kini;
      const dari = tanggalSah(d?.dari) || tambahHari(sampai, -29);
      if (dari > sampai) return { ok: false, msg: "Tanggal awal tidak boleh setelah tanggal akhir." };
      if ((Date.parse(sampai) - Date.parse(dari)) / 86400000 > MAKS_HARI_DATA) return { ok: false, msg: "Rentang paling lama " + MAKS_HARI_DATA + " hari." };
      const laporan = await fetchAllPages(() => db.from("reports")
        .select("report_id,tanggal,pukul,nama_snapshot,staff_id,role_snapshot,status,keterangan,tindakan")
        .eq("area_kerja", AREA).is("deleted_at", null).gte("tanggal", dari).lte("tanggal", sampai)
        .order("tanggal", { ascending: true }).order("pukul", { ascending: true }));
      // Angka utilitas dipakai bersama, tetapi nama petugas, status, dan keterangan mengikuti hak lihat laporan
      // (Laporan Tim, laporan KA IPSRS), sama dengan Daftar Laporan (temuan audit 12-12-2026).
      // Tabel lvmdp_pengukuran berisi angka LVMDP yang dibaca dari laporan Cek List Utilitas lama (teks bebas, tanpa
      // angka baku). Audit 16-12-2026: hanya dipakai untuk laporan yang masih aktif di rentang ini dan TIDAK punya angka
      // baku, agar satu pengukuran tidak terhitung dua kali dan laporan yang dihapus tidak ikut tampil.
      const pengukuranLvmdp = await fetchAllPages(() => db.from("lvmdp_pengukuran")
        .select("report_id,tanggal,pukul,suhu_trafo_c,ampere_tertinggi_a,klasifikasi_arus")
        .gte("tanggal", dari).lte("tanggal", sampai)
        .order("tanggal", { ascending: true }).order("pukul", { ascending: true }));
      const hak = await reportPolicyBatch(db, s, laporan);
      const baris: any[] = [];
      const tanpaAngkaId = new Set<string>();
      for (const r of laporan) {
        const nilai = bacaTindakan(r.tindakan);
        if (!Object.keys(nilai).length) { tanpaAngkaId.add(String(r.report_id)); continue; }
        const pukul = String(r.pukul || "").slice(0, 5);
        const sh = shiftDari(String(r.tanggal), pukul);
        const terlihat = hak.visible.has(String(r.report_id || ""));
        baris.push({ report_id: terlihat ? r.report_id : null, tanggal: r.tanggal, pukul, shift_tanggal: sh.tanggal,
          shift: (SHIFT.find((x) => x.kode === sh.kode) || { nama: sh.kode }).nama,
          petugas: terlihat ? (r.nama_snapshot || r.staff_id || "") : "Petugas lain",
          status: terlihat ? (r.status || "") : "", keterangan: terlihat ? (r.keterangan || "") : "", nilai });
      }
      const lvmdp: any[] = [];
      for (const z of (pengukuranLvmdp || [])) {
        const id = String(z.report_id || "");
        if (!tanpaAngkaId.has(id)) continue;
        tanpaAngkaId.delete(id);
        const pukul = String(z.pukul || "").slice(0, 5);
        const sh = shiftDari(String(z.tanggal), pukul);
        lvmdp.push({ tanggal: z.tanggal, pukul, shift: (SHIFT.find((x) => x.kode === sh.kode) || { nama: sh.kode }).nama,
          suhu_trafo_c: z.suhu_trafo_c, ampere_tertinggi_a: z.ampere_tertinggi_a, klasifikasi_arus: z.klasifikasi_arus });
      }
      return { ok: true, dari, sampai, parameter: PARAMETER, data: baris, lvmdp_pengukuran: lvmdp, tanpa_angka: tanpaAngkaId.size };
    } catch (e) {
      await catatErrorServerModul(db, KODE, s, e);
      throw e;
    }
  }
  try {
    const dari = tambahHari(sekarangWib().tanggal, -(HARI_RIWAYAT + 1));
    const data = await fetchAllPages(() => db.from("reports").select("tanggal,pukul").eq("area_kerja", AREA)
      .is("deleted_at", null).gte("tanggal", dari).order("tanggal", { ascending: true }));
    const hasil = hitungStatus(data || []);
    // Daftar shift terlewat hanya untuk KA IPSRS (temuan audit 12-12-2026: dulu dikirim ke semua akun, hanya disembunyikan di layar).
    if (s?.role !== "KA_IPSRS") hasil.terlewat = [];
    return { ok: true, ...hasil };
  } catch (e) {
    await catatErrorServerModul(db, KODE, s, e);
    throw e;
  }
}
