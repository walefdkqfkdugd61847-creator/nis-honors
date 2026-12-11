-- NIS HONORS: Supabase schema (not yet wired into the frontend).
-- Run in Supabase SQL editor after creating a project.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null default 'student' check (role in ('student','moderator','admin')),
  created_at timestamptz default now()
);
create table public.grades (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.profiles(id) on delete cascade,
  subject text not null, term text not null,
  score numeric not null, max_score numeric not null check (max_score > 0 and score between 0 and max_score),
  updated_at timestamptz default now()
);
create table public.achievement_requests (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.profiles(id) on delete cascade,
  title text not null, category text not null, details text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  review_note text, reviewed_by uuid references public.profiles(id), reviewed_at timestamptz,
  created_at timestamptz default now()
);
create or replace function public.my_role() returns text language sql stable security definer as
$$ select role from public.profiles where id = auth.uid() $$;

alter table public.profiles enable row level security;
alter table public.grades enable row level security;
alter table public.achievement_requests enable row level security;

create policy "own profile or admin" on public.profiles for select using (id = auth.uid() or public.my_role() = 'admin');
create policy "student reads own grades" on public.grades for select using (student_id = auth.uid() or public.my_role() = 'admin');
create policy "admin manages grades" on public.grades for all using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
create policy "student reads own requests" on public.achievement_requests for select using (student_id = auth.uid() or public.my_role() in ('admin','moderator'));
create policy "student submits request" on public.achievement_requests for insert with check (student_id = auth.uid());
create policy "staff reviews requests" on public.achievement_requests for update using (public.my_role() in ('admin','moderator'));
