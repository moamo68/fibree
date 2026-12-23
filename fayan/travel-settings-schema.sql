create table public.fayan_travel_settings (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 effective_date date not null,
 created_at timestamptz not null default now(),
 consumption_l100 numeric(5,2) not null check (consumption_l100 between 0 and 100),
 fuel_price_cents integer not null check (fuel_price_cents between 0 and 2000)
);
create index fayan_travel_settings_user_date_idx on public.fayan_travel_settings(user_id,effective_date desc,created_at desc);
alter table public.fayan_travel_settings enable row level security;
revoke all on public.fayan_travel_settings from anon, authenticated, public;
grant select on public.fayan_travel_settings to authenticated;
grant insert (effective_date,consumption_l100,fuel_price_cents) on public.fayan_travel_settings to authenticated;
create policy "Own travel settings read" on public.fayan_travel_settings for select to authenticated using ((select auth.uid())=user_id);
create policy "Own travel settings append" on public.fayan_travel_settings for insert to authenticated with check ((select auth.uid())=user_id);
