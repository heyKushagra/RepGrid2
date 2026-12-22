begin;
create table public.gyms (
 gym_id uuid primary key references auth.users(id) on delete cascade,
 name text not null check(trim(name) <> ''), phone text not null default '' check(phone='' or phone ~ '^[0-9]{10}$'),
 owner_name text not null default '', owner_phone text not null default '' check(owner_phone='' or owner_phone ~ '^[0-9]{10}$'),
 address text not null default '',
 reminder text not null default 'Hello _{name}_, your membership at *{gym}* ends on {date}. 
 Please contact us to renew. 
 Thank you!'
);
create table public.plans (
 gym_id uuid not null references public.gyms on delete cascade, id uuid not null default gen_random_uuid(), sample boolean not null default false,
 name text not null check(trim(name)<>''), price numeric(12,2) not null check(price>=0), duration_days int not null check(duration_days between 1 and 36500), primary key(gym_id,id)
);
create table public.plan_tenures (
 gym_id uuid not null, plan_id uuid not null,
 months int not null check(months between 1 and 120),
 duration_days int not null check(duration_days between 1 and 36500),
 price numeric(12,2) not null check(price>=0),
 primary key(gym_id,plan_id,months),
 foreign key(gym_id,plan_id) references public.plans(gym_id,id) on delete cascade
);
create table public.members (
 gym_id uuid not null references public.gyms on delete cascade, id uuid not null default gen_random_uuid(), sample boolean not null default false,
 name text not null check(trim(name)<>''), phone text not null check(phone ~ '^[0-9]{10}$'), email text, gender text, dob date, address text, emergency text, health text,
 plan uuid not null, start_date date not null, end_date date not null check(end_date>=start_date), joined date not null, deleted boolean not null default false,
 primary key(gym_id,id), foreign key(gym_id,plan) references public.plans(gym_id,id)
);
create table public.payments (
 gym_id uuid not null references public.gyms on delete cascade, id uuid not null default gen_random_uuid(), sample boolean not null default false,
 member uuid not null, amount numeric(12,2) not null check(amount>0), paid_on date not null, mode text not null check(mode in ('Cash','UPI','Card')), note text,
 primary key(gym_id,id), foreign key(gym_id,member) references public.members(gym_id,id)
);
create table public.registration_forms (
 gym_id uuid primary key references public.gyms on delete cascade,
 slug text not null unique check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 2 and 80),
 heading text not null default 'Start the membership' check(trim(heading)<>''),
 subheading text not null default 'Fill in your details below and we''ll get your membership activated at the front desk.',
 notes_label text not null default 'Notes' check(trim(notes_label)<>''),
 notes_placeholder text not null default 'Fitness goals, preferred timing, or injuries (optional)',
 submit_label text not null default 'Start membership' check(trim(submit_label)<>''),
 success_message text not null default 'You''re registered! Visit the front desk to complete payment and start training.',
 require_email boolean not null default false,
 require_dob boolean not null default false,
 enabled boolean not null default true,
 updated_at timestamptz not null default now()
);
create index on public.payments(gym_id,member);
create index on public.members(gym_id,end_date);
do $$ declare t text; begin
 foreach t in array array['gyms','plans','plan_tenures','members','payments','registration_forms'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
 execute format('grant select, insert, update, delete on public.%I to authenticated',t);
 execute format('create policy own_gym on public.%I for all to authenticated using (gym_id=(select auth.uid())) with check (gym_id=(select auth.uid()))',t);
 end loop;
end $$;
revoke insert,delete on public.gyms from authenticated;
create function public.register_gym() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.gyms(gym_id,name,phone,owner_name,owner_phone,address) values(
  new.id,
  coalesce(nullif(trim(new.raw_user_meta_data->>'gym_name'),''),'My gym'),
  case when coalesce(new.raw_user_meta_data->>'phone','') ~ '^[0-9]{10}$' then new.raw_user_meta_data->>'phone' else '' end,
  coalesce(trim(new.raw_user_meta_data->>'owner_name'),''),
  case when coalesce(new.raw_user_meta_data->>'owner_phone','') ~ '^[0-9]{10}$' then new.raw_user_meta_data->>'owner_phone' else '' end,
  coalesce(trim(new.raw_user_meta_data->>'address'),'')
 );
 return new;
end $$;
revoke execute on function public.register_gym() from public,anon,authenticated;
create trigger register_gym after insert on auth.users for each row execute function public.register_gym();
commit;
