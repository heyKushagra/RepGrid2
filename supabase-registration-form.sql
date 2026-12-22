-- Run this once in Supabase -> SQL Editor -> New query
-- Adds per-gym shareable registration forms without touching existing tables or data.
begin;
create table if not exists public.registration_forms (
  gym_id uuid primary key references public.gyms on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 2 and 80),
  heading text not null default 'Start the membership' check (trim(heading) <> ''),
  subheading text not null default 'Fill in your details below and we''ll get your membership activated at the front desk.',
  notes_label text not null default 'Notes' check (trim(notes_label) <> ''),
  notes_placeholder text not null default 'Fitness goals, preferred timing, or injuries (optional)',
  submit_label text not null default 'Start membership' check (trim(submit_label) <> ''),
  success_message text not null default 'You''re registered! Visit the front desk to complete payment and start training.',
  require_email boolean not null default false,
  require_dob boolean not null default false,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.registration_forms enable row level security;
revoke all on public.registration_forms from public, anon, authenticated;
grant select, insert, update, delete on public.registration_forms to authenticated;
drop policy if exists own_gym on public.registration_forms;
create policy own_gym on public.registration_forms for all to authenticated
  using (gym_id = (select auth.uid()))
  with check (gym_id = (select auth.uid()));
commit;
