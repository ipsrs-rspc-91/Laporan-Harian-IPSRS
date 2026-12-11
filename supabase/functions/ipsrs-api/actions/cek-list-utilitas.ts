// Bagian dari fungsi server ipsrs-api: modul uji coba Cek List Utilitas (MASTER_PROJECT Bagian 6.4).
// Aksi: apiCekListShift. Minimal 1 cek list ronde LVMDP + Gardu PLN + Chiller pada setiap shift
// (keputusan KA IPSRS 12-12-2026).
// Pembagian waktu shift untuk perhitungan (WIB): jam koordinasi serah terima dihitung untuk shift yang masuk.
//   Pagi  07:00 sampai 13:30 (dinas 07:00-14:00)
//   Siang 13:30 sampai 20:00 (dinas 13:30-20:30)
//   Malam 20:00 sampai 07:00 hari berikutnya (dinas 20:00-07:30), tercatat pada tanggal mulai shift.
// Peringatan berlaku 60 menit sebelum batas akhir shift bila shift itu belum ada cek list.
import { NOT_HANDLED } from "../lib/dispatch.ts";
import { jagaModulUji, catatErrorServerModul } from "../lib/modul-uji.ts";
import { fetchAllPages } from "../lib/util.ts";

const KODE = "cek-list-utilitas";
const AREA = "Cek List Utilitas";
const ITEM = "Cek List LVMDP + Gardu PLN + Chiller";
const MENIT_PERINGATAN = 60;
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
    item: ITEM,
    shift: { tanggal: berjalan.tanggal, kode: berjalan.kode, nama: shBerjalan.nama, dinas: shBerjalan.dinas,
      hitung: jamMenit(shBerjalan.mulai) + "-" + jamMenit(shBerjalan.selesai), sudah, sisa_menit: sisa,
      peringatan: !sudah && sisa <= MENIT_PERINGATAN },
    terlewat, hari_riwayat: HARI_RIWAYAT,
  };
}

export async function handleCekListUtilitas(a: string, _d: any, s: any, db: any, _ctx: any, _req?: Request): Promise<any> {
  if (a !== "apiCekListShift") return NOT_HANDLED;
  const tolak = await jagaModulUji(db, KODE, s);
  if (tolak) return tolak;
  try {
    const dari = tambahHari(sekarangWib().tanggal, -(HARI_RIWAYAT + 1));
    const data = await fetchAllPages(() => db.from("reports").select("tanggal,pukul").eq("area_kerja", AREA).eq("item", ITEM)
      .is("deleted_at", null).gte("tanggal", dari).order("tanggal", { ascending: true }));
    return { ok: true, ...hitungStatus(data || []) };
  } catch (e) {
    await catatErrorServerModul(db, KODE, s, e);
    throw e;
  }
}
