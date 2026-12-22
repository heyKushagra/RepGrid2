begin;
create table public.gyms (
 gym_id uuid primary key references auth.users(id) on delete cascade,
 name text not null check(trim(name) <> ''), phone text not null default '' check(phone='' or phone ~ '^[0-9]{10}$'),
 reminder text not null default 'Hi {name}, your membership at {gym} ends on {date}. Please contact us to renew. Thank you!'
);
create table public.plans (
 gym_id uuid not null references public.gyms on delete cascade, id uuid not null default gen_random_uuid(), sample boolean not null default false,
 name text not null check(trim(name)<>''), price numeric(12,2) not null check(price>=0), duration_days int not null check(duration_days between 1 and 36500), primary key(gym_id,id)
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
create index on public.payments(gym_id,member);
create index on public.members(gym_id,end_date);
do $$ declare t text; begin
 foreach t in array array['gyms','plans','members','payments'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
 execute format('grant select, insert, update, delete on public.%I to authenticated',t);
 execute format('create policy own_gym on public.%I for all to authenticated using (gym_id=(select auth.uid())) with check (gym_id=(select auth.uid()))',t);
 end loop;
end $$;
revoke insert,delete on public.gyms from authenticated;
create function public.register_gym() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.gyms(gym_id,name) values(new.id,coalesce(nullif(trim(new.raw_user_meta_data->>'gym_name'),''),'My gym'));
 return new;
end $$;
revoke execute on function public.register_gym() from public,anon,authenticated;
create trigger register_gym after insert on auth.users for each row execute function public.register_gym();
commit;
