// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.
import { categoryKind } from "./laporan-akses.ts";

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
export function isNewCategory(v:any){
 const n=normalizeCategory(v);
 const k=categoryKind(n);
 return MATERIAL_UNIT_REQUIRED_CATEGORIES.has(n)||k.spare||k.unit;
}
