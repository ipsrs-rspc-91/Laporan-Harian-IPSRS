// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.
import { SPARE_PART_NEW_CATEGORIES, UNIT_NEW_CATEGORIES, isNewCategory, materialUnitKind, normalizeCategory } from "./kategori.ts";
import { OWNER_ROLE_CACHE_TTL, PERMISSION_CACHE_TTL, accessSettingCache, reportOwnerRoleCache } from "./cache.ts";
import { label } from "./util.ts";

export function categoryKind(v:any){const n=normalizeCategory(v);return{spare:SPARE_PART_NEW_CATEGORIES.has(n),unit:UNIT_NEW_CATEGORIES.has(n)}}
export async function reportOwnerRole(db:any,staffId:string){
 const k=String(staffId||"").trim();
 if(!k)return "";
 const hit=reportOwnerRoleCache.get(k);
 if(hit&&Date.now()-hit.at<OWNER_ROLE_CACHE_TTL)return hit.value;
 const {data,error}=await db.from("staff").select("role,status").eq("staff_id",k).maybeSingle();
 if(error)throw error;
 const value=String(data?.status==="Aktif"?data?.role||"": "").toUpperCase();
 reportOwnerRoleCache.set(k,{at:Date.now(),value});
 return value;
}
export function map(r:any,canEdit=false){return{CanEdit:!!canEdit,ID:r.report_id,report_id:r.report_id,StaffID:r.staff_id,Petugas:r.nama_snapshot||r.pelapor||r.created_by_name||r.staff_id,Nama:r.nama_snapshot||r.created_by_name||r.staff_id,Bidang:r.bidang_snapshot||"",Role:r.role_snapshot||"",RoleLabel:label(r.role_snapshot||""),Tanggal:r.tanggal,Pelapor:r.pelapor,Pukul:r.pukul,NoLK:r.nolk,Ruang:r.ruang,MasalahKegiatan:r.masalah_kegiatan,Tindakan:r.tindakan,Status:r.status,Keterangan:r.keterangan,Kategori:r.kategori,AreaKerja:r.area_kerja,Item:r.item,SparePartUnitKind:r.spare_part_unit_kind,SparePartUnitStatus:r.spare_part_unit_status,SparePartUnit:r.spare_part_unit,Type:r.type,Jumlah:r.jumlah,UnitStatus:r.unit_status||(r.spare_part_unit_kind==="UNIT"?r.spare_part_unit_status:null),UnitName:r.unit_name||(r.spare_part_unit_kind==="UNIT"?r.spare_part_unit:null),UnitType:r.unit_type||(r.spare_part_unit_kind==="UNIT"?r.type:null),UnitJumlah:r.unit_jumlah??(r.spare_part_unit_kind==="UNIT"?r.jumlah:null),SparePartMaterialStatus:r.spare_part_material_status||(r.spare_part_unit_kind==="SPARE PART / MATERIAL"?r.spare_part_unit_status:null),SparePartMaterial:r.spare_part_material||(r.spare_part_unit_kind==="SPARE PART / MATERIAL"?r.spare_part_unit:null),SparePartMaterialType:r.spare_part_material_type||(r.spare_part_unit_kind==="SPARE PART / MATERIAL"?r.type:null),SparePartMaterialJumlah:r.spare_part_material_jumlah??(r.spare_part_unit_kind==="SPARE PART / MATERIAL"?r.jumlah:null),created_at:r.created_at,updated_at:r.updated_at,created_by_username:r.created_by_username,created_by_staff_id:r.created_by_staff_id,created_by_name:r.created_by_name,created_by_role:r.created_by_role,updated_by_staff_id:r.updated_by_staff_id,updated_by_name:r.updated_by_name,updated_by_role:r.updated_by_role,version:r.version}}
export const REPORT_EDITABLE_FIELDS=["Tanggal","Pelapor","Pukul","NoLK","Ruang","MasalahKegiatan","Tindakan","Status","Keterangan","Kategori","AreaKerja","Item","SparePartUnitKind","SparePartUnitStatus","SparePartUnit","Type","Jumlah","UnitStatus","UnitName","UnitType","UnitJumlah","SparePartMaterialStatus","SparePartMaterial","SparePartMaterialType","SparePartMaterialJumlah","JadwalKerja","RencanaKegiatan","TargetPekerjaan","RealisasiPekerjaan","HasilPencapaian","StatusPencapaian","Kendala","TindakLanjut","WaktuMulai","WaktuSelesai"];
export async function accessSetting(db:any,key:string,def="NONAKTIF"){
 const k=String(key||"");
 const hit=accessSettingCache.get(k);
 if(hit&&Date.now()-hit.at<PERMISSION_CACHE_TTL)return hit.value;
 const {data,error}=await db.from("access_settings").select("value").eq("key",k).maybeSingle();
 if(error)throw error;
 const value=String(data?.value||def).toUpperCase();
 accessSettingCache.set(k,{at:Date.now(),value});
 return value;
}
export function effectivePayload(old:any,p:any){const e:any={Tanggal:old.tanggal,Pelapor:old.pelapor,Pukul:old.pukul,NoLK:old.nolk,Ruang:old.ruang,MasalahKegiatan:old.masalah_kegiatan,Tindakan:old.tindakan,Status:old.status,Keterangan:old.keterangan,Kategori:old.kategori,AreaKerja:old.area_kerja,Item:old.item,SparePartUnitKind:old.spare_part_unit_kind,SparePartUnitStatus:old.spare_part_unit_status,SparePartUnit:old.spare_part_unit,Type:old.type,Jumlah:old.jumlah,UnitStatus:old.unit_status||(old.spare_part_unit_kind==="UNIT"?old.spare_part_unit_status:""),UnitName:old.unit_name||(old.spare_part_unit_kind==="UNIT"?old.spare_part_unit:""),UnitType:old.unit_type||(old.spare_part_unit_kind==="UNIT"?old.type:""),UnitJumlah:old.unit_jumlah??(old.spare_part_unit_kind==="UNIT"?old.jumlah:null),SparePartMaterialStatus:old.spare_part_material_status||(old.spare_part_unit_kind==="SPARE PART / MATERIAL"?old.spare_part_unit_status:""),SparePartMaterial:old.spare_part_material||(old.spare_part_unit_kind==="SPARE PART / MATERIAL"?old.spare_part_unit:""),SparePartMaterialType:old.spare_part_material_type||(old.spare_part_unit_kind==="SPARE PART / MATERIAL"?old.type:""),SparePartMaterialJumlah:old.spare_part_material_jumlah??(old.spare_part_unit_kind==="SPARE PART / MATERIAL"?old.jumlah:null),JadwalKerja:old.jadwal_kerja,RencanaKegiatan:old.rencana_kegiatan,TargetPekerjaan:old.target_pekerjaan,RealisasiPekerjaan:old.realisasi_pekerjaan,HasilPencapaian:old.hasil_pencapaian,StatusPencapaian:old.status_pencapaian,Kendala:old.kendala,TindakLanjut:old.tindak_lanjut,WaktuMulai:old.waktu_mulai,WaktuSelesai:old.waktu_selesai};for(const k of REPORT_EDITABLE_FIELDS)if(Object.prototype.hasOwnProperty.call(p,k))e[k]=p[k];return e;}
export function validateReportPayload(p:any){for(const k of ["Kategori","AreaKerja","Item"])if(String(p[k]||"")==="__ADD_NEW__")return k+" belum boleh menggunakan penanda tambah baru.";const miss=["Tanggal","Item"].filter(k=>!String(p[k]??"").trim());if(!String(p.MasalahKegiatan??"").trim()&&!String(p.RealisasiPekerjaan??"").trim())miss.push("MasalahKegiatan atau RealisasiPekerjaan");if(miss.length)return miss[0]+" wajib diisi.";const unitComplete=!!(String(p.UnitStatus??"").trim()&&String(p.UnitName??"").trim()&&String(p.UnitType??"").trim()&&String(p.UnitJumlah??"").trim());
 const spareComplete=!!(String(p.SparePartMaterialStatus??"").trim()&&String(p.SparePartMaterial??"").trim()&&String(p.SparePartMaterialType??"").trim()&&String(p.SparePartMaterialJumlah??"").trim());
 const unitPartial=!!(String(p.UnitStatus??"").trim()||String(p.UnitName??"").trim()||String(p.UnitType??"").trim()||String(p.UnitJumlah??"").trim());
 const sparePartial=!!(String(p.SparePartMaterialStatus??"").trim()||String(p.SparePartMaterial??"").trim()||String(p.SparePartMaterialType??"").trim()||String(p.SparePartMaterialJumlah??"").trim());
 const legacyKind=materialUnitKind(p);
 const legacyComplete=!!(legacyKind&&String(p.SparePartUnitStatus??"").trim()&&String(p.SparePartUnit??"").trim()&&String(p.Type??"").trim()&&String(p.Jumlah??"").trim());
 const anySide=unitComplete||spareComplete||legacyComplete;
 if(unitPartial&&!unitComplete)return"Data UNIT belum lengkap.";
 if(sparePartial&&!spareComplete)return"Data SPARE PART / MATERIAL belum lengkap.";
 if(isNewCategory(p.Kategori)&&!anySide)return"Data SPARE PART / MATERIAL / UNIT wajib diisi untuk laporan baru.";
 if(!anySide&&legacyKind)return"Data SPARE PART / MATERIAL / UNIT belum lengkap.";
 return null;}
export async function canViewReport(db:any,s:any,r:any){
 if(!r)return false;
 if(!s||!s.staff_id)return false;
 if(s.role==="KA_IPSRS")return true;
 if(r.staff_id===s.staff_id)return true;
 if(String(r.role_snapshot||"").toUpperCase()==="KA_IPSRS")return false;
 if((await reportOwnerRole(db,r.staff_id))==="KA_IPSRS")return false;
 return (await accessSetting(db,"LAPORAN_TIM","NONAKTIF"))==="AKTIF";
}
export async function canEditReport(db:any,s:any,r:any){
 if(!r)return{ok:false,reason:"Laporan tidak ditemukan."};
 if(s.role==="KA_IPSRS")return{ok:true};
 if(r.staff_id===s.staff_id)return{ok:true};
 if(String(r.role_snapshot||"").toUpperCase()==="KA_IPSRS")return{ok:false,reason:"Laporan KA IPSRS hanya dapat diedit oleh KA IPSRS."};
 if((await reportOwnerRole(db,r.staff_id))==="KA_IPSRS")return{ok:false,reason:"Laporan KA IPSRS hanya dapat diedit oleh KA IPSRS."};
 if(s.role==="ADMINISTRASI"){
   if((await accessSetting(db,"ADMINISTRASI_EDIT","NONAKTIF"))==="AKTIF")return{ok:true};
   return{ok:false,reason:"Administrasi tidak memiliki izin edit laporan staf lain saat ADMINISTRASI_EDIT NONAKTIF."};
 }
 const {data,error}=await db.from("edit_permissions")
   .select("permission_id")
   .eq("granted_to_staff_id",s.staff_id)
   .eq("target_staff_id",r.staff_id)
   .eq("is_active",true)
   .limit(1)
   .maybeSingle();
 if(error)throw error;
 return data?{ok:true}:{ok:false,reason:"Anda tidak memiliki hak untuk mengedit laporan ini."};
}
export async function bulkOwnerRoles(db:any,rows:any[]){
 const ids=[...new Set((rows||[]).map((r:any)=>String(r.staff_id||'').trim()).filter(Boolean))];
 const m=new Map<string,string>();
 if(!ids.length)return m;
 const {data,error}=await db.from("staff").select("staff_id,role,status").in("staff_id",ids);
 if(error)throw error;
 for(const x of data||[])if(String(x.status||'').toLowerCase()==='aktif')m.set(String(x.staff_id),String(x.role||'').toUpperCase());
 return m;
}
export async function reportPolicyBatch(db:any,s:any,rows:any[]){
 const ownOnly=(rows||[]).every((r:any)=>r.staff_id===s.staff_id);
 const ownerRoles=(s.role==="KA_IPSRS"||ownOnly)?new Map<string,string>():await bulkOwnerRoles(db,rows);
 const teamAccess=s.role==="KA_IPSRS"||ownOnly||await accessSetting(db,"LAPORAN_TIM","NONAKTIF")==="AKTIF";
 let adminEdit=false;
 const permissionTargets=new Set<string>();
 if(s.role==="ADMINISTRASI")adminEdit=await accessSetting(db,"ADMINISTRASI_EDIT","NONAKTIF")==="AKTIF";
 else if(s.role!=="KA_IPSRS"){
   const {data,error}=await db.from("edit_permissions").select("target_staff_id").eq("granted_to_staff_id",s.staff_id).eq("is_active",true);
   if(error)throw error;
   for(const p of data||[])permissionTargets.add(String(p.target_staff_id||''));
 }
 const visible=new Set<string>(),editable=new Set<string>();
 for(const r of rows||[]){
   const id=String(r.report_id||'');
   const ownerId=String(r.staff_id||'');
   const own=r.staff_id===s.staff_id;
   const ownerIsKa=String(r.role_snapshot||'').toUpperCase()==="KA_IPSRS"||ownerRoles.get(ownerId)==="KA_IPSRS";
   if(s.role==="KA_IPSRS"||(own&&!ownerIsKa)||(!ownerIsKa&&teamAccess))visible.add(id);
   if(s.role==="KA_IPSRS"||(own&&!ownerIsKa)||(adminEdit&&!ownerIsKa)||(!ownerIsKa&&permissionTargets.has(ownerId)))editable.add(id);
 }
 return{visible,editable};
}
export function dbp(p:any){const n=(v:any)=>v===""||v==null?null:Number(v);const unitComplete=!!(p.UnitStatus&&p.UnitName&&p.UnitType&&String(p.UnitJumlah??"").trim());const spareComplete=!!(p.SparePartMaterialStatus&&p.SparePartMaterial&&p.SparePartMaterialType&&String(p.SparePartMaterialJumlah??"").trim());const legacyKind=unitComplete&&!spareComplete?"UNIT":spareComplete&&!unitComplete?"SPARE PART / MATERIAL":"";const legacy=legacyKind==="UNIT"?{status:p.UnitStatus,name:p.UnitName,type:p.UnitType,qty:p.UnitJumlah}:legacyKind==="SPARE PART / MATERIAL"?{status:p.SparePartMaterialStatus,name:p.SparePartMaterial,type:p.SparePartMaterialType,qty:p.SparePartMaterialJumlah}:null;return{tanggal:p.Tanggal||null,pelapor:p.Pelapor||null,pukul:p.Pukul||null,nolk:p.NoLK||null,ruang:p.Ruang||null,masalah_kegiatan:p.MasalahKegiatan||null,tindakan:p.Tindakan||null,status:p.Status||null,keterangan:p.Keterangan||null,kategori:p.Kategori||null,area_kerja:p.AreaKerja||null,item:p.Item||null,spare_part_unit_kind:legacyKind||null,spare_part_unit_status:legacy?.status||null,spare_part_unit:legacy?.name||null,type:legacy?.type||null,jumlah:n(legacy?.qty),unit_status:unitComplete?p.UnitStatus:null,unit_name:unitComplete?p.UnitName:null,unit_type:unitComplete?p.UnitType:null,unit_jumlah:n(unitComplete?p.UnitJumlah:null),spare_part_material_status:spareComplete?p.SparePartMaterialStatus:null,spare_part_material:spareComplete?p.SparePartMaterial:null,spare_part_material_type:spareComplete?p.SparePartMaterialType:null,spare_part_material_jumlah:n(spareComplete?p.SparePartMaterialJumlah:null),jadwal_kerja:p.JadwalKerja||null,rencana_kegiatan:p.RencanaKegiatan||null,target_pekerjaan:p.TargetPekerjaan||null,realisasi_pekerjaan:p.RealisasiPekerjaan||null,hasil_pencapaian:p.HasilPencapaian||null,status_pencapaian:p.StatusPencapaian||null,kendala:p.Kendala||null,tindak_lanjut:p.TindakLanjut||null,waktu_mulai:p.WaktuMulai||null,waktu_selesai:p.WaktuSelesai||null}}
