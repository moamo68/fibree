create table public.fayan_daily_travel (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 work_date date not null,
 distance_m integer not null check (distance_m between 0 and 10000000),
 consumption_l100 numeric(5,2) not null default 7 check (consumption_l100 between 0 and 100),
 fuel_price_cents integer not null default 220 check (fuel_price_cents between 0 and 2000),
 departure text not null default 'Route d''Altenheim, Strasbourg' check (char_length(departure) between 1 and 300),
 method text not null check(method in ('manual','route')),
 route_signature text not null default '' check(char_length(route_signature)<=32),
 primary key(user_id,work_date)
);
alter table public.fayan_daily_travel enable row level security;
revoke all on public.fayan_daily_travel from anon, authenticated, public;
grant select,insert,update on public.fayan_daily_travel to authenticated;
create policy "Own daily travel read" on public.fayan_daily_travel for select to authenticated using ((select auth.uid())=user_id);
create policy "Own daily travel insert" on public.fayan_daily_travel for insert to authenticated with check ((select auth.uid())=user_id);
create policy "Own daily travel update" on public.fayan_daily_travel for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
