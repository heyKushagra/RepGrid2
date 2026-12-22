-- Run this once in Supabase -> SQL Editor -> New query
-- Adds Gym Owner Name, Owner Mobile Number, and Gym Complete Address to public.gyms
-- and updates the signup trigger so new gym registrations save all fields automatically.
begin;
alter table public.gyms
  add column if not exists owner_name text not null default '',
  add column if not exists owner_phone text not null default '',
  add column if not exists address text not null default '';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'gyms_owner_phone_check' and conrelid = 'public.gyms'::regclass
  ) then
    alter table public.gyms
      add constraint gyms_owner_phone_check
      check (owner_phone = '' or owner_phone ~ '^[0-9]{10}$');
  end if;
end $$;

create or replace function public.register_gym()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.gyms(gym_id, name, phone, owner_name, owner_phone, address)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'gym_name'), ''), 'My gym'),
    case when coalesce(new.raw_user_meta_data->>'phone', '') ~ '^[0-9]{10}$' then new.raw_user_meta_data->>'phone' else '' end,
    coalesce(trim(new.raw_user_meta_data->>'owner_name'), ''),
    case when coalesce(new.raw_user_meta_data->>'owner_phone', '') ~ '^[0-9]{10}$' then new.raw_user_meta_data->>'owner_phone' else '' end,
    coalesce(trim(new.raw_user_meta_data->>'address'), '')
  );
  return new;
end $$;
commit;
