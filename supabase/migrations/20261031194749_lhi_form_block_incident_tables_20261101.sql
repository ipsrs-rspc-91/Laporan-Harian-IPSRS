
create table if not exists public.lhi_discipline_incidents (
 incident_id bigserial primary key,
 started_at timestamptz not null default now(),
 deadline_at timestamptz not null,
 status text not null default 'GRACE',
 started_by_staff_id text,
 started_by_name text,
 completed_at timestamptz,
 reactivated_at timestamptz
);
create table if not exists public.lhi_discipline_obligations (
 obligation_id bigserial primary key,
 incident_id bigint not null references public.lhi_discipline_incidents(incident_id),
 staff_id text not null,
 required_date date not null,
 completed_at timestamptz,
 unique(incident_id,staff_id,required_date)
);
create index if not exists idx_lhi_discipline_notifications_recipient on public.lhi_discipline_notifications(recipient_staff_id,created_at desc);
create index if not exists idx_lhi_discipline_obligations_incident on public.lhi_discipline_obligations(incident_id,staff_id,required_date);
alter table public.lhi_discipline_notifications enable row level security;
alter table public.lhi_discipline_incidents enable row level security;
alter table public.lhi_discipline_obligations enable row level security;
