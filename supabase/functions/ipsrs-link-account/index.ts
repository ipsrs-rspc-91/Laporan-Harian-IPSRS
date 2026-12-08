// DINONAKTIFKAN 08-12-2026 (audit kode Tahap 2, temuan S6).
// Fungsi lama untuk menautkan akun login ke data petugas saat migrasi (September 2026).
// Masalahnya: ID petugas yang ditautkan tidak dicocokkan dengan nama login pemanggil,
// sehingga petugas yang sudah login dapat menautkan akunnya ke data petugas lain yang belum
// punya akun. Semua 40 petugas sudah tertaut dan aplikasi tidak memakai fungsi ini lagi.
const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };

Deno.serve(() =>
  new Response(
    JSON.stringify({ ok: false, msg: "Endpoint penautan akun lama sudah dinonaktifkan." }),
    { status: 410, headers },
  )
);
