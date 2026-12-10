// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.
// Aksi: apiPerkuatKodeReset, apiGetLhiNotifications, apiMarkLhiNotificationRead, apiGetLhiGraceStatus, apiStartLhiGrace, apiGetLhiBlockHistory, apiAdminUnblockLhi
import { fetchAllPages } from "../lib/util.ts";
import { NOT_HANDLED } from "../lib/dispatch.ts";
import { audit } from "../lib/audit.ts";
import { bentukBaru, buatSidikKodeReset, cocokkanKodeReset } from "../lib/kode-reset.ts";

export async function handleLhiDisiplin(a:string,d:any,s:any,db:any,ctx:any,req?:Request):Promise<any>{
// Temuan R13 (cek ulang 10-12-2026): KA memasukkan kode Reset yang berlaku satu kali; bila cocok dengan simpanan
// bentuk lama (SHA-256 tanpa garam), kode yang SAMA disimpan ulang dengan garam dan penghitungan lambat.
// Kode tidak pernah disimpan atau dicatat apa adanya. Percobaan dibatasi seperti layar Reset (8 kali per 15 menit).
if(a==="apiPerkuatKodeReset"){
 if(s.role!=="KA_IPSRS")return{ok:false,msg:"Hanya KA IPSRS yang dapat mengelola kode Reset."};
 const kode=String(d.code||"").trim();
 const kunci=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
 const jejak=[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(kunci+":perkuat-kode-reset:"+s.staff_id)))].map(x=>x.toString(16).padStart(2,"0")).join("");
 const {data:rate,error:rateError}=await db.rpc("register_lhi_reset_attempt",{p_ip_hash:jejak});
 if(rateError||!rate?.allowed)return{ok:false,msg:"Terlalu banyak percobaan. Silakan coba kembali setelah 15 menit."};
 if(!/^\d{6}$/.test(kode))return{ok:false,msg:"Kode Reset harus 6 digit angka."};
 const {data:setting,error:se}=await db.from("access_settings").select("value").eq("key","LHI_RESET_CODE_HASH").maybeSingle();
 if(se)throw se;if(!setting)return{ok:false,msg:"Kode Reset belum terpasang di server."};
 const tersimpan=String(setting.value||"");
 const hasil=await cocokkanKodeReset(kode,tersimpan);
 if(!hasil.cocok){await audit(db,s,"LHI_RESET_CODE_UPGRADE_DENIED",null,"Perkuat kode Reset: kode tidak cocok");return{ok:false,msg:"Kode Reset tidak benar."};}
 if(!hasil.perluDiperkuat||bentukBaru(tersimpan))return{ok:true,sudahKuat:true,msg:"Kode Reset sudah tersimpan dengan cara yang kuat. Tidak ada yang diubah."};
 const {data:u,error:ue}=await db.from("access_settings").update({value:await buatSidikKodeReset(kode),updated_at:new Date().toISOString(),updated_by_staff_id:s.staff_id,updated_by_name:s.nama}).eq("key","LHI_RESET_CODE_HASH").eq("value",tersimpan).select("key").maybeSingle();
 if(ue)throw ue;if(!u)return{ok:false,msg:"Kode Reset baru saja berubah. Muat ulang lalu coba lagi."};
 await audit(db,s,"LHI_RESET_CODE_UPGRADE",null,"Penyimpanan kode Reset diperkuat (garam dan penghitungan lambat); kode tidak berubah");
 return{ok:true,msg:"Penyimpanan kode Reset sudah diperkuat. Kode Reset Anda tetap sama."};
}
if(a==="apiGetLhiNotifications"){
 const wibToday=new Date(Date.now()+7*3600*1000).toISOString().slice(0,10);
 // Notifikasi hari ini saja (mulai 00.00 WIB). Temuan R11 (cek ulang 10-12-2026): batas bawah 06-12-2026 04.00 WIB
 // (awal aturan Form Blok baru) yang ditulis mati dibuang; awal hari ini selalu lebih baru dari batas itu.
 const since=new Date(wibToday+"T00:00:00+07:00").toISOString();
 // Daftar nama "hidup": petugas yang sudah input LHI hari ini dihapus; notifikasi tanpa nama tersisa tidak dikirim.
 const {data,error}=await db.rpc("lhi_notifications_for",{p_staff_id:s.staff_id,p_since:since});
 if(error)throw error;
 return{ok:true,data:data||[]};
}
if(a==="apiMarkLhiNotificationRead"){
 const id=Number(d.notificationId);
 if(!Number.isFinite(id)||id<=0)return{ok:false,msg:"ID notifikasi tidak valid."};
 const {error}=await db.from("lhi_discipline_notifications").update({read_at:new Date().toISOString()}).eq("notification_id",id).eq("recipient_staff_id",s.staff_id).is("read_at",null);
 if(error)throw error;
 return{ok:true};
}
if(a==="apiGetLhiGraceStatus"){if(s.role!=="KA_IPSRS")return{ok:false,msg:"Hanya KA IPSRS yang dapat melihat status kelonggaran LHI."};const {data:incident,error:ie}=await db.from("lhi_discipline_incidents").select("incident_id,started_at,deadline_at,status").order("incident_id",{ascending:false}).limit(1).maybeSingle();if(ie)throw ie;if(!incident)return{ok:true,data:null};const {data:rows,error:oe}=await db.from("lhi_discipline_obligations").select("staff_id,completed_at").eq("incident_id",incident.incident_id);if(oe)throw oe;const grouped=new Map<string,{completed:boolean}>();for(const row of rows||[]){const id=String(row.staff_id||"");if(!id)continue;const current=grouped.get(id);if(!current)grouped.set(id,{completed:!!row.completed_at});else if(!row.completed_at)current.completed=false;}const values=[...grouped.values()];const completed=values.filter(x=>x.completed).length;return{ok:true,data:{incident_id:incident.incident_id,status:incident.status,started_at:incident.started_at,deadline_at:incident.deadline_at,total:values.length,completed,pending:values.length-completed}}}
if(a==="apiStartLhiGrace"){if(s.role!=="KA_IPSRS")return{ok:false,msg:"Hanya KA IPSRS yang dapat membuka blokir dan memulai kelonggaran 5 hari (120 jam)."};const {data,error}=await db.rpc("open_lhi_global_grace",{p_staff_id:s.staff_id,p_staff_name:s.nama});if(error)throw error;if(!data||data.ok!==true)return{ok:false,msg:data?.msg||"Pembukaan blokir gagal. Mode Blok Aplikasi tetap aktif."};return{ok:true,data,msg:data.already_open?"Kelonggaran 5 hari (120 jam) sudah berjalan.":"Blokir global dan seluruh blokir individual berhasil dibuka. Kelonggaran 5 hari (120 jam) dimulai."}}
if(a==="apiGetLhiBlockHistory"){if(s.role!=="KA_IPSRS")return{ok:false,msg:"Hanya KA IPSRS yang dapat melihat riwayat petugas terblokir."};const rows=await fetchAllPages(()=>db.from("lhi_block_history").select("history_id,staff_id,nama,bidang,block_type,blocked_at,day_number,last_input_at,unblocked_at,unblock_method,unblocked_by_name,unblock_until,input_within_24h,input_report_id,validity,note").order("blocked_at",{ascending:false}).order("history_id",{ascending:false}));const per:any={},bln:any={};const fmtBulan=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit"});for(const r of rows){if(String(r.validity||"SAH")!=="SAH")continue;if(!per[r.staff_id])per[r.staff_id]={staff_id:r.staff_id,nama:r.nama,bidang:r.bidang,jumlah:0,terakhir:r.blocked_at};per[r.staff_id].jumlah++;const m=fmtBulan.format(new Date(r.blocked_at)).slice(0,7);bln[m]=(bln[m]||0)+1;}return{ok:true,data:rows,per_petugas:Object.values(per).sort((x:any,y:any)=>y.jumlah-x.jumlah||String(x.nama).localeCompare(String(y.nama))),per_bulan:Object.keys(bln).sort().reverse().map(k=>({bulan:k,jumlah:bln[k]}))};}
if(a==="apiAdminUnblockLhi"){if(s.role!=="KA_IPSRS")return{ok:false,msg:"Hanya KA IPSRS yang dapat membuka blokir hak akses LHI."};const target=String(d.staffId||"").trim();if(!target)return{ok:false,msg:"Petugas wajib dipilih."};const {data,error}=await db.rpc("lhi_admin_unblock",{p_ka_staff_id:s.staff_id,p_target_staff_id:target});if(error)throw error;if(!data||data.ok!==true)return{ok:false,msg:data?.msg||"Blokir gagal dibuka."};const untilText=new Intl.DateTimeFormat("id-ID",{timeZone:"Asia/Jakarta",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}).format(new Date(data.unblock_until));return{ok:true,msg:"Blokir hak akses "+data.nama+" dibuka. Petugas wajib menginput minimal 1 LHI sebelum "+untilText+" WIB; jika tidak, otomatis diblokir kembali.",data}}
return NOT_HANDLED;
}
