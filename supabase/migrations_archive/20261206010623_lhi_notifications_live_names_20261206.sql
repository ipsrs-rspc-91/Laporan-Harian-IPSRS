-- Diterapkan ke produksi 06-12-2026 08:06 WIB melalui koneksi Supabase (versi riwayat 20261206010623).
-- Notifikasi Form Blok LHI untuk satu penerima, dengan daftar nama "hidup":
-- nama petugas yang sudah menginput LHI sah hari ini (hari ke-0) dihapus dari daftar;
-- notifikasi yang daftar namanya habis tidak dikembalikan.
create or replace function public.lhi_notifications_for(p_staff_id text, p_since timestamptz)
returns table(notification_id bigint, subject text, message text, created_at timestamptz, read_at timestamptz)
language plpgsql stable security definer set search_path to 'public','pg_temp' as $$
declare
  n record;
  l text;
  nm text;
  sid text;
  v_pre text[]; v_post text[]; v_names text[];
  v_has_list boolean; v_after_list boolean;
  i integer;
  v_list text;
begin
  for n in
    select x.notification_id, x.subject, x.message, x.created_at, x.read_at
    from public.lhi_discipline_notifications x
    where x.recipient_staff_id = p_staff_id and x.created_at >= p_since
    order by x.created_at desc limit 20
  loop
    v_pre := '{}'; v_post := '{}'; v_names := '{}'; v_has_list := false; v_after_list := false;
    foreach l in array string_to_array(coalesce(n.message,''), chr(10)) loop
      if l ~ '^\d+\.\s' then
        v_has_list := true; v_after_list := true;
        nm := regexp_replace(regexp_replace(l, '^\d+\.\s+', ''), '\s*\(hari ke-\d+\)\s*$', '');
        select s.staff_id into sid from public.staff s where s.nama = nm and s.status = 'Aktif' limit 1;
        if sid is null or public.lhi_day_number(sid) >= 1 then
          v_names := v_names || regexp_replace(l, '^\d+\.\s+', '');
        end if;
      elsif v_after_list then
        v_post := v_post || l;
      else
        v_pre := v_pre || l;
      end if;
    end loop;
    if v_has_list then
      if coalesce(array_length(v_names,1),0) = 0 then continue; end if;
      v_list := '';
      for i in 1..array_length(v_names,1) loop
        v_list := v_list || case when i > 1 then chr(10) else '' end || i::text || '. ' || v_names[i];
      end loop;
      notification_id := n.notification_id; subject := n.subject; created_at := n.created_at; read_at := n.read_at;
      message := concat_ws(chr(10), nullif(array_to_string(v_pre, chr(10)),''), v_list, nullif(array_to_string(v_post, chr(10)),''));
    else
      notification_id := n.notification_id; subject := n.subject; message := n.message; created_at := n.created_at; read_at := n.read_at;
    end if;
    return next;
  end loop;
end; $$;
revoke all on function public.lhi_notifications_for(text, timestamptz) from anon, authenticated;
