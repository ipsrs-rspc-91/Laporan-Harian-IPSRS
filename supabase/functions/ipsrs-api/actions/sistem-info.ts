// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.
// Aksi: apiGetSystemInfo
import { NOT_HANDLED } from "../lib/dispatch.ts";

export async function handleSistemInfo(a:string,d:any,s:any,db:any,ctx:any,req?:Request):Promise<any>{
if(a==="apiGetSystemInfo"){
 if(s.role!=="KA_IPSRS")return{ok:false,msg:"Hanya KA IPSRS yang dapat melihat informasi sistem."};
 const {error}=await db.from("staff").select("staff_id").eq("staff_id",s.staff_id).maybeSingle();
 if(error)throw error;
 return{ok:true,data:{
   system_version:"20261001-KATEGORI-SCROLL4",
   frontend_build:"20261001-KATEGORI-SCROLL4",
   api_version:"ipsrs-api LHI-FORM-BLOK-20261206",
   database_migration:"20260928092227",
   environment:"PRODUCTION",
   git_commit:"628ca81681620769821fe6491ba2aac32d53310d",
   service_worker:"lhi-shell-v20261001-kategori-scroll4",
   api_status:"ONLINE",
   database_status:"CONNECTED",
   last_deployment:"2026-10-02"
 }};
}
return NOT_HANDLED;
}
