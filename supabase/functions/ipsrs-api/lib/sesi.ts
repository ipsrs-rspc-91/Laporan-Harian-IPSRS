// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.


export async function staff(ctx:any,req?:Request){
 let uid=ctx.userClaims?.sub;
 let email=String(ctx.userClaims?.email||"").toLowerCase();
 if(!uid&&req){
   const h=req.headers.get("authorization")||"";
   const m=h.match(/^Bearer\s+(.+)$/i);
   if(m){
     const g=await ctx.supabaseAdmin.auth.getUser(m[1]);
     if(!g.error&&g.data?.user){uid=g.data.user.id;email=String(g.data.user.email||"").toLowerCase();}
   }
 }
 if(!uid)throw Error("Sesi tidak valid.");
 let {data,error}=await ctx.supabaseAdmin.from("staff").select("staff_id,nama,jabatan,role,bidang,status,auth_user_id,last_login_at,last_seen_at,last_login_device,lhi_manual_unblock_until,lhi_access_blocked_at,lhi_access_block_reason").eq("auth_user_id",uid).maybeSingle();
 if(error)throw error;
 if(!data){
   const email=String(ctx.userClaims?.email||"").toLowerCase();
   const local=email.split("@")[0];
   const staffId=local==="kaipsrs"?"KAIPSRS":local;
   const r=await ctx.supabaseAdmin.from("staff").select("staff_id,nama,jabatan,role,bidang,status,auth_user_id,last_login_at,last_seen_at,last_login_device,lhi_manual_unblock_until,lhi_access_blocked_at,lhi_access_block_reason").eq("staff_id",staffId).maybeSingle();
   if(r.error)throw r.error;
   data=r.data;
   if(data)await ctx.supabaseAdmin.from("staff").update({auth_user_id:uid}).eq("staff_id",data.staff_id);
 }
 if(!data)throw Error("Akun Supabase belum terhubung ke data petugas.");

 // LHI FORM BLOK APLIKASI (README-FORM-BLOK-APLIKASI.md revisi 05-12-2026).
 // Hari ke-N, blokir hak akses individual (hari ke-8) dan Mode Blok global (hari ke-11)
 // dihitung oleh penjadwal database (run_lhi_discipline_scheduler). Di sini hanya ditegakkan
 // di server: status kepegawaian tidak pernah diubah karena LHI.
 const legacyLhiBlock=["DIBLOKIR_LHI_7_HARI","NONAKTIF_LHI_HARI_8"].includes(String(data.status||"").toUpperCase());
 if(String(data.status).toLowerCase()!=="aktif"&&!legacyLhiBlock)throw Error("Akun petugas tidak aktif.");
 const isKaIpsrs=String(data.role||"").toUpperCase()==="KA_IPSRS";
 const {data:lhiLockRow,error:lhiLockError}=await ctx.supabaseAdmin.from("access_settings").select("value").eq("key","LHI_GLOBAL_BLOCK").maybeSingle();
 if(lhiLockError)throw lhiLockError;
 const lhiGlobalBlock=String(lhiLockRow?.value||"NONAKTIF").toUpperCase()==="AKTIF";
 if(lhiGlobalBlock&&!isKaIpsrs)throw Error("MODE FORM BLOK APLIKASI AKTIF. Login sementara ditutup; hanya KA IPSRS yang dapat melanjutkan melalui Reset.");
 const lhiAccessBlocked=!!data.lhi_access_blocked_at||legacyLhiBlock;
 if(lhiAccessBlocked&&!(isKaIpsrs&&lhiGlobalBlock)){
   throw Error("Hak akses aplikasi Anda diblokir karena tidak menginput LHI selama 7 hari kalender berturut-turut. Hubungi KA IPSRS untuk membuka blokir.");
 }
 // Sesi terbatas pemulihan (README Form Blok 7.6): KA IPSRS saat Mode Blok global aktif.
 (data as any).__lhi_recovery_mode=lhiGlobalBlock&&isKaIpsrs;
 return data
}
export async function audit(db:any,s:any,a:string,id:string,k:string,v:any={}){
 const row={username:s.staff_id,staff_id:s.staff_id,action:a,report_id:id,keterangan:k,field_changed:v.field_changed||null,old_value:v.old_value??null,new_value:v.new_value??null,version_before:v.version_before??null,version_after:v.version_after??null};
 for(let attempt=1;attempt<=2;attempt++){
  try{
   const {error}=await db.from("audit_log").insert(row);
   if(!error)return true;
   if(attempt===2)console.error("[AUDIT_LOG_FAILED]",{action:a,report_id:id,staff_id:s.staff_id,error:String(error.message||error)});
  }catch(e){
   if(attempt===2)console.error("[AUDIT_LOG_EXCEPTION]",{action:a,report_id:id,staff_id:s.staff_id,error:String(e)});
  }
  if(attempt===1)await new Promise(resolve=>setTimeout(resolve,150));
 }
 return false;
}
export const LHI_RECOVERY_ACTIONS=new Set(["apiWhoAmI","apiRecordLogin","apiHeartbeat","apiLogout","apiGetSystemInfo","apiGetLhiNotifications","apiMarkLhiNotificationRead","apiGetAccessControl","apiListStaff","apiListEditPermissions","apiGetLhiGraceStatus","apiStartLhiGrace"]);
