// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.
// Aksi: apiGetReports, apiGetOverdueReports, apiGetReportById, apiCreateReport, apiUpdateReport, apiDeleteReport, apiGetReportHistory, apiGetAuditLog
import { fetchAllPages, range } from "../lib/util.ts";
import { cacheClear, cacheGet, cacheSet } from "../lib/cache.ts";
import { canEditReport, canViewReport, reportOwnerRole, reportPolicyBatch } from "../lib/laporan-akses.ts";
import { dbp, effectivePayload, map, validateReportPayload } from "../lib/laporan-data.ts";
import { audit } from "../lib/audit.ts";
import { NOT_HANDLED } from "../lib/dispatch.ts";

export async function handleLaporan(a:string,d:any,s:any,db:any,ctx:any,req?:Request):Promise<any>{
if(a==="apiGetReports"){const mode=String(d.viewMode||"daftar").toLowerCase()==="saya"?"saya":"daftar",z=range(d.bulan),ck=`reports:${mode}:${z.month}:${d.staffIdFilter||""}:${d.bidangFilter||""}:${s.staff_id}`,hit=cacheGet(ck);if(hit)return hit;const rows=await fetchAllPages(()=>{let q=db.from("reports").select("report_id,staff_id,nama_snapshot,bidang_snapshot,role_snapshot,tanggal,pelapor,pukul,nolk,ruang,masalah_kegiatan,tindakan,status,keterangan,kategori,area_kerja,item,spare_part_unit_kind,spare_part_unit_status,spare_part_unit,type,jumlah,unit_status,unit_name,unit_type,unit_jumlah,spare_part_material_status,spare_part_material,spare_part_material_type,spare_part_material_jumlah,created_at,updated_at,created_by_username,created_by_staff_id,created_by_name,created_by_role,updated_by_staff_id,updated_by_name,updated_by_role,version").is("deleted_at",null).gte("tanggal",z.start).lte("tanggal",z.end).order("tanggal",{ascending:false}).order("pukul",{ascending:false}).order("report_id",{ascending:true});if(mode==="saya"){q=q.eq("staff_id",s.staff_id);}else if(d.staffIdFilter){q=q.eq("staff_id",d.staffIdFilter);}if(d.bidangFilter)q=q.eq("bidang_snapshot",d.bidangFilter);return q;});const policy=await reportPolicyBatch(db,s,rows);const visible=[];for(const r of rows){if(policy.visible.has(String(r.report_id)))visible.push(map(r,policy.editable.has(String(r.report_id))));}return cacheSet(ck,{ok:true,data:visible})}
if(a==="apiGetOverdueReports"){const cutoff=String(d.cutoffDate||"").trim();if(!/^\d{4}-\d{2}-\d{2}$/.test(cutoff))return{ok:false,msg:"Tanggal batas pengingat tidak valid."};const fields="report_id,staff_id,nama_snapshot,bidang_snapshot,role_snapshot,tanggal,pelapor,pukul,nolk,ruang,masalah_kegiatan,tindakan,status,keterangan,kategori,area_kerja,item,spare_part_unit_kind,spare_part_unit_status,spare_part_unit,type,jumlah,unit_status,unit_name,unit_type,unit_jumlah,spare_part_material_status,spare_part_material,spare_part_material_type,spare_part_material_jumlah,created_at,updated_at,created_by_username,created_by_staff_id,created_by_name,created_by_role,updated_by_staff_id,updated_by_name,updated_by_role,version";// Hanya laporan yang belum Selesai, dibaca per halaman sampai habis (batas server 1.000 baris per pengambilan).
const rows=await fetchAllPages(()=>db.from("reports").select(fields).is("deleted_at",null).neq("status","Selesai").lte("tanggal",cutoff).order("tanggal",{ascending:false}).order("pukul",{ascending:false}).order("report_id",{ascending:true}));const policy=await reportPolicyBatch(db,s,rows);const visible=[];for(const r of rows){if(policy.visible.has(String(r.report_id)))visible.push(map(r,policy.editable.has(String(r.report_id))));}return{ok:true,data:visible,cutoffDate:cutoff}}
if(a==="apiGetReportById"){const {data,error}=await db.from("reports").select("*").eq("report_id",d.reportId).is("deleted_at",null).maybeSingle();if(error)throw error;if(!data)return{ok:false,msg:"Laporan tidak ditemukan."};if(!(await canViewReport(db,s,data)))return{ok:false,msg:"Anda tidak memiliki akses untuk melihat laporan ini."};const ce=await canEditReport(db,s,data);return{ok:true,data:map(data,ce.ok)}}
if(a==="apiCreateReport"){const p=d.payload||{};const validation=validateReportPayload(p);if(validation)return{ok:false,msg:validation};const id=`RPT${Date.now()}-${crypto.randomUUID().replaceAll("-","").slice(0,6).toUpperCase()}`;const row={...dbp(p),report_id:id,staff_id:s.staff_id,nama_snapshot:s.nama,bidang_snapshot:s.bidang,role_snapshot:s.role,created_by_username:s.staff_id,created_by_staff_id:s.staff_id,created_by_name:s.nama,created_by_role:s.role,version:1};const {data,error}=await db.from("reports").insert(row).select("*").single();if(error)throw error;await audit(db,s,"CREATE_REPORT",id,"Membuat laporan baru",{version_after:1});cacheClear();await db.from("staff").update({last_seen_at:new Date().toISOString()}).eq("staff_id",s.staff_id);return{ok:true,report_id:id,data:map(data,true)}}
if(a==="apiUpdateReport"){const {data:old,error:e}=await db.from("reports").select("*").is("deleted_at",null).eq("report_id",d.reportId).maybeSingle();if(e)throw e;if(!old)return{ok:false,msg:"Laporan tidak ditemukan."};const permission=await canEditReport(db,s,old);if(!permission.ok){await audit(db,s,"UPDATE_REPORT_DENIED",d.reportId,permission.reason||"Edit ditolak");return{ok:false,msg:permission.reason}}const effective=effectivePayload(old,d.payload||{});const validation=validateReportPayload(effective);if(validation)return{ok:false,msg:validation};// Temuan S2 (cek ulang 10-12-2026): edit bersamaan dulu saling menimpa tanpa peringatan. Bila tampilan mengirim
// versi saat form dibuka dan laporan sudah berubah sejak itu, simpan ditolak. Penulisan juga dikunci ke versi yang
// dibaca, sehingga dua simpan yang tiba hampir bersamaan tidak saling menimpa.
const BENTROK={ok:false,code:"VERSI_BENTROK",msg:"Laporan ini sudah diubah orang lain sejak Anda membukanya. Perubahan Anda belum disimpan. Buka ulang laporan dari daftar, lalu ulangi perubahan."};
const expected=d.expectedVersion==null?null:Number(d.expectedVersion);
if(expected!==null&&Number.isInteger(expected)&&expected!==(old.version||1))return BENTROK;
const patch=dbp(effective),v=(old.version||1)+1;let uq=db.from("reports").update({...patch,updated_by_staff_id:s.staff_id,updated_by_name:s.nama,updated_by_role:s.role,version:v}).eq("report_id",d.reportId);uq=old.version==null?uq.is("version",null):uq.eq("version",old.version);const {data:u,error}=await uq.select("*").maybeSingle();if(error)throw error;if(!u)return BENTROK;
// Temuan S2: gagal mencatat riwayat edit dulu didiamkan. Laporan sudah tersimpan, jadi kegagalan dicatat di jejak audit.
const {error:he}=await db.from("report_history").insert({report_id:d.reportId,edited_by_username:s.staff_id,edited_by_staff_id:s.staff_id,data_before_json:map(old),data_after_json:map(u)});if(he){console.error("[REPORT_HISTORY_FAILED]",d.reportId,he.message);await audit(db,s,"REPORT_HISTORY_FAILED",d.reportId,"Riwayat edit gagal dicatat: "+String(he.message||he).slice(0,200));}await audit(db,s,"UPDATE_REPORT",d.reportId,old.staff_id===s.staff_id?"Mengubah laporan":`Diedit oleh ${s.role} (${s.nama}), pemilik: ${old.nama_snapshot||old.staff_id}`,{version_before:old.version||1,version_after:v});cacheClear();return{ok:true,msg:"Laporan berhasil diperbarui.",data:map(u,true)}}
if(a==="apiDeleteReport"){
 const reportId=String(d.reportId||"").trim();
 const reason=String(d.reason||"").trim();
 if(s.role!=="KA_IPSRS")return{ok:false,msg:"Hanya KA IPSRS yang dapat menghapus laporan."};
 if(!reportId)return{ok:false,msg:"ID laporan wajib diisi."};
 if(reason.length<5)return{ok:false,msg:"Alasan penghapusan wajib diisi (minimal 5 karakter)."};
 if(reason.length>500)return{ok:false,msg:"Alasan penghapusan maksimal 500 karakter."};
 const {data:old,error:e}=await db.from("reports").select("*").eq("report_id",reportId).is("deleted_at",null).maybeSingle();
 if(e)throw e;
 if(!old)return{ok:false,msg:"Laporan tidak ditemukan atau sudah dihapus."};
 const {data:deleted,error:de}=await db.from("reports").update({deleted_at:new Date().toISOString(),deleted_by_staff_id:s.staff_id,deleted_by_name:s.nama,delete_reason:reason,updated_at:new Date().toISOString(),updated_by_staff_id:s.staff_id,updated_by_name:s.nama,updated_by_role:s.role,version:(old.version||1)+1}).eq("report_id",reportId).is("deleted_at",null).select("*").single();
 if(de)throw de;
 await audit(db,s,"DELETE_REPORT",reportId,reason,{version_before:old.version||1,version_after:deleted.version||((old.version||1)+1),old_value:old.delete_reason||"",new_value:reason});
 cacheClear();
 return{ok:true,msg:"Laporan berhasil dihapus dan disimpan sebagai arsip.",report_id:reportId};
}
if(a==="apiGetReportHistory"){const {data:rr,error:re}=await db.from("reports").select("*").is("deleted_at",null).eq("report_id",d.reportId).maybeSingle();if(re)throw re;if(s.role!=="KA_IPSRS"&&s.role!=="ADMINISTRASI")return{ok:false,msg:"Hanya KA IPSRS atau Administrasi yang dapat melihat riwayat perubahan."};if(!rr)return{ok:false,msg:"Laporan tidak ditemukan."};if(!(await canViewReport(db,s,rr)))return{ok:false,msg:"Anda tidak memiliki akses untuk melihat riwayat laporan ini."};const {data,error}=await db.from("report_history").select("*").eq("report_id",d.reportId).order("edited_at",{ascending:false});if(error)throw error;return{ok:true,data:(data||[]).map((h:any)=>({edited_at:h.edited_at,edited_by_username:h.edited_by_username||"-",edited_by_staff_id:h.edited_by_staff_id||"-",before:h.data_before_json||{},after:h.data_after_json||{}}))}}
if(a==="apiGetAuditLog"){
 if(s.role!=="KA_IPSRS"&&s.role!=="ADMINISTRASI")return{ok:false,msg:"Anda tidak memiliki akses audit log."};
 if(d.reportId){
  const {data:rr,error:re}=await db.from("reports").select("report_id,staff_id,role_snapshot,deleted_at").eq("report_id",d.reportId).maybeSingle();
  if(re)throw re;if(!rr)return{ok:false,msg:"Laporan tidak ditemukan."};
  if(!(await canViewReport(db,s,rr)))return{ok:false,msg:"Anda tidak memiliki akses audit log laporan ini."};
  const {data,error}=await db.from("audit_log").select("*").eq("report_id",d.reportId).order("timestamp",{ascending:false});
  if(error)throw error;return{ok:true,data:data||[]};
 }
 // Dibaca per halaman sampai habis (jejak audit lebih dari 1.000 baris).
 const logs=await fetchAllPages(()=>db.from("audit_log").select("*").order("timestamp",{ascending:false}).order("audit_id",{ascending:false}));
 if(s.role==="KA_IPSRS")return{ok:true,data:logs||[]};
 // Administrasi must not receive audit entries belonging to KA IPSRS reports.
 // Edge Function uses service-role DB access, so enforce the privacy rule here
 // instead of relying only on Postgres RLS.
 const ids=[...new Set((logs||[]).map((x:any)=>String(x.report_id||"").trim()).filter(Boolean))];
 const kaIds=new Set<string>();
 if(ids.length){
  const {data:kaRows,error:ke}=await db.from("reports").select("report_id,staff_id,role_snapshot").in("report_id",ids);
  if(ke)throw ke;
  for(const r of kaRows||[])if(String(r.role_snapshot||"").toUpperCase()==="KA_IPSRS"||String(r.staff_id||"")==="KAIPSRS"||(await reportOwnerRole(db,r.staff_id))==="KA_IPSRS")kaIds.add(String(r.report_id));
 }
 return{ok:true,data:(logs||[]).filter((x:any)=>!x.report_id||!kaIds.has(String(x.report_id)))};
}
return NOT_HANDLED;
}
