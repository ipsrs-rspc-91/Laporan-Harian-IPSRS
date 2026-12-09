// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.
// Aksi: apiGetSystemInfo
import { NOT_HANDLED } from "../lib/dispatch.ts";
import { BUILD_INFO } from "../lib/build-info.ts";

export async function handleSistemInfo(a:string,d:any,s:any,db:any,ctx:any,req?:Request):Promise<any>{
if(a==="apiGetSystemInfo"){
 if(s.role!=="KA_IPSRS")return{ok:false,msg:"Hanya KA IPSRS yang dapat melihat informasi sistem."};
 const {error}=await db.from("staff").select("staff_id").eq("staff_id",s.staff_id).maybeSingle();
 if(error)throw error;
 // Temuan S3 (cek ulang 10-12-2026): versi, commit, dan migrasi dulu ditulis mati di sini (terakhir 01-10 dan 28-09).
 // Kini dari identitas pemasangan yang ditulis GitHub saat memasang. Versi tampilan dibaca tampilan dari build-info.json.
 return{ok:true,data:{
   api_version:"ipsrs-api "+String(BUILD_INFO.commit).slice(0,12),
   database_migration:BUILD_INFO.migration,
   deployed_at:BUILD_INFO.deployed_at||null,
   environment:"PRODUCTION",
   api_status:"ONLINE",
   database_status:"CONNECTED"
 }};
}
return NOT_HANDLED;
}
