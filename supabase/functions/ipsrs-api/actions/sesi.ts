// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.
// Aksi: apiWhoAmI, apiChangePassword, apiRecordLogin, apiHeartbeat, apiLogout, apiGetOnlineUsers
import { createClient } from "npm:@supabase/supabase-js@2.116.0";
import { label } from "../lib/util.ts";
import { audit } from "../lib/audit.ts";
import { NOT_HANDLED } from "../lib/dispatch.ts";
import { cekKataSandiBaru } from "../lib/kata-sandi.ts";

export async function handleSesi(a:string,d:any,s:any,db:any,ctx:any,req?:Request):Promise<any>{
if(a==="apiWhoAmI"){await db.from("staff").update({last_seen_at:new Date().toISOString()}).eq("staff_id",s.staff_id);return{ok:true,token:d.token||"",username:s.staff_id,staff_id:s.staff_id,nama:s.nama,role:s.role,bidang:s.bidang,status:s.status,role_label:label(s.role),lhi_recovery_mode:!!s.__lhi_recovery_mode};}
if(a==="apiRecordLogin"){
 const now=new Date().toISOString();
 const ua=String(req?.headers.get("user-agent")||"").trim().slice(0,500);
 const platform=String(req?.headers.get("sec-ch-ua-platform")||"").replace(/^"|"$/g,"").trim();
 const device=[platform,ua].filter(Boolean).join(" | ").slice(0,500)||"Perangkat tidak diketahui";
 const {error}=await db.from("staff").update({last_login_at:now,last_seen_at:now,last_login_device:device}).eq("staff_id",s.staff_id);
 if(error)throw error;
 await audit(db,s,"LOGIN",null,"Login berhasil",{new_value:device});
 return{ok:true,last_login_at:now};
}
if(a==="apiHeartbeat"){
 const now=new Date().toISOString();
 const {error}=await db.from("staff").update({last_seen_at:now}).eq("staff_id",s.staff_id);
 if(error)throw error;
 return{ok:true,last_seen_at:now};
}
if(a==="apiGetOnlineUsers"){
 // Monitoring status petugas dapat dilihat seluruh anggota IPSRS yang sudah terautentikasi.
 const {data,error}=await db.from("staff").select("staff_id,nama,jabatan,role,bidang,status,last_login_at,last_seen_at,last_login_device,lhi_access_blocked_at").in("status",["Aktif","DIBLOKIR_LHI_7_HARI"]).order("nama");
 if(error)throw error;
 const now=Date.now(), threshold=3*60*1000;
 return{ok:true,server_time:new Date(now).toISOString(),online_threshold_seconds:180,data:(data||[]).map((x:any)=>{
   const seen=x.last_seen_at?Date.parse(x.last_seen_at):NaN;
   const online=Number.isFinite(seen)&&(now-seen)<=threshold;
   return{staff_id:x.staff_id,nama:x.nama,jabatan:x.jabatan||"",role:x.role,bidang:x.bidang||"",status:x.lhi_access_blocked_at?"DIBLOKIR_LHI_7_HARI":(x.status||"Aktif"),akses_diblokir:!!x.lhi_access_blocked_at,role_label:label(x.role),online,last_seen_at:x.last_seen_at||null,last_login_at:x.last_login_at||null,last_login_device:x.last_login_device||null};
 }).sort((a:any,b:any)=>{const onlineDiff=Number(b.online)-Number(a.online);if(onlineDiff)return onlineDiff;const aLogin=a.last_login_at?Date.parse(a.last_login_at):NaN;const bLogin=b.last_login_at?Date.parse(b.last_login_at):NaN;if(Number.isFinite(aLogin)||Number.isFinite(bLogin)){if(!Number.isFinite(aLogin))return 1;if(!Number.isFinite(bLogin))return -1;if(bLogin!==aLogin)return bLogin-aLogin;}return String(a.nama||"").localeCompare(String(b.nama||""),"id")})};
}
if(a==="apiLogout"){await db.from("staff").update({last_seen_at:new Date(Date.now()-4*60*1000).toISOString()}).eq("staff_id",s.staff_id);return{ok:true};}
if(a==="apiChangePassword"){const authUid=String(s.auth_user_id||ctx.userClaims?.sub||"").trim();if(!authUid)return{ok:false,msg:"Akun Auth tidak ditemukan."};const oldp=String(d.oldPassword||""),newp=String(d.newPassword||"");const tolak=cekKataSandiBaru(newp,{staffId:s.staff_id,nama:s.nama});if(tolak)return{ok:false,msg:tolak};if(newp===oldp)return{ok:false,msg:"Password baru harus berbeda dari password lama."};const {data:u,error:ue}=await db.auth.admin.getUserById(authUid);if(ue||!u?.user?.email)return{ok:false,msg:"Akun Auth tidak ditemukan."};const pub=JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}")["default"];const ac=createClient(Deno.env.get("SUPABASE_URL")!,pub,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});const {error:oe}=await ac.auth.signInWithPassword({email:u.user.email,password:oldp});if(oe)return{ok:false,msg:"Password lama salah."};const {error}=await db.auth.admin.updateUserById(authUid,{password:newp});if(error)throw error;await audit(db,s,"CHANGE_PASSWORD",null as any,"Mengganti password sendiri",{});return{ok:true,msg:"Password berhasil diganti."}}
return NOT_HANDLED;
}
