// DINONAKTIFKAN 08-12-2026 (audit kode Tahap 1, temuan K1).
// Fungsi lama ini dipakai saat migrasi akun dari backend Google Apps Script (September 2026).
// Masalahnya: bisa dipanggil tanpa login dan memeriksa password ke alamat skrip yang dikirim
// oleh pemanggil, lalu mengganti password akun petugas. Orang luar dapat membuat skrip
// sendiri di script.google.com dan mengambil alih akun mana pun, termasuk KA IPSRS.
// Aplikasi sudah tidak memakai fungsi ini. Kini selalu menjawab 410 tanpa menyentuh data.
const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };

Deno.serve(() =>
  new Response(
    JSON.stringify({ ok: false, msg: "Endpoint migrasi akun lama sudah dinonaktifkan." }),
    { status: 410, headers },
  )
);
