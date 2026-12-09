// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.

export const SPARE_PART_NEW_CATEGORIES=new Set(["PEMELIHARAAN RUTIN SESUAI JADWAL DENGAN PENGGANTIAN SPARE PART BARU","PEMELIHARAAN DILUAR JADWAL RUTIN DENGAN PENGGANTIAN SPARE PART BARU","PERBAIKAN DENGAN PENGGANTIAN SPARE PART BARU"]);
export const UNIT_NEW_CATEGORIES=new Set(["PENGGANTIAN ATAU PEMASANGAN UNIT /ALAT BARU (PERBAIKAN ATAU PASANG BARU)"]);
export function materialUnitKind(p:any){
 const k=normalizeCategory(p?.SparePartUnitKind);
 return k==="UNIT"?"UNIT":k==="SPARE PART / MATERIAL"?"SPARE PART / MATERIAL":"";
}
export function materialUnitStatus(p:any){
 const s=normalizeCategory(p?.SparePartUnitStatus);
 const allowed=new Set([
   "BARU",
   "KANIBAL",
   "DARI UNIT / RUANGAN LAIN",
   "LAINNYA"
 ]);
 return allowed.has(s) ? s : "";
}
// Canonical replacement categories. Historical aliases remain valid for old reports.
export const MATERIAL_UNIT_REQUIRED_CATEGORIES=new Set([
 "PEMELIHARAAN RUTIN SESUAI JADWAL DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT",
 "PEMELIHARAAN DILUAR JADWAL RUTIN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT",
 "PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL / UNIT",
 "PENGGANTIAN ATAU PEMASANGAN UNIT / ALAT",
 "PEMELIHARAAN RUTIN SESUAI JADWAL DENGAN PENGGANTIAN SPARE PART / MATERIAL",
 "PEMELIHARAAN DILUAR JADWAL RUTIN DENGAN PENGGANTIAN SPARE PART / MATERIAL",
 "PERBAIKAN DENGAN PENGGANTIAN SPARE PART / MATERIAL"
]);
export function normalizeCategory(v:any){return String(v||"").trim().replace(/\s+/g," ").toUpperCase()}
// Kategori yang mewajibkan data SPARE PART / MATERIAL / UNIT; sama persis dengan isPenggantianCategory_ di tampilan
// (frontend/modules/laporan-input/kategori-spmu.js). Nama kategori lama di categoryKind hanya untuk membaca laporan lama:
// database menolak nama itu untuk laporan baru sejak 11-10-2026 (pembersihan penutup audit 10-12-2026).
export function isNewCategory(v:any){
 return MATERIAL_UNIT_REQUIRED_CATEGORIES.has(normalizeCategory(v));
}
// Jenis barang baru menurut kategori lama (dipindah dari laporan-akses.ts 08-12-2026).
export function categoryKind(v:any){const n=normalizeCategory(v);return{spare:SPARE_PART_NEW_CATEGORIES.has(n),unit:UNIT_NEW_CATEGORIES.has(n)}}
