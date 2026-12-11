// BUILD-METADATA: 20261206-LHI-FORM-BLOK4 | rollback baseline 872aa71 (notifikasi nama hidup)
// Pintu utama API IPSRS. Aksi dikelompokkan per modul di folder actions/, fungsi bantu di lib/.
import { withSupabase } from "npm:@supabase/server@1.8.0";
import { LHI_RECOVERY_ACTIONS, staff } from "./lib/sesi.ts";
import { cors, out, pesanAman } from "./lib/http.ts";
import { NOT_HANDLED } from "./lib/dispatch.ts";
import { handleSesi } from "./actions/sesi.ts";
import { handleSistemInfo } from "./actions/sistem-info.ts";
import { handleLhiDisiplin } from "./actions/lhi-disiplin.ts";
import { handleLaporan } from "./actions/laporan.ts";
import { handleMonitoring } from "./actions/monitoring.ts";
import { handleRekap } from "./actions/rekap.ts";
import { handleDashboard } from "./actions/dashboard.ts";
import { handleMasterData } from "./actions/master-data.ts";
import { handleHakAkses } from "./actions/hak-akses.ts";
import { handleCadangan } from "./actions/cadangan.ts";
import { handleJejakAudit } from "./actions/jejak-audit.ts";
import { handleModulUji } from "./actions/modul-uji.ts";
import { handleCekListUtilitas } from "./actions/cek-list-utilitas.ts";

const ACTION_MODULES=[handleSesi,handleSistemInfo,handleLhiDisiplin,handleLaporan,handleMonitoring,handleRekap,handleDashboard,handleMasterData,handleHakAkses,handleCadangan,handleJejakAudit,handleModulUji,handleCekListUtilitas];

async function act(ctx:any,a:string,d:any,req?:Request){
const db=ctx.supabaseAdmin,s=await staff(ctx,req);
if(s.__lhi_recovery_mode&&!LHI_RECOVERY_ACTIONS.has(a))return{ok:false,code:"LHI_RECOVERY_ONLY",msg:"Mode Blok Aplikasi aktif. Selama pemulihan, KA IPSRS hanya dapat membuka menu Hak Akses untuk Buka Blokir dan Mulai Kelonggaran 5 hari (120 jam)."};
for(const handle of ACTION_MODULES){const r=await handle(a,d,s,db,ctx,req);if(r!==NOT_HANDLED)return r;}
await db.from("staff").update({last_seen_at:new Date().toISOString()}).eq("staff_id",s.staff_id);
return{ok:false,msg:"Action API tidak dikenal: "+a}
}
export default{fetch:withSupabase({auth:"user",cors:{headers:cors}},async(req,ctx)=>{if(req.method==="OPTIONS")return new Response("ok",{headers:cors});try{const b=await req.json();return out(await act(ctx,b.action,b.data||{},req))}catch(e:any){console.error(e);return out({ok:false,msg:pesanAman(e)},400)}})};
