// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.
// Aksi: apiGetMasterData, apiTambahAreaKerja, apiTambahItem, apiManageMasterData, apiListMasterItemReviews, apiReviewMasterItem
// Pembersihan penutup audit 10-12-2026: apiGetKategoriKustom, apiGetAreaKerjaKustom, apiGetItemKustom, dan apiTambahKategori
// dibuang karena tidak dipanggil tampilan sejak master data dibaca utuh lewat apiGetMasterData; kategori baku dikunci.
import { fetchAllPages } from "../lib/util.ts";
import { audit } from "../lib/audit.ts";
import { NOT_HANDLED } from "../lib/dispatch.ts";

// 12 kategori baku dikunci di database (pemicu prevent_kategori_master_mutation); server menolak lebih awal dengan
// pesan yang jelas, bukan galat database (pembersihan penutup audit 10-12-2026).
// Nama dicocokkan persis tanpa beda huruf besar kecil; tanda % dan _ dari isian tidak dianggap pola (audit ulang 12-12-2026).
function polaPersis(v:string){return String(v).replace(/[\\%_]/g,(m)=>"\\"+m);}
const KATEGORI_TERKUNCI="Kategori baku sudah dikunci. Kategori tidak dapat ditambah, diubah, atau dinonaktifkan.";

export async function handleMasterData(a:string,d:any,s:any,db:any,ctx:any,req?:Request):Promise<any>{
if(a==="apiGetMasterData"){
 // Dibaca per halaman sampai habis: master data mendekati batas server 1.000 baris.
 const data=await fetchAllPages(()=>db.from("master_data").select("id,data_type,parent_id,name,sort_order,is_active").eq("is_active",true).order("sort_order").order("id"));
 const rows=data||[], byId:any={};for(const x of rows)byId[String(x.id)]=x;
 const areas:any[]=[],items:any={},categories:any[]=[],displayNameById:any={};
 for(const x of rows){const type=String(x.data_type||"").toUpperCase(),name=String(x.name||"").trim();if(!name)continue;
  if(type==="AREA"){displayNameById[String(x.id)]=name;areas.push({id:x.id,name,sort_order:x.sort_order,parent_id:null});}
  else if(type==="SUBAREA"){const parent=byId[String(x.parent_id)];if(parent&&parent.data_type==="AREA"){const display=String(parent.name)+" / "+name;displayNameById[String(x.id)]=display;areas.push({id:x.id,name:display,sort_order:x.sort_order,parent_id:x.parent_id,sub_area:name});}}
  else if(type==="KATEGORI")categories.push({id:x.id,name,sort_order:x.sort_order});
 }
 for(const x of rows){if(String(x.data_type||"").toUpperCase()!=="ITEM")continue;const parent=displayNameById[String(x.parent_id)];if(parent)(items[parent]??=[]).push(String(x.name||"").trim());}
 areas.sort((a:any,b:any)=>Number(a.sort_order||0)-Number(b.sort_order||0)||String(a.name).localeCompare(String(b.name),"id"));
 categories.sort((a:any,b:any)=>Number(a.sort_order||0)-Number(b.sort_order||0)||String(a.name).localeCompare(String(b.name),"id"));
 return{ok:true,data:{areas,items,kategori:categories}};
}
if(a==="apiTambahAreaKerja"){if(s.role!=="KA_IPSRS")return{ok:false,msg:"Hanya KA IPSRS yang dapat menambah area kerja."};const n=String(d.nama||"").trim();if(!n)return{ok:false,msg:"Nama area kerja wajib diisi."};if(n.length>120)return{ok:false,msg:"Nama area kerja maksimal 120 karakter."};const norm=(v:any)=>String(v||"").trim().toLocaleLowerCase("id");const staticList=Array.isArray(d.staticList)?d.staticList:[];if(staticList.some((x:any)=>norm(x)===norm(n)))return{ok:false,msg:"Area kerja sudah ada."};const {data:dup}=await db.from("master_data").select("id").eq("data_type","AREA").ilike("name",polaPersis(n)).limit(1);if((dup||[]).length)return{ok:false,msg:"Area kerja sudah ada."};const {data,error}=await db.from("master_data").insert({data_type:"AREA",name:n,sort_order:999,is_active:true,created_by:ctx.userClaims.sub}).select("id,name").single();if(error)throw error;await audit(db,s,"MASTER_DATA_CREATE",null,"Menambah area kerja dari Form Input",{new_value:JSON.stringify(data)});return{ok:true,area:data.name}}
if(a==="apiTambahItem"){
 const ar=String(d.area||"").trim(),n=String(d.nama||"").trim(),allowSimilar=d.allowSimilar===true;
 if(!ar||!n)return{ok:false,msg:"Area dan nama item wajib diisi."};
 if(n.length>120)return{ok:false,msg:"Nama item maksimal 120 karakter."};
 const normalizeItem=(v:any)=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("id").replace(/[^a-z0-9]+/g," ").trim().replace(/\s+/g," ");
 const norm=normalizeItem(n);if(!norm)return{ok:false,msg:"Nama item tidak valid."};
 // Audit ulang 12-12-2026: Form Input menampilkan Sub Area sebagai "Area / Sub Area"; dulu hanya Area yang dicari,
 // sehingga item baru di Sub Area selalu ditolak "Area kerja tidak ditemukan".
 let a1:any=null;
 {const {data:x,error:ae}=await db.from("master_data").select("id,name,is_active").eq("data_type","AREA").ilike("name",polaPersis(ar)).maybeSingle();if(ae)throw ae;a1=x;}
 if(!a1&&ar.includes(" / ")){
  const i=ar.indexOf(" / "),induk=ar.slice(0,i).trim(),sub=ar.slice(i+3).trim();
  const {data:pa,error:pe1}=await db.from("master_data").select("id").eq("data_type","AREA").eq("is_active",true).ilike("name",polaPersis(induk)).maybeSingle();if(pe1)throw pe1;
  if(pa){const {data:sa,error:se}=await db.from("master_data").select("id,name,is_active").eq("data_type","SUBAREA").eq("parent_id",pa.id).ilike("name",polaPersis(sub)).maybeSingle();if(se)throw se;a1=sa;}
 }
 if(!a1||!a1.is_active)return{ok:false,msg:"Area kerja tidak ditemukan atau tidak aktif."};
 // Global scan: active ITEM records from every AREA/SUBAREA, not just the selected parent.
 const rows=await fetchAllPages(()=>db.from("master_data").select("id,name,parent_id,is_active").eq("data_type","ITEM").eq("is_active",true).order("id"),1000);
 const parents=await fetchAllPages(()=>db.from("master_data").select("id,name,parent_id,data_type,is_active").in("data_type",["AREA","SUBAREA"]).eq("is_active",true).order("id"));
 const parentById=new Map((parents||[]).map((x:any)=>[Number(x.id),x]));
 const locationOf=(parentId:any)=>{
  const p=parentById.get(Number(parentId));if(!p)return "Lokasi tidak diketahui";
  if(p.data_type==="SUBAREA"){
   const a=parentById.get(Number(p.parent_id));
   return a?String(a.name)+" / "+String(p.name):String(p.name);
  }
  return String(p.name);
 };
 const combined:any[]=(rows||[]).map((r:any)=>({...r,area:locationOf(r.parent_id)}));
 const levenshtein=(x:string,y:string)=>{if(x===y)return 0;if(!x.length)return y.length;if(!y.length)return x.length;let prev=Array.from({length:y.length+1},(_,i)=>i);for(let i=1;i<=x.length;i++){const cur=[i];for(let j=1;j<=y.length;j++)cur[j]=Math.min(cur[j-1]+1,prev[j]+1,prev[j-1]+(x[i-1]===y[j-1]?0:1));prev=cur;}return prev[y.length];};
 const tokenScore=(x:string,y:string)=>{const X=new Set(x.split(" ").filter(Boolean)),Y=new Set(y.split(" ").filter(Boolean));if(!X.size||!Y.size)return 0;let overlap=0;for(const t of X)if(Y.has(t))overlap++;return overlap/(X.size+Y.size-overlap)};
 const scored=combined.map((r:any)=>{const rn=normalizeItem(r.name);const lev=1-levenshtein(norm,rn)/Math.max(norm.length,rn.length,1);const tok=tokenScore(norm,rn);return{name:r.name,area:r.area,score:Math.max(lev,tok),normalized:rn};});
 const exact=scored.find((x:any)=>x.normalized===norm);
 if(exact)return{ok:false,msg:"ITEM SUDAH TERDAFTAR secara global pada lokasi: "+exact.area+". Penambahan ulang di area berbeda diblokir.",candidates:[{name:exact.name,area:exact.area,score:1}],exact:true};
 const candidates=scored.filter((x:any)=>x.score>=0.58&&(x.normalized.includes(norm)||norm.includes(x.normalized)||tokenScore(norm,x.normalized)>=0.5||x.score>=0.68)).sort((x:any,y:any)=>y.score-x.score).slice(0,5).map((x:any)=>({name:x.name,area:x.area,score:Number(x.score.toFixed(2))}));
 if(candidates.length&&!allowSimilar)return{ok:false,needs_choice:true,msg:"Ditemukan item yang mirip. Periksa kandidat terlebih dahulu.",candidates};
 const {data,error}=await db.from("master_data").insert({data_type:"ITEM",parent_id:a1.id,name:n,sort_order:999,is_active:true,created_by:ctx.userClaims.sub}).select("id,name").single();
 if(error){if(String(error.code||"")==="23505"||/duplicate|sudah ada|already exists/i.test(String(error.message||"")))return{ok:false,msg:"Item sama sudah ditambahkan oleh pengguna lain. Muat ulang daftar item dan pilih data yang sudah ada."};throw error;}
 // Use the trusted staff record resolved from the authenticated session, not a client-supplied name.
 const {error:reviewError}=await db.from("master_item_review_queue").update({submitted_by_staff_id:s.staff_id,submitted_by_name:s.nama,submitted_by_role:s.role,updated_at:new Date().toISOString()}).eq("master_data_id",data.id);
 if(reviewError)throw reviewError;
 return{ok:true,item:data.name}
}
if(a==="apiManageMasterData"){
 if(s.role!=="KA_IPSRS")return{ok:false,msg:"Hanya KA IPSRS yang dapat mengelola master data."};
 const op=String(d.operation||"LIST").toUpperCase(),now=new Date().toISOString();
 const validTypes=["KATEGORI","AREA","SUBAREA","ITEM"];
 if(op==="LIST"){
  const data=await fetchAllPages(()=>db.from("master_data").select("id,data_type,parent_id,name,sort_order,is_active,created_at,updated_at").order("data_type").order("sort_order").order("name").order("id"));const rows=data||[],byId:any={};for(const r of rows)byId[String(r.id)]=r;
  return{ok:true,data:rows.map((r:any)=>({...r,parent_name:r.parent_id?String(byId[String(r.parent_id)]?.name||""):"",parent_type:r.parent_id?String(byId[String(r.parent_id)]?.data_type||""):""}))};
 }
 if(op==="CREATE"){
  const type=String(d.data_type||"").toUpperCase(),name=String(d.name||"").trim(),parentId=d.parent_id==null||d.parent_id===""?null:Number(d.parent_id);
  if(!validTypes.includes(type))return{ok:false,msg:"Jenis master data tidak valid."};
  if(type==="KATEGORI")return{ok:false,msg:KATEGORI_TERKUNCI};
  if(!name||name.length>120)return{ok:false,msg:"Nama wajib diisi (maksimal 120 karakter)."};
  if(["KATEGORI","AREA"].includes(type)&&parentId!==null)return{ok:false,msg:"Kategori dan Area Kerja utama tidak boleh memiliki induk."};
  if(["SUBAREA","ITEM"].includes(type)&&(parentId===null||!Number.isInteger(parentId)||parentId<1))return{ok:false,msg:type==="SUBAREA"?"Pilih Area Kerja induk.":"Pilih Area Kerja atau Sub Area Kerja induk."};
  if(type==="SUBAREA"||type==="ITEM"){
   const {data:p,error:pe}=await db.from("master_data").select("id,name,is_active,data_type").eq("id",parentId).maybeSingle();if(pe)throw pe;
   const validParent=type==="SUBAREA"?p?.data_type==="AREA":(p?.data_type==="AREA"||p?.data_type==="SUBAREA");
   if(!p||!p.is_active||!validParent)return{ok:false,msg:"Data induk tidak ditemukan, tidak aktif, atau jenisnya tidak sesuai."};
  }
  let q=db.from("master_data").select("id,name").eq("data_type",type).ilike("name",polaPersis(name));
  q=["KATEGORI","AREA"].includes(type)?q.is("parent_id",null):q.eq("parent_id",parentId);
  const {data:dups,error:de}=await q.limit(1);if(de)throw de;if((dups||[]).length)return{ok:false,msg:"Nama sudah digunakan pada kelompok tersebut."};
  const {data:created,error}=await db.from("master_data").insert({data_type:type,parent_id:["SUBAREA","ITEM"].includes(type)?parentId:null,name,sort_order:Number.isInteger(Number(d.sort_order))?Math.max(0,Math.min(9999,Number(d.sort_order))):999,is_active:true,created_by:ctx.userClaims.sub,updated_by:ctx.userClaims.sub}).select("id,data_type,parent_id,name,sort_order,is_active").single();if(error)throw error;
  await audit(db,s,"MASTER_DATA_CREATE",null,"Menambah master data",{new_value:JSON.stringify(created)});
  return{ok:true,data:created,msg:"Master data berhasil ditambahkan."};
 }
 if(op==="UPDATE"){
  const id=Number(d.id),name=String(d.name||"").trim(),sortOrder=Number(d.sort_order),requestedParent=d.parent_id==null||d.parent_id===""?null:Number(d.parent_id);
  if(!Number.isInteger(id)||id<1)return{ok:false,msg:"ID master data tidak valid."};
  if(!name||name.length>120)return{ok:false,msg:"Nama wajib diisi (maksimal 120 karakter)."};
  const {data:old,error:oe}=await db.from("master_data").select("id,data_type,parent_id,name,sort_order,is_active").eq("id",id).maybeSingle();if(oe)throw oe;if(!old)return{ok:false,msg:"Master data tidak ditemukan."};
  const type=String(old.data_type||"").toUpperCase();if(!validTypes.includes(type))return{ok:false,msg:"Jenis master data tidak didukung."};
  if(type==="KATEGORI")return{ok:false,msg:KATEGORI_TERKUNCI};
  let targetParent:any=null;
  if(type==="SUBAREA"||type==="ITEM"){
   targetParent=requestedParent||old.parent_id;
   const {data:p,error:pe}=await db.from("master_data").select("id,data_type,is_active").eq("id",targetParent).maybeSingle();if(pe)throw pe;
   const validParent=type==="SUBAREA"?p?.data_type==="AREA":(p?.data_type==="AREA"||p?.data_type==="SUBAREA");
   if(!p||!p.is_active||!validParent)return{ok:false,msg:"Data induk tujuan tidak aktif atau jenisnya tidak sesuai."};
  }
  let q=db.from("master_data").select("id").eq("data_type",type).ilike("name",polaPersis(name)).neq("id",id);
  q=["KATEGORI","AREA"].includes(type)?q.is("parent_id",null):q.eq("parent_id",targetParent);
  const {data:dups,error:de}=await q.limit(1);if(de)throw de;if((dups||[]).length)return{ok:false,msg:"Nama sudah digunakan pada kelompok tersebut."};
  const patch:any={name,updated_at:now,updated_by:ctx.userClaims.sub};if(type==="SUBAREA"||type==="ITEM")patch.parent_id=targetParent;if(Number.isInteger(sortOrder)&&sortOrder>=0&&sortOrder<=9999)patch.sort_order=sortOrder;
  const {data:updated,error:ue}=await db.from("master_data").update(patch).eq("id",id).select("id,data_type,parent_id,name,sort_order,is_active").single();if(ue)throw ue;
  if(type==="ITEM"){const {data:parent,error:pe}=await db.from("master_data").select("name").eq("id",updated.parent_id).maybeSingle();if(pe)throw pe;await db.from("master_item_review_queue").update({item_name:updated.name,area_name:parent?.name||"",updated_at:now}).eq("master_data_id",id);}
  await audit(db,s,"MASTER_DATA_UPDATE",null,"Mengubah master data",{old_value:JSON.stringify(old),new_value:JSON.stringify(updated)});
  return{ok:true,data:updated,msg:"Perubahan master data berhasil disimpan."};
 }
 if(op==="SET_ACTIVE"||op==="DELETE"){
  const id=Number(d.id);if(!Number.isInteger(id)||id<1)return{ok:false,msg:"ID master data tidak valid."};
  const active=op==="DELETE"?false:d.is_active===true;
  const {data:old,error:oe}=await db.from("master_data").select("id,data_type,parent_id,name,is_active").eq("id",id).maybeSingle();if(oe)throw oe;if(!old)return{ok:false,msg:"Master data tidak ditemukan."};
  const type=String(old.data_type||"").toUpperCase();
  if(type==="KATEGORI")return{ok:false,msg:KATEGORI_TERKUNCI};
  if(!active&&["AREA","SUBAREA"].includes(type)){
   const childTypes=type==="AREA"?["SUBAREA","ITEM"]:["ITEM"];
   for(const childType of childTypes){
    let q=db.from("master_data").select("id,data_type,parent_id,name,is_active").eq("data_type",childType).eq("parent_id",id).eq("is_active",true);
    const {data:children,error:ce}=await q;if(ce)throw ce;
    for(const child of children||[]){
     const {error:childError}=await db.from("master_data").update({is_active:false,updated_at:now,updated_by:ctx.userClaims.sub}).eq("id",child.id);if(childError)throw childError;
     await audit(db,s,"MASTER_DATA_DEACTIVATE",null,"Nonaktif otomatis karena induk dihapus",{old_value:JSON.stringify(child),new_value:JSON.stringify({...child,is_active:false})});
     if(childType==="SUBAREA"){
      const {data:grand,error:ge}=await db.from("master_data").select("id,data_type,parent_id,name,is_active").eq("data_type","ITEM").eq("parent_id",child.id).eq("is_active",true);if(ge)throw ge;
      for(const item of grand||[]){const {error:ie}=await db.from("master_data").update({is_active:false,updated_at:now,updated_by:ctx.userClaims.sub}).eq("id",item.id);if(ie)throw ie;await audit(db,s,"MASTER_DATA_DEACTIVATE",null,"Nonaktif otomatis karena sub area dihapus",{old_value:JSON.stringify(item),new_value:JSON.stringify({...item,is_active:false})});}
     }
    }
   }
  }
  const {data:updated,error:ue}=await db.from("master_data").update({is_active:active,updated_at:now,updated_by:ctx.userClaims.sub}).eq("id",id).select("id,data_type,parent_id,name,is_active").single();if(ue)throw ue;
  await audit(db,s,active?"MASTER_DATA_REACTIVATE":"MASTER_DATA_DEACTIVATE",null,active?"Mengaktifkan kembali master data":"Menghapus (menonaktifkan) master data; data laporan lama dipertahankan",{old_value:JSON.stringify(old),new_value:JSON.stringify(updated)});
  return{ok:true,data:updated,msg:active?"Master data diaktifkan kembali.":"Data dinonaktifkan. Riwayat laporan lama tetap dipertahankan."};
 }
 return{ok:false,msg:"Operasi master data tidak dikenal."};
}
if(a==="apiListMasterItemReviews"){
 if(s.role!=="KA_IPSRS")return{ok:false,msg:"Hanya KA IPSRS yang dapat memeriksa item baru."};
 const status=String(d.status||"MENUNGGU").toUpperCase();
 const allowed=["MENUNGGU","SESUAI","PERLU_KOREKSI","DITOLAK","SEMUA"];
 if(!allowed.includes(status))return{ok:false,msg:"Filter status tidak valid."};
 // Temuan R9 (cek ulang 10-12-2026): daftar dibatasi 300 baris tanpa pemberitahuan, dan lencana jumlah menunggu
 // ikut terpotong. Kini jumlah sebenarnya dikirim (total) agar tampilan bisa memberi tahu.
 const BATAS=300;
 let q=db.from("master_item_review_queue").select("*",{count:"exact"}).order("submitted_at",{ascending:false}).limit(BATAS);
 if(status!=="SEMUA")q=q.eq("status",status);
 const {data,error,count}=await q;
 if(error)throw error;
 return{ok:true,data:data||[],total:typeof count==="number"?count:(data||[]).length,limit:BATAS};
}
if(a==="apiReviewMasterItem"){
 if(s.role!=="KA_IPSRS")return{ok:false,msg:"Hanya KA IPSRS yang dapat memeriksa item baru."};
 const id=Number(d.reviewId),status=String(d.status||"").toUpperCase(),note=String(d.note||"").trim(),corrected=String(d.correctedName||"").trim();
 if(!Number.isInteger(id)||id<1)return{ok:false,msg:"ID pemeriksaan tidak valid."};
 if(!["SESUAI","PERLU_KOREKSI","DITOLAK"].includes(status))return{ok:false,msg:"Status pemeriksaan tidak valid."};
 if(status==="PERLU_KOREKSI"&&!corrected&&!note)return{ok:false,msg:"Isi nama koreksi atau catatan untuk item ini."};
 const {data:row,error:re}=await db.from("master_item_review_queue").select("review_id,master_data_id,item_name,status").eq("review_id",id).maybeSingle();
 if(re)throw re;
 if(!row)return{ok:false,msg:"Item pemeriksaan tidak ditemukan."};
 if(corrected){
   if(corrected.length>120)return{ok:false,msg:"Nama item maksimal 120 karakter."};
   const {data:masterRow,error:me}=await db.from("master_data").select("parent_id").eq("id",row.master_data_id).eq("data_type","ITEM").maybeSingle();if(me)throw me;if(!masterRow)return{ok:false,msg:"Item master data sudah tidak ditemukan."};const {data:dups,error:de}=await db.from("master_data").select("id").eq("data_type","ITEM").eq("parent_id",masterRow.parent_id).ilike("name",polaPersis(corrected)).neq("id",row.master_data_id).limit(1);
   if(de)throw de;
   if((dups||[]).length)return{ok:false,msg:"Nama koreksi sudah digunakan pada area tersebut."};
   const {error:ue}=await db.from("master_data").update({name:corrected,updated_at:new Date().toISOString(),updated_by:ctx.userClaims.sub}).eq("id",row.master_data_id).eq("data_type","ITEM");
   if(ue)throw ue;
 }
 if(status==="DITOLAK"){
   const {error:de}=await db.from("master_data").update({is_active:false,updated_at:new Date().toISOString(),updated_by:ctx.userClaims.sub}).eq("id",row.master_data_id).eq("data_type","ITEM");
   if(de)throw de;
 }
 const {data:updated,error:qe}=await db.from("master_item_review_queue").update({item_name:corrected||row.item_name,status,checked_by_staff_id:s.staff_id,checked_by_name:s.nama,checked_at:new Date().toISOString(),review_note:note||null,updated_at:new Date().toISOString()}).eq("review_id",id).select("*").single();
 if(qe)throw qe;
 await audit(db,s,"REVIEW_MASTER_ITEM",null,"Pemeriksaan item master data",{field_changed:"status",old_value:row.status,new_value:status});
 return{ok:true,data:updated};
}
return NOT_HANDLED;
}
