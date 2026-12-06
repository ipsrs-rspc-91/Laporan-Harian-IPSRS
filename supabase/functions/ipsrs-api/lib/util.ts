// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.


export function range(month:string){const m=/^\d{4}-\d{2}$/.test(String(month||""))?month:new Date().toISOString().slice(0,7);const [y,mo]=m.split("-").map(Number);return{month:m,start:m+"-01",end:new Date(Date.UTC(y,mo,0)).toISOString().slice(0,10)}}
export function label(r:string){return({KA_IPSRS:"KA IPSRS",ADMINISTRASI:"Administrasi IPSRS",KASIE:"Kasie",STAF:"Staf",PETUGAS_SHIFT:"Petugas Shift"} as any)[r]||r}
// Supabase Data API/PostgREST may cap each response at 1,000 rows.
// Always page until a short/empty page so reports beyond row 1,000 are included.
export async function fetchAllPages(makeQuery:()=>any,pageSize=1000){
 const all:any[]=[];
 for(let from=0;;from+=pageSize){
  const {data,error}=await makeQuery().range(from,from+pageSize-1);
  if(error)throw error;
  const page=data||[];
  all.push(...page);
  if(page.length<pageSize)break;
 }
 return all;
}
