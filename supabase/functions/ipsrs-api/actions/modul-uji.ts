// Bagian dari fungsi server ipsrs-api: saklar modul uji coba (MASTER_PROJECT Bagian 6.4, keputusan KA IPSRS 10-12-2026).
// Aksi: apiModulUjiSaya, apiCatatErrorModul (semua akun login), apiGetModulUji, apiSetModulUji (khusus KA IPSRS)
import { NOT_HANDLED } from "../lib/dispatch.ts";
import { audit } from "../lib/audit.ts";
import { bolehPakai, hariLancar, HARI_PEMANTAUAN } from "../lib/modul-uji.ts";

const AKSI = new Set(["apiModulUjiSaya", "apiCatatErrorModul", "apiGetModulUji", "apiSetModulUji"]);
const BATAS_ERROR_PER_HARI = 50;
const NAMA_TAHAP: Record<string, string> = { UJI_KA: "Uji KA", BERTAHAP: "Bertahap", SEMUA: "Semua petugas", TETAP: "Tetap" };

function awalHariWibIso() {
  const wib = new Date(Date.now() + 7 * 3600000);
  return new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate()) - 7 * 3600000).toISOString();
}

export async function handleModulUji(a: string, d: any, s: any, db: any, _ctx: any, _req?: Request): Promise<any> {
  if (!AKSI.has(a)) return NOT_HANDLED;

  if (a === "apiModulUjiSaya") {
    const { data, error } = await db.from("modul_uji").select("kode,tahap,petugas_terpilih");
    if (error) throw error;
    const modul = (data || []).filter((m: any) => bolehPakai(m, s)).map((m: any) => ({ kode: m.kode, tahap: m.tahap }));
    return { ok: true, modul };
  }

  if (a === "apiCatatErrorModul") {
    const kode = String(d.kode || "").trim(), pesan = String(d.pesan || "").trim().slice(0, 500);
    if (!kode || !pesan) return { ok: false, msg: "Data error modul tidak lengkap." };
    const { data: m, error } = await db.from("modul_uji").select("kode,tahap,petugas_terpilih").eq("kode", kode).maybeSingle();
    if (error) throw error;
    // Hanya modul yang masih dipantau dan dipakai akun ini; modul TETAP tidak lagi dihitung.
    if (!m || m.tahap === "TETAP" || !bolehPakai(m, s)) return { ok: true, dicatat: false };
    const { count, error: ce } = await db.from("modul_uji_error").select("error_id", { count: "exact", head: true })
      .eq("kode", kode).eq("staff_id", s.staff_id).gte("terjadi_at", awalHariWibIso());
    if (ce) throw ce;
    if ((count || 0) >= BATAS_ERROR_PER_HARI) return { ok: true, dicatat: false };
    const { error: ie } = await db.from("modul_uji_error").insert({ kode, sumber: "PERANGKAT", staff_id: s.staff_id, pesan });
    if (ie) throw ie;
    return { ok: true, dicatat: true };
  }

  // Pengaturan saklar hanya oleh KA IPSRS.
  if (s.role !== "KA_IPSRS") return { ok: false, msg: "Hanya KA IPSRS yang dapat mengatur modul uji coba." };

  if (a === "apiGetModulUji") {
    const { data, error } = await db.from("modul_uji").select("*").neq("tahap", "TETAP").order("created_at", { ascending: true });
    if (error) throw error;
    const tujuhHari = new Date(Date.now() - 7 * 86400000).toISOString();
    const hasil = [];
    for (const m of data || []) {
      const { data: akhir, error: e1 } = await db.from("modul_uji_error").select("terjadi_at,pesan").eq("kode", m.kode).order("terjadi_at", { ascending: false }).limit(1);
      if (e1) throw e1;
      const { count, error: e2 } = await db.from("modul_uji_error").select("error_id", { count: "exact", head: true }).eq("kode", m.kode).gte("terjadi_at", tujuhHari);
      if (e2) throw e2;
      const errAkhir = akhir && akhir[0] ? akhir[0] : null;
      const lancar = m.tahap === "SEMUA" ? hariLancar(m.mulai_pantau_at, errAkhir?.terjadi_at || null) : 0;
      hasil.push({
        kode: m.kode, nama: m.nama, keterangan: m.keterangan || "", tahap: m.tahap, nama_tahap: NAMA_TAHAP[m.tahap] || m.tahap,
        petugas_terpilih: m.petugas_terpilih || [], mulai_pantau_at: m.mulai_pantau_at, updated_at: m.updated_at,
        error_7_hari: count || 0, error_terakhir_at: errAkhir?.terjadi_at || null, error_terakhir: errAkhir?.pesan || "",
        hari_lancar: lancar, hari_target: HARI_PEMANTAUAN, siap_tetap: m.tahap === "SEMUA" && lancar >= HARI_PEMANTAUAN,
      });
    }
    return { ok: true, data: hasil, hari_target: HARI_PEMANTAUAN };
  }

  if (a === "apiSetModulUji") {
    const kode = String(d.kode || "").trim(), tahap = String(d.tahap || "").trim(), ulang = d.ulangHitungan === true;
    const { data: m, error } = await db.from("modul_uji").select("*").eq("kode", kode).maybeSingle();
    if (error) throw error;
    if (!m) return { ok: false, msg: "Modul uji tidak ditemukan." };
    if (m.tahap === "TETAP") return { ok: false, msg: "Modul sudah tetap di aplikasi utama dan tidak lagi diatur di sini." };
    const now = new Date().toISOString();
    const ubah: any = { updated_at: now, updated_by: s.staff_id };
    let ket = "";

    if (ulang) {
      if (m.tahap !== "SEMUA") return { ok: false, msg: "Hitungan pemantauan hanya ada pada tahap Semua petugas." };
      ubah.mulai_pantau_at = now;
      ket = "Hitungan pemantauan modul " + m.nama + " diulang dari hari ke-1";
    } else if (Array.isArray(d.petugasTerpilih) && !tahap) {
      const daftar = [...new Set(d.petugasTerpilih.map((x: any) => String(x || "").trim()).filter(Boolean))].slice(0, 50);
      if (m.tahap !== "BERTAHAP") return { ok: false, msg: "Daftar petugas terpilih hanya dipakai pada tahap Bertahap." };
      if (!daftar.length) return { ok: false, msg: "Pilih minimal satu petugas." };
      ubah.petugas_terpilih = daftar;
      ket = "Petugas terpilih modul " + m.nama + ": " + daftar.join(", ");
    } else {
      const urutan = ["UJI_KA", "BERTAHAP", "SEMUA", "TETAP"];
      const dari = urutan.indexOf(m.tahap), ke = urutan.indexOf(tahap);
      if (ke < 0) return { ok: false, msg: "Tahap tidak dikenal." };
      // Maju satu tahap sesuai urutan, atau kembali ke Uji KA kapan saja.
      if (!(ke === dari + 1 || (tahap === "UJI_KA" && dari > 0))) return { ok: false, msg: "Perpindahan tahap harus berurutan: Uji KA, Bertahap, Semua petugas, lalu Tetap. Kembali ke Uji KA boleh kapan saja." };
      if (tahap === "BERTAHAP") {
        const daftar = Array.isArray(d.petugasTerpilih) ? [...new Set(d.petugasTerpilih.map((x: any) => String(x || "").trim()).filter(Boolean))].slice(0, 50) : [];
        if (!daftar.length) return { ok: false, msg: "Pilih minimal satu petugas untuk tahap Bertahap." };
        ubah.petugas_terpilih = daftar;
      }
      if (tahap === "SEMUA") ubah.mulai_pantau_at = now;
      if (tahap === "UJI_KA") { ubah.mulai_pantau_at = null; ubah.petugas_terpilih = []; }
      if (tahap === "TETAP") {
        const { data: akhir, error: e1 } = await db.from("modul_uji_error").select("terjadi_at").eq("kode", kode).order("terjadi_at", { ascending: false }).limit(1);
        if (e1) throw e1;
        const lancar = hariLancar(m.mulai_pantau_at, akhir && akhir[0] ? akhir[0].terjadi_at : null);
        if (lancar < HARI_PEMANTAUAN) return { ok: false, msg: "Modul baru " + lancar + " hari lancar. Syarat masuk aplikasi utama: " + HARI_PEMANTAUAN + " hari berturut-turut tanpa error." };
        ubah.tetap_at = now;
      }
      ubah.tahap = tahap;
      ket = "Modul " + m.nama + " dipindah dari " + (NAMA_TAHAP[m.tahap] || m.tahap) + " ke " + (NAMA_TAHAP[tahap] || tahap);
    }
    const { error: ue } = await db.from("modul_uji").update(ubah).eq("kode", kode);
    if (ue) throw ue;
    await audit(db, s, "MODUL_UJI_DIUBAH", null, ket, { field_changed: "modul_uji:" + kode, old_value: m.tahap, new_value: ubah.tahap || m.tahap });
    return { ok: true, msg: ket };
  }
  return NOT_HANDLED;
}
