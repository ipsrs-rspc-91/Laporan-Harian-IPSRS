// Bagian dari fungsi server ipsrs-api: HAK AKSES laporan (siapa boleh melihat dan mengedit).
// Pengolah dan pemeriksa isi laporan ada di laporan-data.ts; aturan kategori di kategori.ts (dirapikan 08-12-2026).
import { OWNER_ROLE_CACHE_TTL, PERMISSION_CACHE_TTL, accessSettingCache, reportOwnerRoleCache } from "./cache.ts";

// Izin edit khusus untuk seluruh tim (keputusan KA IPSRS 29-12-2026): satu baris edit_permissions dengan
// target_staff_id SEMUA_TIM berarti boleh mengedit laporan semua petugas, termasuk petugas baru nanti, kecuali
// laporan KA IPSRS. Laporan KA IPSRS tetap hanya dapat diedit KA IPSRS.
export const SEMUA_TIM = "SEMUA_TIM";
export const SEMUA_TIM_NAMA = "Semua tim (kecuali KA IPSRS)";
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
   .in("target_staff_id",[String(r.staff_id||""),SEMUA_TIM])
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
   if(s.role==="KA_IPSRS"||(own&&!ownerIsKa)||(adminEdit&&!ownerIsKa)||(!ownerIsKa&&(permissionTargets.has(ownerId)||permissionTargets.has(SEMUA_TIM))))editable.add(id);
 }
 return{visible,editable};
}
