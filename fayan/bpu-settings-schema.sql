create table public.fayan_bpu_settings (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 code text not null check (code ~ '^[A-Z0-9_]{1,30}$'),
 cents integer check (cents between 0 and 100000000),
 primary key (user_id,code)
);
alter table public.fayan_bpu_settings enable row level security;
revoke all on public.fayan_bpu_settings from public, anon, authenticated;
grant select,insert,update on public.fayan_bpu_settings to authenticated;
create policy bpu_select_own on public.fayan_bpu_settings for select to authenticated using ((select auth.uid())=user_id);
create policy bpu_insert_own on public.fayan_bpu_settings for insert to authenticated with check ((select auth.uid())=user_id);
create policy bpu_update_own on public.fayan_bpu_settings for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);