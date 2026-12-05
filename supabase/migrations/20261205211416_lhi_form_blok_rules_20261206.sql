-- Diterapkan ke produksi 06-12-2026 04:14 WIB melalui koneksi Supabase (versi riwayat 20261205211416).
-- LHI Form Blok Aplikasi — implementasi README revisi 05-12-2026
-- Hari ke-N = tanggal WIB hari ini - tanggal acuan (input LHI sah terakhir / aktif / aktif kembali)
-- Peringatan hari ke-4,5,6,7,9,10 ke seluruh petugas aktif; hari ke-8 blokir hak akses individual;
-- buka oleh KA IPSRS dengan batas 24 jam; hari ke-11 Mode Blok global.
-- Backup sebelum perubahan: tabel lhi_*_backup_20261205 (lihat backups/2026-12-05/ROLLBACK-CHECKPOINT.md).

-- 1. Struktur ---------------------------------------------------------------
alter table public.staff
  add column if not exists lhi_access_blocked_at timestamptz,
  add column if not exists lhi_access_block_reason text;

alter table public.lhi_discipline_obligations
  add column if not exists snapshot_at timestamptz,
  add column if not exists last_input_at timestamptz,
  add column if not exists days_without_input integer;

create table if not exists public.lhi_obligation_events (
  event_id bigserial primary key,
  occurred_at timestamptz not null default clock_timestamp(),
  incident_id bigint not null,
  obligation_id bigint,
  staff_id text,
  event_type text not null,
  status_before text,
  status_after text,
  reason text,
  actor text not null default 'SYSTEM',
  report_id text
);
alter table public.lhi_obligation_events enable row level security;
revoke all on public.lhi_obligation_events from anon, authenticated;

create table if not exists public.lhi_block_history (
  history_id bigserial primary key,
  staff_id text not null,
  nama text,
  bidang text,
  block_type text not null check (block_type in ('INDIVIDUAL','BLOKIR_ULANG','PEMICU_BLOKIR_GLOBAL')),
  blocked_at timestamptz not null,
  day_number integer,
  last_input_at timestamptz,
  incident_id bigint,
  unblocked_at timestamptz,
  unblock_method text,
  unblocked_by_staff_id text,
  unblocked_by_name text,
  unblock_until timestamptz,
  input_within_24h boolean,
  input_report_id text,
  validity text not null default 'SAH',
  source text not null default 'SYSTEM',
  note text,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists lhi_block_history_staff_idx on public.lhi_block_history(staff_id, blocked_at desc);
alter table public.lhi_block_history enable row level security;
revoke all on public.lhi_block_history from anon, authenticated;

create or replace function public.lhi_append_only_guard()
returns trigger language plpgsql set search_path to 'public','pg_temp' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Riwayat % bersifat permanen dan tidak boleh dihapus.', tg_table_name;
  end if;
  if tg_table_name = 'lhi_obligation_events' then
    raise exception 'Riwayat audit kewajiban LHI bersifat append-only.';
  end if;
  -- lhi_block_history: hanya kolom pembukaan/hasil yang boleh dilengkapi.
  if new.staff_id is distinct from old.staff_id or new.block_type is distinct from old.block_type
     or new.blocked_at is distinct from old.blocked_at or new.day_number is distinct from old.day_number
     or new.last_input_at is distinct from old.last_input_at or new.nama is distinct from old.nama then
    raise exception 'Data inti riwayat blokir tidak boleh diubah.';
  end if;
  return new;
end; $$;
drop trigger if exists trg_lhi_obligation_events_append_only on public.lhi_obligation_events;
create trigger trg_lhi_obligation_events_append_only before update or delete on public.lhi_obligation_events
  for each row execute function public.lhi_append_only_guard();
drop trigger if exists trg_lhi_block_history_guard on public.lhi_block_history;
create trigger trg_lhi_block_history_guard before update or delete on public.lhi_block_history
  for each row execute function public.lhi_append_only_guard();

-- Status lama (blokir lewat kolom status kepegawaian) dipindahkan ke status hak akses.
update public.staff
set lhi_access_blocked_at = coalesce(lhi_access_blocked_at, now()),
    lhi_access_block_reason = coalesce(lhi_access_block_reason, 'Migrasi status lama '||status),
    status = 'Aktif'
where status in ('Nonaktif_LHI_HARI_8','DIBLOKIR_LHI_7_HARI');

-- 2. Fungsi hitung ------------------------------------------------------------
create or replace function public.lhi_last_valid_input_at(p_staff_id text)
returns timestamptz language sql stable security definer set search_path to 'public','pg_temp' as $$
  select max(r.created_at) from public.reports r where r.staff_id = p_staff_id and r.deleted_at is null;
$$;

create or replace function public.lhi_day_number(p_staff_id text, p_today date default null)
returns integer language sql stable security definer set search_path to 'public','pg_temp' as $$
  select greatest(0,
    coalesce(p_today,(now() at time zone 'Asia/Jakarta')::date)
    - greatest(
        coalesce((public.lhi_last_valid_input_at(s.staff_id) at time zone 'Asia/Jakarta')::date, date '1900-01-01'),
        coalesce((coalesce(s.lhi_discipline_reset_at, s.created_at) at time zone 'Asia/Jakarta')::date,
                 coalesce(p_today,(now() at time zone 'Asia/Jakarta')::date))))
  from public.staff s where s.staff_id = p_staff_id;
$$;

create or replace function public.lhi_discipline_status_all()
returns table(staff_id text, hari_ke integer, akses_diblokir boolean, blokir_sejak timestamptz,
              buka_sampai timestamptz, input_terakhir timestamptz)
language sql stable security definer set search_path to 'public','pg_temp' as $$
  select s.staff_id, public.lhi_day_number(s.staff_id), s.lhi_access_blocked_at is not null,
         s.lhi_access_blocked_at,
         case when s.lhi_manual_unblock_until > now() then s.lhi_manual_unblock_until end,
         public.lhi_last_valid_input_at(s.staff_id)
  from public.staff s where s.status = 'Aktif';
$$;

revoke all on function public.lhi_last_valid_input_at(text) from anon, authenticated;
revoke all on function public.lhi_day_number(text,date) from anon, authenticated;
revoke all on function public.lhi_discipline_status_all() from anon, authenticated;

-- 3. Aktivasi kembali NONAKTIF -> AKTIF ---------------------------------------
create or replace function public.lhi_on_staff_reactivated()
returns trigger language plpgsql security definer set search_path to 'public','pg_temp' as $$
begin
  if old.status = 'Nonaktif' and new.status = 'Aktif' then
    new.lhi_discipline_reset_at := now();
    insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
    values('SYSTEM',new.staff_id,'LHI_COUNTER_RESET_ON_REACTIVATION',null,
      'Status kepegawaian NONAKTIF menjadi AKTIF; hitungan hari LHI dimulai dari tanggal aktivasi kembali.',
      'lhi_discipline_reset_at',coalesce(old.lhi_discipline_reset_at::text,''),now()::text);
    if old.lhi_access_blocked_at is not null then
      new.lhi_access_blocked_at := null;
      new.lhi_access_block_reason := null;
      new.lhi_manual_unblock_until := null;
      update public.lhi_block_history set unblocked_at=now(), unblock_method='AKTIVASI_KEMBALI'
      where staff_id=new.staff_id and unblocked_at is null and block_type in ('INDIVIDUAL','BLOKIR_ULANG');
      insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
      values('SYSTEM',new.staff_id,'AUTO_UNBLOCK_LHI_ACCESS_ON_REACTIVATION',null,
        'Blokir hak akses individual LHI dibuka otomatis karena petugas diaktifkan kembali dari NONAKTIF. Mode Blok global (jika aktif) tetap berlaku.',
        'lhi_access_blocked_at','DIBLOKIR','NORMAL');
    end if;
  end if;
  return new;
end; $$;
drop trigger if exists trg_lhi_on_staff_reactivated on public.staff;
create trigger trg_lhi_on_staff_reactivated before update of status on public.staff
  for each row execute function public.lhi_on_staff_reactivated();

drop trigger if exists trg_reactivate_lhi_staff_after_report on public.reports;
drop trigger if exists trg_protect_lhi_manual_unblock_status on public.staff;

-- 4. Buka blokir individual oleh KA IPSRS (batas 24 jam) -----------------------
create or replace function public.lhi_admin_unblock(p_ka_staff_id text, p_target_staff_id text)
returns jsonb language plpgsql security definer set search_path to 'public','pg_temp' as $$
declare
  v_ka public.staff%rowtype;
  v_t public.staff%rowtype;
  v_until timestamptz := now() + interval '24 hours';
begin
  select * into v_ka from public.staff where staff_id=p_ka_staff_id and role='KA_IPSRS' and status='Aktif';
  if not found then return jsonb_build_object('ok',false,'msg','Hanya KA IPSRS berstatus AKTIF yang dapat membuka blokir.'); end if;
  if p_ka_staff_id = p_target_staff_id then
    return jsonb_build_object('ok',false,'msg','KA IPSRS tidak dapat membuka blokir akunnya sendiri.');
  end if;
  select * into v_t from public.staff where staff_id=p_target_staff_id for update;
  if not found then return jsonb_build_object('ok',false,'msg','Petugas tidak ditemukan.'); end if;
  if v_t.lhi_access_blocked_at is null then
    return jsonb_build_object('ok',false,'msg','Hak akses '||v_t.nama||' tidak sedang diblokir.');
  end if;
  update public.staff set lhi_access_blocked_at=null, lhi_access_block_reason=null, lhi_manual_unblock_until=v_until
  where staff_id=p_target_staff_id;
  update public.lhi_block_history
  set unblocked_at=now(), unblock_method='KA_IPSRS', unblocked_by_staff_id=v_ka.staff_id,
      unblocked_by_name=v_ka.nama, unblock_until=v_until
  where history_id = (select history_id from public.lhi_block_history
                      where staff_id=p_target_staff_id and unblocked_at is null
                        and block_type in ('INDIVIDUAL','BLOKIR_ULANG')
                      order by blocked_at desc limit 1);
  insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
  values(v_ka.staff_id,p_target_staff_id,'ADMIN_UNBLOCK_LHI_ACCESS_24H',null,
    'KA IPSRS membuka blokir hak akses '||v_t.nama||'. Petugas wajib menginput minimal 1 LHI sah sebelum '||
    to_char(v_until at time zone 'Asia/Jakarta','DD-MM-YYYY HH24:MI')||' WIB; jika tidak, otomatis diblokir kembali.',
    'lhi_access_blocked_at','DIBLOKIR','NORMAL s.d. '||to_char(v_until at time zone 'Asia/Jakarta','DD-MM-YYYY HH24:MI')||' WIB');
  return jsonb_build_object('ok',true,'staff_id',p_target_staff_id,'nama',v_t.nama,'unblock_until',v_until);
end; $$;
revoke all on function public.lhi_admin_unblock(text,text) from anon, authenticated;

-- 5. Penjadwal ----------------------------------------------------------------
create or replace function public.run_lhi_discipline_scheduler()
returns jsonb language plpgsql security definer set search_path to 'public','pg_temp' as $$
declare
  c_monitored constant text[] := array['Aktif','DIBLOKIR_LHI_7_HARI','Nonaktif_LHI_HARI_8'];
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_grace public.lhi_discipline_incidents%rowtype;
  v_lock text;
  v_pending integer;
  v_incident bigint;
  r record;
  v_type text;
  v_names text;
  v_n4 text[] := '{}'; v_n5 text[] := '{}'; v_n6 text[] := '{}'; v_n7 text[] := '{}';
  v_n8 text[] := '{}'; v_n9 text[] := '{}'; v_n10 text[] := '{}';
  v_trig text[] := '{}'; v_trig_ids text[] := '{}';
  v_stage integer;
  v_subject text; v_msg text; v_arr text[];
begin
  -- 5a. Kelonggaran 5 hari yang sedang berjalan.
  select * into v_grace from public.lhi_discipline_incidents where status='GRACE' order by incident_id desc limit 1;
  if found then
    with ex as (
      update public.lhi_discipline_obligations o set excluded_at = now()
      from public.staff s
      where o.incident_id=v_grace.incident_id and s.staff_id=o.staff_id
        and not (s.status = any(c_monitored)) and o.excluded_at is null
      returning o.obligation_id,o.staff_id,o.completed_at)
    insert into public.lhi_obligation_events(incident_id,obligation_id,staff_id,event_type,status_before,status_after,reason)
    select v_grace.incident_id,obligation_id,staff_id,'EXCLUDED_NONAKTIF',
      case when completed_at is null then 'BELUM TERPENUHI' else 'TERPENUHI' end,
      'DIKECUALIKAN — STATUS NONAKTIF','Status kepegawaian berubah menjadi NONAKTIF sebelum tenggat.' from ex;

    with rv as (
      update public.lhi_discipline_obligations o set completed_at = null
      where o.incident_id=v_grace.incident_id and o.excluded_at is null and o.completed_at is not null
        and not exists (select 1 from public.reports x where x.staff_id=o.staff_id and x.deleted_at is null
          and x.created_at >= v_grace.started_at and x.created_at < v_grace.deadline_at)
      returning o.obligation_id,o.staff_id)
    insert into public.lhi_obligation_events(incident_id,obligation_id,staff_id,event_type,status_before,status_after,reason)
    select v_grace.incident_id,obligation_id,staff_id,'REVERTED_BY_CANCELLATION','TERPENUHI','BELUM TERPENUHI',
      'LHI sah selama kelonggaran dibatalkan dan tidak ada LHI sah pengganti.' from rv;

    with cp as (
      update public.lhi_discipline_obligations o set completed_at = now()
      where o.incident_id=v_grace.incident_id and o.excluded_at is null and o.completed_at is null
        and exists (select 1 from public.reports x where x.staff_id=o.staff_id and x.deleted_at is null
          and x.created_at >= v_grace.started_at and x.created_at < v_grace.deadline_at)
      returning o.obligation_id,o.staff_id)
    insert into public.lhi_obligation_events(incident_id,obligation_id,staff_id,event_type,status_before,status_after,reason,report_id)
    select v_grace.incident_id,cp.obligation_id,cp.staff_id,'COMPLETED_BY_INPUT','BELUM TERPENUHI','TERPENUHI',
      'Input LHI sah selama kelonggaran.',
      (select x.report_id::text from public.reports x where x.staff_id=cp.staff_id and x.deleted_at is null
         and x.created_at >= v_grace.started_at and x.created_at < v_grace.deadline_at order by x.created_at limit 1)
    from cp;

    if now() >= v_grace.deadline_at then
      select count(*) into v_pending
      from public.lhi_discipline_obligations o join public.staff s on s.staff_id=o.staff_id
      where o.incident_id=v_grace.incident_id and o.completed_at is null and o.excluded_at is null
        and s.status = any(c_monitored);
      insert into public.lhi_obligation_events(incident_id,event_type,status_after,reason)
      values(v_grace.incident_id,'FINAL_EVALUATION',case when v_pending=0 then 'BERHASIL' else 'GAGAL' end,
        'Evaluasi akhir tenggat 5 hari (120 jam). Kewajiban belum terpenuhi: '||v_pending);
      if v_pending = 0 then
        update public.lhi_discipline_incidents set status='COMPLETED', completed_at=now()
        where incident_id=v_grace.incident_id and status='GRACE';
        insert into public.access_settings(key,value,updated_at,updated_by_staff_id,updated_by_name)
        values('LHI_GLOBAL_BLOCK','NONAKTIF',now(),'SYSTEM','SYSTEM')
        on conflict(key) do update set value='NONAKTIF',updated_at=excluded.updated_at,updated_by_staff_id='SYSTEM',updated_by_name='SYSTEM';
        insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
        values('SYSTEM','SYSTEM','LHI_GLOBAL_BLOCK_COMPLETED',null,
          'Kelonggaran 5 hari (120 jam) berakhir dan seluruh kewajiban snapshot yang masih berlaku telah dipenuhi. Aplikasi kembali NORMAL.',
          'LHI_GLOBAL_BLOCK','NONAKTIF','NONAKTIF');
        insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
        select 'INCIDENT:'||v_grace.incident_id||':GRACE_COMPLETED',s.staff_id,'Pemulihan LHI berhasil',
          'Masa kelonggaran 5 hari (120 jam) berakhir dan seluruh kewajiban LHI telah dipenuhi. Aplikasi kembali normal.'
        from public.staff s where s.status = any(c_monitored)
        on conflict(event_key,recipient_staff_id) do nothing;
      else
        update public.lhi_discipline_incidents set status='EXPIRED', reactivated_at=now()
        where incident_id=v_grace.incident_id and status='GRACE';
        insert into public.access_settings(key,value,updated_at,updated_by_staff_id,updated_by_name)
        values('LHI_GLOBAL_BLOCK','AKTIF',now(),'SYSTEM','SYSTEM')
        on conflict(key) do update set value='AKTIF',updated_at=excluded.updated_at,updated_by_staff_id='SYSTEM',updated_by_name='SYSTEM';
        select string_agg(distinct s.nama, ', ') into v_names
        from public.lhi_discipline_obligations o join public.staff s on s.staff_id=o.staff_id
        where o.incident_id=v_grace.incident_id and o.completed_at is null and o.excluded_at is null and s.status = any(c_monitored);
        insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
        values('SYSTEM','SYSTEM','REACTIVATE_LHI_GLOBAL_BLOCK_TIMEOUT',null,
          'Masa kelonggaran 5 hari (120 jam) berakhir dan masih ada kewajiban LHI yang belum dipenuhi oleh: '||coalesce(v_names,'-'),
          'LHI_GLOBAL_BLOCK','NONAKTIF','AKTIF');
        insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
        select 'INCIDENT:'||v_grace.incident_id||':GRACE_EXPIRED:'||to_char(now(),'YYYYMMDDHH24MI'),s.staff_id,'Mode Blok Aplikasi aktif kembali',
          'Masa kelonggaran 5 hari (120 jam) berakhir. Petugas berikut belum menginput LHI sah selama kelonggaran: '||coalesce(v_names,'-')||'. Mode Blok Aplikasi kembali AKTIF untuk seluruh pengguna.'
        from public.staff s where s.status = any(c_monitored)
        on conflict(event_key,recipient_staff_id) do nothing;
      end if;
    end if;
  end if;

  -- 5b. Tandai hasil batas 24 jam pada riwayat blokir.
  update public.lhi_block_history h
  set input_within_24h = true,
      input_report_id = (select x.report_id::text from public.reports x where x.staff_id=h.staff_id and x.deleted_at is null
                           and x.created_at >= h.unblocked_at and x.created_at < h.unblock_until order by x.created_at limit 1)
  where h.unblock_method='KA_IPSRS' and h.input_within_24h is null
    and exists (select 1 from public.reports x where x.staff_id=h.staff_id and x.deleted_at is null
                  and x.created_at >= h.unblocked_at and x.created_at < h.unblock_until);
  update public.lhi_block_history h set input_within_24h = false
  where h.unblock_method='KA_IPSRS' and h.input_within_24h is null and h.unblock_until <= now();

  -- 5c. Evaluasi setiap petugas berstatus kepegawaian AKTIF (termasuk KA IPSRS).
  for r in
    select s.staff_id, s.nama, s.bidang, s.lhi_access_blocked_at, s.lhi_manual_unblock_until,
           public.lhi_day_number(s.staff_id, v_today) as d,
           public.lhi_last_valid_input_at(s.staff_id) as last_input
    from public.staff s where s.status = any(c_monitored) order by s.nama
  loop
    if r.d = 4 then v_n4 := v_n4 || r.nama; end if;
    if r.d = 5 then v_n5 := v_n5 || r.nama; end if;
    if r.d = 6 then v_n6 := v_n6 || r.nama; end if;
    if r.d = 7 then v_n7 := v_n7 || r.nama; end if;
    if r.d = 9 then v_n9 := v_n9 || r.nama; end if;
    if r.d = 10 then v_n10 := v_n10 || r.nama; end if;

    if r.d >= 8 and r.lhi_access_blocked_at is null
       and not coalesce(r.lhi_manual_unblock_until > now(), false)
       and not exists (select 1 from public.lhi_discipline_obligations o
                       join public.lhi_discipline_incidents i on i.incident_id=o.incident_id
                       where o.staff_id=r.staff_id and i.status='GRACE' and o.excluded_at is null) then
      v_type := case when r.lhi_manual_unblock_until is not null
                       and r.lhi_manual_unblock_until > coalesce(r.last_input, '-infinity'::timestamptz)
                     then 'BLOKIR_ULANG' else 'INDIVIDUAL' end;
      update public.staff
      set lhi_access_blocked_at = now(), lhi_manual_unblock_until = null,
          lhi_access_block_reason = case when v_type='BLOKIR_ULANG'
            then 'Diblokir kembali: tidak menginput LHI sah dalam batas 24 jam setelah dibuka KA IPSRS (hari ke-'||r.d||').'
            else 'Tidak menginput LHI sah selama 7 hari kalender berturut-turut (hari ke-'||r.d||').' end
      where staff_id = r.staff_id and lhi_access_blocked_at is null;
      insert into public.lhi_block_history(staff_id,nama,bidang,block_type,blocked_at,day_number,last_input_at)
      values(r.staff_id,r.nama,r.bidang,v_type,now(),r.d,r.last_input);
      insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
      values('SYSTEM',r.staff_id,case when v_type='BLOKIR_ULANG' then 'REBLOCK_LHI_ACCESS_24H_EXPIRED' else 'BLOCK_LHI_ACCESS_DAY_8' end,null,
        case when v_type='BLOKIR_ULANG'
          then 'Hak akses diblokir kembali karena batas 24 jam setelah dibuka KA IPSRS berakhir tanpa LHI sah (hari ke-'||r.d||'). Status kepegawaian tetap AKTIF.'
          else 'Hak akses aplikasi diblokir pada hari ke-'||r.d||' karena tidak menginput LHI sah selama 7 hari kalender berturut-turut. Status kepegawaian tetap AKTIF.' end,
        'lhi_access_blocked_at','NORMAL','DIBLOKIR');
      v_n8 := v_n8 || (r.nama||' (hari ke-'||r.d||')');
    end if;

    if r.d >= 11 then
      v_trig := v_trig || (r.nama||' (hari ke-'||r.d||')');
      v_trig_ids := v_trig_ids || r.staff_id;
    end if;
  end loop;

  -- 5d. Notifikasi tahap: satu notifikasi per tahap per hari dengan seluruh nama.
  foreach v_stage in array array[4,5,6,7,9,10] loop
    v_arr := case v_stage when 4 then v_n4 when 5 then v_n5 when 6 then v_n6 when 7 then v_n7 when 9 then v_n9 else v_n10 end;
    if coalesce(array_length(v_arr,1),0) > 0 then
      v_names := array_to_string(v_arr, ', ');
      v_subject := case v_stage
        when 4 then 'Peringatan 1 LHI (hari ke-4)' when 5 then 'Peringatan 2 LHI (hari ke-5)'
        when 6 then 'Peringatan 3 LHI (hari ke-6)' when 7 then 'Peringatan terakhir LHI (hari ke-7)'
        when 9 then 'Pengingat: hak akses masih diblokir (hari ke-9)' else 'PERINGATAN KERAS LHI (hari ke-10)' end;
      v_msg := case v_stage
        when 4 then 'Peringatan 1: petugas berikut belum menginput LHI selama 4 hari (hari ke-4): '||v_names||'. Mohon saling mengingatkan agar LHI segera diinput.'
        when 5 then 'Peringatan 2: petugas berikut belum menginput LHI selama 5 hari (hari ke-5): '||v_names||'. Mohon saling mengingatkan agar LHI segera diinput.'
        when 6 then 'Peringatan 3: petugas berikut belum menginput LHI selama 6 hari (hari ke-6): '||v_names||'. Mohon saling mengingatkan agar LHI segera diinput.'
        when 7 then 'Peringatan terakhir (hari ke-7): '||v_names||'. Jika hari ini belum menginput LHI, pukul 00.01 WIB nanti malam hak akses aplikasi petugas tersebut DIBLOKIR.'
        when 9 then 'Pengingat (hari ke-9): hak akses '||v_names||' masih diblokir dan belum ada LHI sah. Mohon segera menghubungi KA IPSRS.'
        else 'PERINGATAN KERAS (hari ke-10): LHI '||v_names||' belum diisi. Jika hari ini belum diisi, pukul 00.01 WIB nanti malam APLIKASI DIBLOKIR GLOBAL untuk seluruh pengguna.' end;
      insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
      select 'LHI_STAGE_'||v_stage||':'||v_today||':'||md5(v_names), s.staff_id, v_subject, v_msg
      from public.staff s where s.status = any(c_monitored)
      on conflict(event_key,recipient_staff_id) do nothing;
    end if;
  end loop;

  if coalesce(array_length(v_n8,1),0) > 0 then
    v_names := array_to_string(v_n8, ', ');
    insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
    select 'LHI_STAGE_8:'||v_today||':'||md5(v_names), s.staff_id, 'Hak akses aplikasi diblokir (hari ke-8)',
      'Hak akses aplikasi petugas berikut telah DIBLOKIR karena tidak menginput LHI sah: '||v_names||'. Status kepegawaian tetap AKTIF. Hanya KA IPSRS yang dapat membuka blokir. Jika mencapai hari ke-11, aplikasi diblokir global untuk seluruh pengguna.'
    from public.staff s where s.status = any(c_monitored) and s.lhi_access_blocked_at is null
    on conflict(event_key,recipient_staff_id) do nothing;
  end if;

  -- 5e. Hari ke-11: Mode Blok global.
  select value into v_lock from public.access_settings where key='LHI_GLOBAL_BLOCK';
  if coalesce(array_length(v_trig,1),0) > 0
     and coalesce(v_lock,'NONAKTIF') <> 'AKTIF'
     and not exists (select 1 from public.lhi_discipline_incidents where status in ('GRACE','LOCKED')) then
    v_names := array_to_string(v_trig, ', ');
    insert into public.access_settings(key,value,updated_at,updated_by_staff_id,updated_by_name)
    values('LHI_GLOBAL_BLOCK','AKTIF',now(),'SYSTEM','SYSTEM')
    on conflict(key) do update set value='AKTIF',updated_at=excluded.updated_at,updated_by_staff_id='SYSTEM',updated_by_name='SYSTEM';
    insert into public.lhi_discipline_incidents(started_at,deadline_at,status,started_by_staff_id,started_by_name)
    values(now(),now()+interval '120 hours','LOCKED','SYSTEM','SYSTEM') returning incident_id into v_incident;
    insert into public.lhi_block_history(staff_id,nama,bidang,block_type,blocked_at,day_number,last_input_at,incident_id)
    select s.staff_id,s.nama,s.bidang,'PEMICU_BLOKIR_GLOBAL',now(),public.lhi_day_number(s.staff_id,v_today),
           public.lhi_last_valid_input_at(s.staff_id),v_incident
    from public.staff s where s.staff_id = any(v_trig_ids);
    insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
    values('SYSTEM',v_trig_ids[1],'ACTIVATE_LHI_GLOBAL_BLOCK_DAY_11',null,
      'Mode Blok Aplikasi global diaktifkan karena petugas berikut mencapai hari ke-11 tanpa LHI sah: '||v_names||'.',
      'LHI_GLOBAL_BLOCK',coalesce(v_lock,'NONAKTIF'),'AKTIF');
    insert into public.lhi_discipline_notifications(event_key,recipient_staff_id,subject,message)
    select 'INCIDENT:'||v_incident||':GLOBAL_LOCK',s.staff_id,'Mode Blok Aplikasi aktif',
      'Mode Blok Aplikasi aktif untuk seluruh pengguna karena petugas berikut tidak menginput LHI sah hingga hari ke-11: '||v_names||'. Hanya KA IPSRS yang dapat membuka melalui Reset.'
    from public.staff s where s.status = any(c_monitored)
    on conflict(event_key,recipient_staff_id) do nothing;
  end if;

  return jsonb_build_object('ok',true,'date_wib',v_today,'processed',true,
    'hari4',coalesce(array_length(v_n4,1),0),'hari5',coalesce(array_length(v_n5,1),0),
    'hari6',coalesce(array_length(v_n6,1),0),'hari7',coalesce(array_length(v_n7,1),0),
    'diblokir_baru',coalesce(array_length(v_n8,1),0),'hari9',coalesce(array_length(v_n9,1),0),
    'hari10',coalesce(array_length(v_n10,1),0),'pemicu_hari11',coalesce(array_length(v_trig,1),0));
end; $$;

-- 6. Pemulihan global oleh KA IPSRS --------------------------------------------
create or replace function public.open_lhi_global_grace(p_staff_id text, p_staff_name text)
returns jsonb language plpgsql security definer set search_path to 'public','pg_temp' as $$
declare
  v_lock text;
  v_incident public.lhi_discipline_incidents%rowtype;
  v_total integer := 0;
  v_unblocked integer := 0;
  v_now timestamptz := clock_timestamp();
  v_today date := (clock_timestamp() at time zone 'Asia/Jakarta')::date;
begin
  if p_staff_id is null or btrim(p_staff_id)='' or p_staff_name is null or btrim(p_staff_name)='' then
    raise exception 'Identitas KA IPSRS tidak lengkap. Blokir tetap aktif.';
  end if;
  if not exists (select 1 from public.staff where staff_id=p_staff_id and role='KA_IPSRS' and status='Aktif') then
    raise exception 'Hanya KA IPSRS berstatus AKTIF yang dapat membuka blokir. Blokir tetap aktif.';
  end if;

  select value into v_lock from public.access_settings where key='LHI_GLOBAL_BLOCK' for update;
  if v_lock is distinct from 'AKTIF' then
    select * into v_incident from public.lhi_discipline_incidents where status='GRACE' order by incident_id desc limit 1 for update;
    if found and v_lock='NONAKTIF' then
      select count(distinct staff_id) into v_total from public.lhi_discipline_obligations where incident_id=v_incident.incident_id;
      return jsonb_build_object('ok',true,'already_open',true,'incident_id',v_incident.incident_id,
        'status',v_incident.status,'started_at',v_incident.started_at,'deadline_at',v_incident.deadline_at,'total',v_total);
    end if;
    raise exception 'Mode Blok Aplikasi tidak dalam kondisi terkunci. Periksa status aplikasi sebelum mencoba kembali.';
  end if;

  select * into v_incident from public.lhi_discipline_incidents
  where status in ('LOCKED','EXPIRED') order by incident_id desc limit 1 for update;
  if not found then
    raise exception 'Data insiden blokir global tidak ditemukan. Blokir tetap aktif dan tidak ada akun yang diubah.';
  end if;

  -- Snapshot: hanya petugas lalai (hari ke-8 atau lebih), status kepegawaian AKTIF.
  with ins as (
    insert into public.lhi_discipline_obligations(incident_id,staff_id,required_date,snapshot_at,last_input_at,days_without_input)
    select v_incident.incident_id, s.staff_id, v_today, v_now,
           public.lhi_last_valid_input_at(s.staff_id), public.lhi_day_number(s.staff_id, v_today)
    from public.staff s
    where s.status in ('Aktif','Nonaktif_LHI_HARI_8','DIBLOKIR_LHI_7_HARI')
      and public.lhi_day_number(s.staff_id, v_today) >= 8
      and not exists (select 1 from public.lhi_discipline_obligations o
                      where o.incident_id=v_incident.incident_id and o.staff_id=s.staff_id
                        and o.completed_at is null and o.excluded_at is null)
    on conflict(incident_id,staff_id,required_date) do nothing
    returning obligation_id, staff_id, days_without_input)
  insert into public.lhi_obligation_events(incident_id,obligation_id,staff_id,event_type,status_before,status_after,reason,actor)
  select v_incident.incident_id, obligation_id, staff_id, 'SNAPSHOT_CREATED', null, 'BELUM TERPENUHI',
    'Masuk snapshot kelonggaran pada hari ke-'||days_without_input||' tanpa LHI sah.', p_staff_id
  from ins;

  select count(distinct o.staff_id) into v_total
  from public.lhi_discipline_obligations o join public.staff s on s.staff_id=o.staff_id
  where o.incident_id=v_incident.incident_id and o.completed_at is null and o.excluded_at is null
    and s.status in ('Aktif','Nonaktif_LHI_HARI_8','DIBLOKIR_LHI_7_HARI');

  -- Buka seluruh blokir hak akses individual LHI.
  update public.staff set status='Aktif', updated_at=v_now where status in ('Nonaktif_LHI_HARI_8','DIBLOKIR_LHI_7_HARI');
  update public.lhi_block_history
  set unblocked_at=v_now, unblock_method='PEMULIHAN_GLOBAL', unblocked_by_staff_id=p_staff_id, unblocked_by_name=p_staff_name
  where unblocked_at is null;
  update public.staff
  set lhi_access_blocked_at=null, lhi_access_block_reason=null, lhi_manual_unblock_until=null, updated_at=v_now
  where lhi_access_blocked_at is not null;
  get diagnostics v_unblocked = row_count;

  update public.lhi_discipline_incidents
  set status='GRACE', started_at=v_now, deadline_at=v_now+interval '120 hours',
      started_by_staff_id=p_staff_id, started_by_name=p_staff_name, completed_at=null, reactivated_at=null
  where incident_id=v_incident.incident_id;

  update public.access_settings
  set value='NONAKTIF', updated_at=v_now, updated_by_staff_id=p_staff_id, updated_by_name=p_staff_name
  where key='LHI_GLOBAL_BLOCK';
  if not found then raise exception 'Status blokir global gagal diperbarui. Seluruh perubahan dibatalkan.'; end if;

  insert into public.audit_log(username,staff_id,action,report_id,keterangan,field_changed,old_value,new_value)
  values(p_staff_id,p_staff_id,'OPEN_LHI_GLOBAL_GRACE',null,
    'KA IPSRS membuka blokir global dan '||v_unblocked||' blokir hak akses individual LHI secara atomik serta memulai kelonggaran 5 hari (120 jam). Snapshot petugas lalai: '||v_total||' orang. Insiden sebelumnya berstatus '||v_incident.status||'.',
    'LHI_GLOBAL_BLOCK,staff.lhi_access_blocked_at,lhi_discipline_incidents.status',
    'AKTIF / '||v_incident.status, 'NONAKTIF / GRACE');

  return jsonb_build_object('ok',true,'already_open',false,'incident_id',v_incident.incident_id,
    'status','GRACE','started_at',v_now,'deadline_at',v_now+interval '120 hours',
    'total',v_total,'reactivated_accounts',v_unblocked,'previous_incident_status',v_incident.status);
end; $$;

create or replace function public.get_lhi_grace_status_v2()
returns jsonb language sql security definer set search_path to 'public','pg_temp' as $$
  with latest as (
    select * from public.lhi_discipline_incidents where status in ('LOCKED','EXPIRED','GRACE') order by incident_id desc limit 1),
  members as (
    select o.staff_id, max(s.nama) nama, max(s.status) employment_status, max(o.completed_at) completed_at,
      max(o.last_input_at) last_input_at, max(o.days_without_input) days_without_input,
      bool_or(o.completed_at is null and o.excluded_at is null and s.status='Aktif') has_pending,
      bool_and(o.excluded_at is not null or s.status is distinct from 'Aktif') all_excluded
    from public.lhi_discipline_obligations o join latest i on i.incident_id=o.incident_id
    left join public.staff s on s.staff_id=o.staff_id group by o.staff_id),
  classified as (
    select *, case when coalesce(all_excluded,false) then 'EXCLUDED_INACTIVE'
                   when coalesce(has_pending,false) then 'PENDING' else 'COMPLETED' end obligation_status from members)
  select jsonb_build_object(
    'incident_id',(select incident_id from latest),
    'snapshot_total',(select count(*) from classified),
    'completed',(select count(*) from classified where obligation_status='COMPLETED'),
    'pending',(select count(*) from classified where obligation_status='PENDING'),
    'excluded',(select count(*) from classified where obligation_status='EXCLUDED_INACTIVE'),
    'members',coalesce((select jsonb_agg(jsonb_build_object(
      'staff_id',staff_id,'nama',nama,'current_employment_status',employment_status,
      'obligation_status',obligation_status,'completed_at',completed_at,
      'last_input_at',last_input_at,'days_without_input',days_without_input) order by nama,staff_id)
      from classified),'[]'::jsonb));
$$;

revoke all on function public.run_lhi_discipline_scheduler() from anon, authenticated;
revoke all on function public.open_lhi_global_grace(text,text) from anon, authenticated;
revoke all on function public.get_lhi_grace_status_v2() from anon, authenticated;
revoke all on function public.lhi_on_staff_reactivated() from anon, authenticated;
revoke all on function public.lhi_append_only_guard() from anon, authenticated;

-- 7. Migrasi riwayat blokir lama dari audit_log ---------------------------------
insert into public.lhi_block_history(staff_id,nama,bidang,block_type,blocked_at,validity,source,note)
select a.staff_id, s.nama, s.bidang, 'INDIVIDUAL', min(a."timestamp"), 'SAH', 'MIGRASI_AUDIT_LOG',
       'Migrasi dari audit_log: '||string_agg(distinct a.action, ', ')||' (aturan lama).'
from public.audit_log a left join public.staff s on s.staff_id=a.staff_id
where a.action in ('DEACTIVATE_LHI_DAY_8','BLOCK_LOGIN_LHI_7_HARI')
  and not exists (select 1 from public.lhi_block_history h where h.source='MIGRASI_AUDIT_LOG')
group by a.staff_id, s.nama, s.bidang, (a."timestamp" at time zone 'Asia/Jakarta')::date;

insert into public.lhi_block_history(staff_id,nama,bidang,block_type,blocked_at,validity,source,note)
select coalesce(s.staff_id,'?'), n.nama, s.bidang, 'PEMICU_BLOKIR_GLOBAL', a."timestamp",
       'TIDAK_SAH_BUG', 'MIGRASI_AUDIT_LOG',
       'Pemicu blokir global '||to_char(a."timestamp" at time zone 'Asia/Jakarta','DD-MM-YYYY')||' tidak sah: akibat bug penghitungan (reset acuan setelah kelonggaran berhasil).'
from public.audit_log a
cross join lateral regexp_split_to_table(
  split_part(split_part(a.keterangan, 'tanpa LHI: ', 2), '. Snapshot', 1), ',\s*') as n(nama)
left join public.staff s on s.nama = n.nama
where a.action='ACTIVATE_LHI_GLOBAL_BLOCK_DAY_10'
  and not exists (select 1 from public.lhi_block_history h where h.source='MIGRASI_AUDIT_LOG' and h.block_type='PEMICU_BLOKIR_GLOBAL');
