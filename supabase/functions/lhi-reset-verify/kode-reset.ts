// Penyimpanan kode Reset KA (temuan R13, cek ulang 10-12-2026).
// Dulu: SHA-256 tanpa garam (64 huruf hex). Kini: PBKDF2-SHA256 dengan garam acak dan putaran banyak,
// disimpan sebagai "pbkdf2-sha256$<putaran>$<garam base64url>$<hasil hex>". Kode tetap 6 digit (keputusan KA).
// Salinan file ini ada di supabase/functions/lhi-reset-verify/kode-reset.ts dan
// supabase/functions/ipsrs-api/lib/kode-reset.ts; gerbang audit memastikan keduanya sama persis.
const enc = new TextEncoder();
export const PUTARAN_KODE_RESET = 600000;
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const b64u = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
const unb64u = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
export function samaWaktuTetap(a: string, b: string) {
  const x = String(a || ""), y = String(b || "");
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
  return d === 0 && x.length > 0;
}
async function pbkdf2Hex(kode: string, garam: Uint8Array<ArrayBuffer>, putaran: number) {
  const key = await crypto.subtle.importKey("raw", enc.encode(kode), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: garam, iterations: putaran }, key, 256));
}
export function bentukLama(tersimpan: string) { return /^[0-9a-f]{64}$/i.test(String(tersimpan || "")); }
export function bentukBaru(tersimpan: string) { return /^pbkdf2-sha256\$\d{5,7}\$[A-Za-z0-9_-]{16,64}\$[0-9a-f]{64}$/.test(String(tersimpan || "")); }
export async function buatSidikKodeReset(kode: string) {
  const garam = new Uint8Array(new ArrayBuffer(16)); crypto.getRandomValues(garam);
  return `pbkdf2-sha256$${PUTARAN_KODE_RESET}$${b64u(garam)}$${await pbkdf2Hex(kode, garam, PUTARAN_KODE_RESET)}`;
}
// Mengembalikan { cocok, perluDiperkuat }. Bentuk lama tetap diterima sampai diperkuat.
export async function cocokkanKodeReset(kode: string, tersimpan: string) {
  const t = String(tersimpan || "");
  if (bentukBaru(t)) {
    const [, putaran, garam, hasil] = t.split("$");
    return { cocok: samaWaktuTetap(await pbkdf2Hex(kode, unb64u(garam), Number(putaran)), hasil.toLowerCase()), perluDiperkuat: false };
  }
  if (bentukLama(t)) {
    const lama = hex(await crypto.subtle.digest("SHA-256", enc.encode(kode)));
    return { cocok: samaWaktuTetap(lama, t.toLowerCase()), perluDiperkuat: true };
  }
  return { cocok: false, perluDiperkuat: false };
}
