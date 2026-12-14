-- Visitor & Operations Logs table for Tea Gardens Weather
-- Run this in Supabase SQL Editor (Project -> SQL Editor -> New query).

create extension if not exists pgcrypto;

create table if not exists public.visit_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  event_type text not null default 'site_open',
  session_id text,
  visitor_id text,
  estate_id text,
  estate_name text,
  ip_address text,
  country text,
  region text,
  city text,
  timezone text,
  language text,
  device_type text,
  os text,
  browser text,
  screen_resolution text,
  page_url text,
  referrer text,
  user_agent text,
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists idx_visit_logs_created_at
  on public.visit_logs (created_at desc);

create index if not exists idx_visit_logs_event_type
  on public.visit_logs (event_type);

create index if not exists idx_visit_logs_visitor_id
  on public.visit_logs (visitor_id);

-- Grant write-only INSERT to anon (public site visitors) and full read/delete to authenticated admins.
grant usage on schema public to anon, authenticated;
grant insert on table public.visit_logs to anon, authenticated;
grant select, delete on table public.visit_logs to authenticated;

alter table public.visit_logs enable row level security;

drop policy if exists "Allow public insert visit logs" on public.visit_logs;
create policy "Allow public insert visit logs"
  on public.visit_logs
  for insert
  to anon, authenticated
  with check (
    event_type in ('site_open', 'estate_view', 'estate_add', 'estate_update', 'estate_delete')
  );

drop policy if exists "Allow authenticated read visit logs" on public.visit_logs;
create policy "Allow authenticated read visit logs"
  on public.visit_logs
  for select
  to authenticated
  using (true);

drop policy if exists "Allow authenticated delete visit logs" on public.visit_logs;
create policy "Allow authenticated delete visit logs"
  on public.visit_logs
  for delete
  to authenticated
  using (true);

-- Security note:
-- Disable public sign-ups in Supabase Dashboard (Authentication -> Sign In / Providers -> Allow new users to sign up = OFF)
-- and create only authorized admin accounts in Authentication -> Users.
-- If you ever enable public sign-ups, replace `using (true)` above with:
--   using (auth.jwt() ->> 'email' in ('admin@yourcompany.com'))
