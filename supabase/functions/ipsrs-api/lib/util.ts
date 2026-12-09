// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.


// Temuan R6 (cek ulang 10-12-2026): bulan bawaan dulu memakai jam UTC (London), sehingga tanggal 1 pukul 00.00
// sampai 06.59 WIB masih terbaca bulan lalu. Sekarang memakai tanggal WIB.
export function wibMonth(now:Date=new Date()){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta"}).format(now).slice(0,7)}
export function range(month:string){const m=/^\d{4}-\d{2}$/.test(String(month||""))?month:wibMonth();const [y,mo]=m.split("-").map(Number);return{month:m,start:m+"-01",end:new Date(Date.UTC(y,mo,0)).toISOString().slice(0,10)}}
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
