// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.
import { corsHeaders } from "npm:@supabase/supabase-js@2.116.0/cors";

// Stage 1 CORS preflight: pass the same cache header to withSupabase, which answers OPTIONS before this handler.
export const cors={...corsHeaders,"Access-Control-Max-Age":"600"};
export function out(b:any,s=200){return new Response(JSON.stringify(b),{status:s,headers:{...cors,"Content-Type":"application/json"}})}
