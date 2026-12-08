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
   // Penautan otomatis akun login ke data petugas (dipakai saat migrasi akun).
   // Audit Tahap 1 temuan S1 (08-12-2026): hanya untuk email resmi @auth.ipsrs.local dan hanya
   // bila petugas belum tertaut ke akun lain. Dulu email apa pun (misal kaipsrs@domain-lain)
   // ditautkan berdasarkan nama di depan @ dan tautan lama ditimpa.
   const OFFICIAL_DOMAIN="@auth.ipsrs.local";
   if(email.endsWith(OFFICIAL_DOMAIN)){
    const local=email.slice(0,-OFFICIAL_DOMAIN.length);
    const staffId=local==="kaipsrs"?"KAIPSRS":local.toUpperCase();
    const r=await ctx.supabaseAdmin.from("staff").select("staff_id,nama,jabatan,role,bidang,status,auth_user_id,last_login_at,last_seen_at,last_login_device,lhi_manual_unblock_until,lhi_access_blocked_at,lhi_access_block_reason").eq("staff_id",staffId).maybeSingle();
    if(r.error)throw r.error;
    if(r.data&&(!r.data.auth_user_id||r.data.auth_user_id===uid)){
     data=r.data;
     if(!r.data.auth_user_id){
      const {error:linkError}=await ctx.supabaseAdmin.from("staff").update({auth_user_id:uid}).eq("staff_id",r.data.staff_id).is("auth_user_id",null);
      if(linkError)throw linkError;
     }
    }
   }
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
export const LHI_RECOVERY_ACTIONS=new Set(["apiWhoAmI","apiRecordLogin","apiHeartbeat","apiLogout","apiGetSystemInfo","apiGetLhiNotifications","apiMarkLhiNotificationRead","apiGetAccessControl","apiListStaff","apiListEditPermissions","apiGetLhiGraceStatus","apiStartLhiGrace"]);
