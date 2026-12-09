// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.
// Aksi: apiDashboardStats
import { fetchAllPages, label, range } from "../lib/util.ts";
import { cacheGet, cacheSet } from "../lib/cache.ts";
import { reportPolicyBatch } from "../lib/laporan-akses.ts";
import { map } from "../lib/laporan-data.ts";
import { categoryKind, normalizeCategory } from "../lib/kategori.ts";
import { NOT_HANDLED } from "../lib/dispatch.ts";
import { seninMinggu, statusHari } from "../lib/libur.ts";

export async function handleDashboard(a:string,d:any,s:any,db:any,ctx:any,req?:Request):Promise<any>{
if(a==="apiDashboardStats"){
 const z=range(d.bulan),ck=`dash:v2:${z.month}:${d.staffIdFilter||""}:${d.bidangFilter||""}:${s.staff_id}`,hit=cacheGet(ck);if(hit)return hit;
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta"}).format(new Date());
 const dashboardTanggal=z.month===today.slice(0,7)?today:z.start;
 let staffQ=db.from("staff").select("staff_id,nama,jabatan,role,bidang,status").eq("status","Aktif").order("nama");if(d.staffIdFilter)staffQ=staffQ.eq("staff_id",d.staffIdFilter);if(d.bidangFilter)staffQ=staffQ.eq("bidang",d.bidangFilter);const {data:activeStaff,error:staffErr}=await staffQ;if(staffErr)throw staffErr;
 const aggregateReports=await fetchAllPages(()=>{let q=db.from("reports").select("report_id,staff_id,nama_snapshot,bidang_snapshot,role_snapshot,tanggal,pukul,ruang,masalah_kegiatan,tindakan,status,keterangan,kategori,area_kerja,item,spare_part_unit_kind,spare_part_unit_status,spare_part_unit,type,jumlah,status_pencapaian,created_at").is("deleted_at",null).gte("tanggal",z.start).lte("tanggal",z.end).order("report_id",{ascending:true});
 if(d.staffIdFilter)q=q.eq("staff_id",d.staffIdFilter);
 if(d.bidangFilter)q=q.eq("bidang_snapshot",d.bidangFilter);
 return q;
 });
 // PERF P1: aggregate/KPI calculations do not need report-level visibility checks.
 // Only the small "recent" detail payload needs reportPolicyBatch. This avoids
 // loading owner roles / edit permissions for every report in the selected month.
 const recentCandidates=aggregateReports.slice().sort((a:any,b:any)=>{
   const d=String(b.tanggal||"").localeCompare(String(a.tanggal||""));
   if(d)return d;
   const p=String(b.pukul||"").localeCompare(String(a.pukul||""));
   if(p)return p;
   return String(b.created_at||"").localeCompare(String(a.created_at||""));
 }).slice(0,12);
 let rr:any[]=[];
 let dashboardPolicy:any={visible:new Set<string>(),editable:new Set<string>()};
 if(recentCandidates.length){
   // Detail "Laporan Terbaru" bersifat tambahan. Kegagalan policy/detail
   // tidak boleh menggagalkan KPI utama Dashboard yang berasal dari aggregateReports.
   try{
     dashboardPolicy=await reportPolicyBatch(db,s,recentCandidates);
     rr=recentCandidates.filter((r:any)=>dashboardPolicy.visible.has(String(r.report_id)));
   }catch(policyErr){
     console.error("[DASHBOARD_RECENT_POLICY_FAILED]",String((policyErr as any)?.message||policyErr));
     rr=[];
   }
 }
 // KA IPSRS remains included in KPI/aggregate statistics. Its report details
 // are still excluded from the recent payload for non-KA users below.
 const staffCountReports=aggregateReports.map((r:any)=>({staff_id:r.staff_id,tanggal:r.tanggal}));
 const total=aggregateReports.length,sel=aggregateReports.filter((r:any)=>r.status==="Selesai").length,bel=total-sel,cat:any={},ar:any={},sm:any={},pc:any={};for(const st of activeStaff||[])sm[st.staff_id]={staff_id:st.staff_id,nama:st.nama,role:st.role,bidang:st.bidang||"",value:0};let spare=0,unit=0;
 const newPartGroups:any={};const newUnitGroups:any={};let spareQty=0,unitQty=0;
 const qtyValue=(v:any)=>{const n=Number(String(v??"").trim().replace(/,/g,"."));return Number.isFinite(n)&&n>0?n:0};
 const addNewGroup=(bucket:any,nameValue:any,typeValue:any,qtyValueRaw:any)=>{
   const name=String(nameValue||"").trim()||"Tidak diisi";
   const type=String(typeValue||"").trim()||"-";
   const key=(name+"||"+type).toLocaleLowerCase("id");
   if(!bucket[key])bucket[key]={nama:name,type,jumlah:0,laporan:0};
   bucket[key].jumlah+=qtyValue(qtyValueRaw);
   bucket[key].laporan++;
 };
 for(const r of aggregateReports){
   if(r.kategori)cat[r.kategori]=(cat[r.kategori]||0)+1;
   const kind=normalizeCategory(r.spare_part_unit_kind);
   const status=normalizeCategory(r.spare_part_unit_status);
   const legacy=categoryKind(r.kategori);

   // SPMU v15: aggregate UNIT and SPARE PART / MATERIAL independently.
   // Dual-side reports may contain both sides, so do not force them through
   // the single legacy kind/name/type/jumlah fields.
   const unitStatus=normalizeCategory(r.unit_status);
   const spareStatus=normalizeCategory(r.spare_part_material_status);
   const unitIsNew=unitStatus==="BARU" || (!r.unit_status && kind==="UNIT" && status==="BARU") || (!r.unit_status && !kind && legacy.unit);
   const spareIsNew=spareStatus==="BARU" || (!r.spare_part_material_status && kind==="SPARE PART / MATERIAL" && status==="BARU") || (!r.spare_part_material_status && !kind && legacy.spare);

   if(spareIsNew){
     spare++;
     const q=qtyValue(r.spare_part_material_jumlah ?? (kind==="SPARE PART / MATERIAL" ? r.jumlah : legacy.spare ? r.jumlah : null));
     spareQty+=q;
     addNewGroup(newPartGroups,
       r.spare_part_material || (kind==="SPARE PART / MATERIAL" ? r.spare_part_unit : legacy.spare ? r.spare_part_unit : r.item),
       r.spare_part_material_type || (kind==="SPARE PART / MATERIAL" ? r.type : legacy.spare ? r.type : ""),
       r.spare_part_material_jumlah ?? (kind==="SPARE PART / MATERIAL" ? r.jumlah : legacy.spare ? r.jumlah : null)
     );
   }
   if(unitIsNew){
     unit++;
     // Unit adalah barang utuh; kuantitas unit harus berupa bilangan bulat.
     // Data lama yang tersimpan sebagai pecahan dinormalisasi saat agregasi dashboard.
     const q=Math.round(qtyValue(r.unit_jumlah ?? (kind==="UNIT" ? r.jumlah : legacy.unit ? r.jumlah : null)));
     unitQty+=q;
     addNewGroup(newUnitGroups,
       r.unit_name || (kind==="UNIT" ? r.spare_part_unit : legacy.unit ? r.spare_part_unit : r.item),
       r.unit_type || (kind==="UNIT" ? r.type : legacy.unit ? r.type : ""),
       q
     );
   }
   if(r.area_kerja)ar[r.area_kerja]=(ar[r.area_kerja]||0)+1;
   const p=r.status_pencapaian||r.status||"Belum Diisi";pc[p]=(pc[p]||0)+1
 }
 // Petugas Teraktif tetap menghitung KA IPSRS, tanpa membaca/menampilkan isi laporannya.
 for(const r of staffCountReports){const k=r.staff_id;if(sm[k])sm[k].value++;}
 const isKaIpsrs=String(s?.role||"").toUpperCase()==="KA_IPSRS" || String(s?.staff_id||"")==="KAIPSRS";
 const recentSource=isKaIpsrs ? (rr||[]) : (rr||[]).filter((r:any)=>String(r.role_snapshot||"").toUpperCase()!=="KA_IPSRS" && String(r.staff_id||"")!=="KAIPSRS");const recent=recentSource.slice().sort((a:any,b:any)=>{const d=String(b.tanggal||"").localeCompare(String(a.tanggal||""));if(d)return d;const p=String(b.pukul||"").localeCompare(String(a.pukul||""));if(p)return p;return String(b.created_at||"").localeCompare(String(a.created_at||""));}).slice(0,6).map((r:any)=>map(r,dashboardPolicy.editable.has(String(r.report_id))));
 const todayCount:any={};for(const r of staffCountReports)if(r.tanggal===dashboardTanggal)todayCount[r.staff_id]=(todayCount[r.staff_id]||0)+1;
  // B2 (08-12-2026): status hari ini memperhitungkan jatah libur 2 hari per minggu (lib/libur.ts).
  // Minggu berjalan bisa dimulai di bulan sebelumnya, jadi hari-hari sejak Senin dibaca tersendiri.
  const weekStart=seninMinggu(dashboardTanggal);
  const weekRows=await fetchAllPages(()=>{let q=db.from("reports").select("staff_id,tanggal,report_id").is("deleted_at",null).gte("tanggal",weekStart).lte("tanggal",dashboardTanggal);if(d.staffIdFilter)q=q.eq("staff_id",d.staffIdFilter);if(d.bidangFilter)q=q.eq("bidang_snapshot",d.bidangFilter);return q.order("report_id",{ascending:true});});
  const weekDays:any={};for(const r of weekRows)(weekDays[r.staff_id]??=new Set<string>()).add(r.tanggal);
 const monitoringToday=(activeStaff||[]).map((x:any)=>({staff_id:x.staff_id,nama:x.nama,jabatan:x.jabatan||"",role:x.role,role_label:label(x.role),bidang:x.bidang||"",status:x.status||"Aktif",status_hari_ini:statusHari(weekDays[x.staff_id]||new Set<string>(),dashboardTanggal,today),laporan_hari_ini:todayCount[x.staff_id]||0}));
 const sortCount=(a:any,b:any)=>Number(b.value||0)-Number(a.value||0)||String(a.label||"").localeCompare(String(b.label||""),"id");const kategori=Object.entries(cat).map(([label,value])=>({label,value})).sort(sortCount);const area=Object.entries(ar).map(([label,value])=>({label,value})).sort(sortCount);const staff=Object.values(sm).sort((a:any,b:any)=>Number(b.value||0)-Number(a.value||0)||String(a.nama||a.staff_id||"").localeCompare(String(b.nama||b.staff_id||""),"id"));const sparePartStats=Object.values(newPartGroups).sort((a:any,b:any)=>Number(b.jumlah||0)-Number(a.jumlah||0)||Number(b.laporan||0)-Number(a.laporan||0)).slice(0,20);const unitBaruStats=Object.values(newUnitGroups).sort((a:any,b:any)=>Number(b.jumlah||0)-Number(a.jumlah||0)||Number(b.laporan||0)-Number(a.laporan||0)).slice(0,20);return cacheSet(ck,{ok:true,data:{total,selesai:sel,belum:bel,persen:total?Math.round(sel/total*100):0,kategori,area,staff,recent,pencapaian:pc,spare_part_baru:spare,unit_baru:unit,spare_part_total_quantity:spareQty,unit_baru_total_quantity:unitQty,spare_part_stats:sparePartStats,unit_baru_stats:unitBaruStats,monitoring_today:{tanggal:dashboardTanggal,data:monitoringToday}}})
}
return NOT_HANDLED;
}
