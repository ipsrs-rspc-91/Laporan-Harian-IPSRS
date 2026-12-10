alter table public.staff
    add column if not exists last_login_at timestamptz,
    add column if not exists last_seen_at timestamptz;

create index if not exists idx_staff_last_login_at
  on public.staff (last_login_at desc);

create index if not exists idx_staff_last_seen_at
  on public.staff (last_seen_at desc);
