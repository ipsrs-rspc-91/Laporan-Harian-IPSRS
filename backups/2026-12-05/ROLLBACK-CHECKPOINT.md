# Checkpoint Rollback — 2026-12-05

**ID baseline:** `BASE-2026-12-05-LHI-FORM-BLOK-CHECKPOINT` (status `RECOVERY_CHECKPOINT`)
**Commit checkpoint:** commit yang menambahkan file ini (`backup: checkpoint rollback 2026-12-05 ...`).
**Tujuan:** titik pemulihan sebelum implementasi revisi README Form Blok Aplikasi (blokir individu hari ke-8, global hari ke-11).

## 1. Titik commit

| Kondisi | Commit |
|---|---|
| Sebelum revisi README Form Blok (README lama 12 jam/hari ke-10) | `3a485edfae3169b3637737e435e2b4a34cf58b6d` |
| README Form Blok revisi 05-12-2026 (audit + deploy sukses, run 47524329127) | `b24e4d58e092e93c28e58d6af78db56b1832d723` |

Salinan README lama: `README-FORM-BLOK-APLIKASI-before-day8-individual-day11-global.md` (folder ini).

## 2. Backup database (Supabase, schema `public`, dibuat 05-12-2026 ±20.25 WIB)

| Tabel backup | Isi | Baris |
|---|---|---|
| `lhi_staff_backup_20261205` | `staff` lengkap | 40 |
| `lhi_access_settings_backup_20261205` | `access_settings` (termasuk `LHI_GLOBAL_BLOCK`, hash Reset) | 5 |
| `lhi_incidents_backup_20261205` | `lhi_discipline_incidents` | 4 |
| `lhi_obligations_backup_20261205` | `lhi_discipline_obligations` | 448 |
| `lhi_notifications_backup_20261205` | `lhi_discipline_notifications` | 1.537 |
| `lhi_cron_job_backup_20261205` | jadwal `cron.job` | 1 |
| `lhi_functions_backup_20261205` | definisi seluruh fungsi LHI yang berjalan | 12 |
| `lhi_triggers_backup_20261205` | definisi trigger `reports` dan `staff` | 10 |

Semua tabel backup: RLS aktif, akses `anon`/`authenticated` dicabut.

## 3. Perubahan produksi 05-12-2026 dan cara membatalkannya

| No | Perubahan | Rollback |
|---|---|---|
| 1 | Hotfix bug kunci ulang: fungsi `lhi_guard_discipline_reset_at()` + trigger `trg_lhi_guard_discipline_reset_at` pada `staff` (audit `HOTFIX_LHI_RELOCK_GUARD`) | `drop trigger trg_lhi_guard_discipline_reset_at on public.staff; drop function public.lhi_guard_discipline_reset_at();` |
| 2 | Blokir login Pantiarso (`KASIE-ME`) dibuka: status `DIBLOKIR_LHI_7_HARI` → `Aktif`, `lhi_manual_unblock_until` = 2026-12-05 23:59 WIB (audit `ADMIN_UNBLOCK_LHI_7_HARI`) | Kedaluwarsa otomatis 23:59 WIB. Jika perlu dikembalikan: `update public.staff s set status=b.status, lhi_manual_unblock_until=b.lhi_manual_unblock_until from public.lhi_staff_backup_20261205 b where s.staff_id=b.staff_id and s.staff_id='KASIE-ME';` (catatan: backup dibuat setelah pembukaan; status sebelum pembukaan = `DIBLOKIR_LHI_7_HARI`, `lhi_manual_unblock_until` = 2026-11-11 04:34:13+00) |
| 3 | LHI atas nama Pantiarso diinput KA IPSRS: `RPT1796452097138-KA0512` (audit `LHI_ON_BEHALF`) | Soft delete: `update public.reports set deleted_at=now(), deleted_by_staff_id='KAIPSRS', deleted_by_name='Herry Hidayat', delete_reason='Rollback checkpoint 2026-12-05' where report_id='RPT1796452097138-KA0512';` |
| 4 | Insiden #4 selesai `COMPLETED` 13:35 WIB, `LHI_GLOBAL_BLOCK` = `NONAKTIF` (hasil penjadwal) | Tidak perlu di-rollback; kondisi sah menurut aturan. |
| 5 | README Form Blok direvisi (commit `b24e4d5`) | `git revert b24e4d58e092e93c28e58d6af78db56b1832d723` lalu ikuti SOP deploy |

## 4. Memulihkan fungsi database ke kondisi checkpoint

Jalankan di SQL editor Supabase (atau melalui migration), lalu panggil `select public.run_lhi_discipline_scheduler();` untuk verifikasi:

```sql
do $$ declare r record; begin
  for r in select definition from public.lhi_functions_backup_20261205 loop
    execute r.definition;
  end loop;
end $$;
```

Trigger: bandingkan `select * from public.lhi_triggers_backup_20261205;` dengan `pg_trigger`, buat ulang yang hilang dari kolom `definition`, hapus yang tidak ada di backup.

## 5. Memulihkan data status blokir (hanya dengan perintah eksplisit KA IPSRS)

```sql
-- contoh: kembalikan status blokir global dan insiden
update public.access_settings a set value=b.value, updated_at=b.updated_at,
  updated_by_staff_id=b.updated_by_staff_id, updated_by_name=b.updated_by_name
from public.lhi_access_settings_backup_20261205 b where a.key=b.key and a.key='LHI_GLOBAL_BLOCK';
```

Data laporan (`reports`) tidak ikut dipulihkan dari checkpoint ini; laporan yang masuk setelah checkpoint harus tetap dipertahankan.

## 6. Yang belum tercakup
- Source edge function yang ter-deploy tetapi belum ada di repo (`lhi-block-status` v3, `lhi-recovery-action` v1, `lhi-recovery-exchange` v1, `lhi-reset-verify` v2) — akan dimasukkan ke repo pada langkah sinkronisasi GitHub.
- Backup penuh database (pg_dump) dan uji restore (lihat PROJECT_CONTROL §027).
