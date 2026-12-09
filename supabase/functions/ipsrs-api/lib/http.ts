// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.
import { corsHeaders } from "npm:@supabase/supabase-js@2.116.0/cors";

// Stage 1 CORS preflight: pass the same cache header to withSupabase, which answers OPTIONS before this handler.
export const cors={...corsHeaders,"Access-Control-Max-Age":"600"};
export function out(b:any,s=200){return new Response(JSON.stringify(b),{status:s,headers:{...cors,"Content-Type":"application/json"}})}

// Temuan R4 dan R5 (cek ulang 10-12-2026): galat database dulu dikirim mentah ke petugas (pesan teknis berbahasa
// Inggris, nama tabel dan kolom). Pesan yang ditulis untuk pengguna tetap diteruskan: RAISE EXCEPTION di database
// (kode P0001) dan Error() dari kode server sendiri. Selain itu diganti pesan umum; rincian tetap di log server.
export const PESAN_UMUM="Terjadi kesalahan server. Coba lagi; bila berulang, hubungi KA IPSRS.";
export function pesanAman(e:any):string{
 const code=typeof e?.code==="string"?e.code:"";
 if(code){
  if(code==="P0001")return String(e.message||PESAN_UMUM);
  if(code==="23505")return "Data yang sama sudah ada. Muat ulang lalu periksa kembali.";
  if(code.startsWith("22")||code.startsWith("23"))return "Isian tidak valid atau tidak lengkap. Periksa kembali data yang diisi.";
  return PESAN_UMUM;
 }
 if(e instanceof Error&&e.name==="Error"&&e.message)return e.message;
 return PESAN_UMUM;
}
