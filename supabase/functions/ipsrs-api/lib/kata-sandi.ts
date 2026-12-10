// Aturan password baru (pengganti gratis temuan B3, 10-12-2026). Perlindungan "password bocor" Supabase
// (HaveIBeenPwned) hanya ada di paket Pro, sedangkan proyek LHI memakai paket gratis. Server ini menolak
// password yang paling sering dipakai dan paling mudah ditebak saat password diganti atau direset.
// Password lama tidak diperiksa ulang. Panjang minimal tetap 6 karakter seperti sebelumnya.
const UMUM = new Set([
  "123456","1234567","12345678","123456789","1234567890","654321","7654321","87654321","987654321","0987654321",
  "111111","222222","333333","444444","555555","666666","777777","888888","999999","000000","11111111","00000000",
  "112233","121212","123123","123321","123654","123qwe","131313","147258","147258369","159753","159357","456789",
  "789456","789456123","741852963","963852741","696969","202020","212121","101010","1q2w3e","1q2w3e4r","1qaz2wsx",
  "qwerty","qwerty123","qwertyuiop","asdfgh","asdfghjkl","zxcvbn","zxcvbnm","qazwsx","abc123","abcdef","abcd1234",
  "password","password1","password123","passw0rd","pass123","admin","admin123","administrator","welcome","welcome1",
  "login","letmein","iloveyou","iloveu","sunshine","princess","dragon","monkey","master","shadow","superman","batman",
  "football","baseball","soccer","michael","jordan","charlie","freedom","trustno1","starwars","whatever","secret",
  "bismillah","alhamdulillah","sayang","sayangku","cinta","cintaku","rahasia","indonesia","merdeka","garuda",
  "jakarta","bandung","depok","doraemon","kucing","anjing","katasandi","sandi123","indonesia1","bismillah123",
  "rumahsakit","rumah sakit","ipsrs","ipsrs123","puri","puricinere","cinere","rspc","rspc123","rspuricinere",
  "laporan","lhi","lhi123","teknik","teknisi","perawat","dokter",
]);
const KATA_LOKAL = ["ipsrs", "puri", "cinere", "rspc", "lhi", "password", "admin", "rumahsakit"];
const norm = (v: string) => String(v || "").normalize("NFKC").toLowerCase().trim();

function berurutan(p: string) {
  if (p.length < 4) return false;
  const kode = [...p].map((c) => c.charCodeAt(0));
  const naik = kode.every((c, i) => i === 0 || c - kode[i - 1] === 1);
  const turun = kode.every((c, i) => i === 0 || kode[i - 1] - c === 1);
  return naik || turun;
}

// Mengembalikan pesan penolakan, atau null bila password boleh dipakai.
export function cekKataSandiBaru(password: string, identitas: { staffId?: string; nama?: string; login?: string } = {}) {
  const asli = String(password || "");
  if (asli.length < 6) return "Password baru minimal 6 karakter.";
  if (asli.length > 72) return "Password baru maksimal 72 karakter.";
  const p = norm(asli);
  const tanpaAngka = p.replace(/[0-9\s._\-!@#$%^&*]+/g, "");
  if (new Set(p).size === 1) return "Password tidak boleh berisi satu karakter yang diulang.";
  if (berurutan(p)) return "Password tidak boleh berupa urutan seperti 123456 atau abcdef.";
  if (UMUM.has(p) || UMUM.has(p.replace(/\s+/g, ""))) return "Password ini termasuk yang paling sering dipakai dan mudah ditebak. Pilih password lain.";
  if (KATA_LOKAL.includes(tanpaAngka)) return "Password tidak boleh hanya nama rumah sakit, IPSRS, atau kata umum ditambah angka.";
  for (const v of [identitas.staffId, identitas.login, ...String(identitas.nama || "").split(/\s+/)]) {
    const n = norm(String(v || ""));
    if (n.length >= 3 && p.includes(n)) return "Password tidak boleh memuat nama atau ID login petugas.";
  }
  return null;
}
