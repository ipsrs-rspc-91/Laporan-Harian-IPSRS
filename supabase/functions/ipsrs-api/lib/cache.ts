// Bagian dari fungsi server ipsrs-api. Dipecah per modul 06-12-2026 tanpa mengubah perilaku.


// PERF 20260923: read paths use short-lived cache + selective payloads; date index added in Supabase migration.
export const reportCache=new Map<string,{at:number,value:any}>();
 export const CACHE_TTL=5000;
export const accessSettingCache=new Map<string,{at:number,value:string}>();
export const editPermissionCache=new Map<string,{at:number,value:boolean}>();
export const reportOwnerRoleCache=new Map<string,{at:number,value:string}>();
export const PERMISSION_CACHE_TTL=15000;
export const OWNER_ROLE_CACHE_TTL=15000;
export function cacheGet(k:string){const x=reportCache.get(k);return x&&Date.now()-x.at<CACHE_TTL?x.value:null}
export function cacheSet(k:string,v:any){reportCache.set(k,{at:Date.now(),value:v});return v}
export function cacheClear(){reportCache.clear();accessSettingCache.clear();editPermissionCache.clear();reportOwnerRoleCache.clear()}
