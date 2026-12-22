-- Run this once in Supabase -> SQL Editor -> New query
-- Adds multi-tenure pricing (e.g. 1 month, 3 months, 6 months) per gym plan.
begin;
create table if not exists public.plan_tenures (
  gym_id uuid not null,
  plan_id uuid not null,
  months int not null check (months between 1 and 120),
  duration_days int not null check (duration_days between 1 and 36500),
  price numeric(12,2) not null check (price >= 0),
  primary key (gym_id, plan_id, months),
  foreign key (gym_id, plan_id) references public.plans(gym_id, id) on delete cascade
);
alter table public.plan_tenures enable row level security;
revoke all on public.plan_tenures from public, anon, authenticated;
grant select, insert, update, delete on public.plan_tenures to authenticated;
drop policy if exists own_gym on public.plan_tenures;
create policy own_gym on public.plan_tenures for all to authenticated
  using (gym_id = (select auth.uid()))
  with check (gym_id = (select auth.uid()));
commit;
