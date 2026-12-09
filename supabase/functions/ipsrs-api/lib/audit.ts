// Bagian dari fungsi server ipsrs-api: pencatat JEJAK AUDIT (dipindah dari lib/sesi.ts 08-12-2026, isi tidak diubah).

export async function audit(db:any,s:any,a:string,id:string|null,k:string,v:any={}){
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
