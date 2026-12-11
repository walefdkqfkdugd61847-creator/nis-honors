-- v7: التقويم، الإعلانات، المكتبة، التحديات. شغّله مرة واحدة بعد الملفات السابقة.
create table if not exists public.events (
  id bigint generated always as identity primary key,
  title text not null, kind text not null default 'فعالية' check (kind in ('امتحان','تسليم','فعالية')),
  subject text, details text, starts_at timestamptz not null,
  created_by uuid references public.profiles(id), created_at timestamptz default now());
create table if not exists public.announcements (
  id bigint generated always as identity primary key,
  title text not null, body text not null, pinned boolean not null default false,
  created_by uuid references public.profiles(id), created_at timestamptz default now());
create table if not exists public.library_items (
  id bigint generated always as identity primary key,
  title text not null, subject text, description text, url text not null check (url ~* '^https?://'),
  created_by uuid references public.profiles(id), created_at timestamptz default now());
create table if not exists public.challenges (
  id bigint generated always as identity primary key,
  title text not null, description text, xp int not null default 50 check (xp between 1 and 1000),
  due_at date, active boolean not null default true,
  created_by uuid references public.profiles(id), created_at timestamptz default now());
create table if not exists public.challenge_completions (
  id bigint generated always as identity primary key,
  challenge_id bigint not null references public.challenges(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  student_name text, note text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz default now(), unique (challenge_id, student_id));

alter table public.events enable row level security;
alter table public.announcements enable row level security;
alter table public.library_items enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_completions enable row level security;

do $$ declare t text; begin
  foreach t in array array['events','announcements','library_items','challenges'] loop
    execute format('drop policy if exists "read %1$s" on public.%1$s', t);
    execute format('drop policy if exists "admin %1$s" on public.%1$s', t);
    execute format('create policy "read %1$s" on public.%1$s for select to authenticated using (true)', t);
    execute format('create policy "admin %1$s" on public.%1$s for all to authenticated using (public.my_role() = ''admin'') with check (public.my_role() = ''admin'')', t);
  end loop;
end $$;

drop policy if exists "own or staff completions" on public.challenge_completions;
drop policy if exists "student completes" on public.challenge_completions;
drop policy if exists "staff reviews completions" on public.challenge_completions;
create policy "own or staff completions" on public.challenge_completions for select to authenticated
  using (student_id = auth.uid() or public.my_role() in ('admin','moderator'));
create policy "student completes" on public.challenge_completions for insert to authenticated
  with check (student_id = auth.uid() and status = 'pending');
create policy "staff reviews completions" on public.challenge_completions for update to authenticated
  using (public.my_role() in ('admin','moderator'));
