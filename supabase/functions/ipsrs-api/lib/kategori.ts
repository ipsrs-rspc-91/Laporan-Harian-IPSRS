// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.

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
export function normalizeCategory(v:any){return String(v||"").trim().replace(/\s+/g," ").toUpperCase()}
// Daftar resmi 12 kategori (keputusan KA IPSRS 10-12-2026) tidak punya kategori khusus penggantian. Data SPARE PART /
// MATERIAL / UNIT wajib bila petugas memilih "dengan penggantian" untuk PEMELIHARAAN atau PERBAIKAN (DenganPenggantian),
// sama dengan isPenggantianCategory_ di frontend/modules/laporan-input/kategori-spmu.js.
export const KATEGORI_BERPENGGANTIAN=new Set(["PEMELIHARAAN","PERBAIKAN"]);
export function wajibSpmu(p:any){
 return p?.DenganPenggantian===true && KATEGORI_BERPENGGANTIAN.has(normalizeCategory(p?.Kategori));
}
