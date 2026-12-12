-- v8: نظام البراويز (الإطارات المتحركة). شغّله مرة واحدة بعد الملفات السابقة.
alter table public.profiles add column if not exists equipped_frame text not null default 'basic';

create table if not exists public.user_frames (
  user_id uuid not null references public.profiles(id) on delete cascade,
  frame_id text not null check (frame_id in ('basic','neon','fire','ice','emerald','galaxy','royal','rainbow','champion','admin')),
  source text not null default 'mission' check (source in ('mission','exam','admin')),
  granted_by uuid references public.profiles(id),
  created_at timestamptz default now(),
  primary key (user_id, frame_id));
alter table public.user_frames enable row level security;
drop policy if exists "own or admin frames" on public.user_frames;
drop policy if exists "admin grants frames" on public.user_frames;
drop policy if exists "admin removes frames" on public.user_frames;
create policy "own or admin frames" on public.user_frames for select to authenticated using (user_id = auth.uid() or public.my_role() = 'admin');
create policy "admin grants frames" on public.user_frames for insert to authenticated with check (public.my_role() = 'admin');
create policy "admin removes frames" on public.user_frames for delete to authenticated using (public.my_role() = 'admin');

-- جائزة البرواز على الاختبار + حفظ نتائج الاختبارات
alter table public.exams add column if not exists prize_frame text;
alter table public.exams add column if not exists prize_min int default 90 check (prize_min between 1 and 100);
create table if not exists public.exam_results (
  id bigint generated always as identity primary key,
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  student_name text, score int not null, total int not null,
  created_at timestamptz default now());
alter table public.exam_results enable row level security;
drop policy if exists "own or admin results" on public.exam_results;
create policy "own or admin results" on public.exam_results for select to authenticated using (student_id = auth.uid() or public.my_role() = 'admin');

-- تصحيح الاختبار داخل القاعدة (لا يمكن تزوير الدرجة من المتصفح) + منح الجائزة تلقائيًا
create or replace function public.submit_exam_result(p_exam uuid, p_answers int[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare e record; total int; score int := 0; i int; pct numeric; awarded text; uname text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into e from public.exams where id = p_exam;
  if not found then raise exception 'exam not found'; end if;
  total := jsonb_array_length(e.questions);
  for i in 1..total loop
    if coalesce(p_answers[i], -1) = (e.questions -> (i - 1) ->> 'answer')::int then score := score + 1; end if;
  end loop;
  select full_name into uname from public.profiles where id = auth.uid();
  insert into public.exam_results (exam_id, student_id, student_name, score, total) values (p_exam, auth.uid(), uname, score, total);
  pct := score * 100.0 / total;
  if e.prize_frame is not null and pct >= coalesce(e.prize_min, 90) then
    insert into public.user_frames (user_id, frame_id, source) values (auth.uid(), e.prize_frame, 'exam') on conflict do nothing;
    if found then awarded := e.prize_frame; end if;
  end if;
  return jsonb_build_object('score', score, 'total', total, 'prize', awarded);
end $$;
revoke all on function public.submit_exam_result(uuid, int[]) from public, anon;
grant execute on function public.submit_exam_result(uuid, int[]) to authenticated;

-- فتح براويز المهام تلقائيًا حسب إنجازات الطالب (يُحسب في القاعدة)
create or replace function public.claim_mission_frames() returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); ach int; chal int; chxp int; xp int; gcount int; gavg numeric;
begin
  if uid is null then return; end if;
  select count(*) into ach from public.achievement_requests where student_id = uid and status = 'approved';
  select count(*), coalesce(sum(c.xp), 0) into chal, chxp from public.challenge_completions cc join public.challenges c on c.id = cc.challenge_id where cc.student_id = uid and cc.status = 'approved';
  xp := ach * 100 + chxp;
  select count(*), coalesce(avg(score / max_score * 100), 0) into gcount, gavg from public.grades where student_id = uid;
  insert into public.user_frames (user_id, frame_id, source)
  select uid, f.id, 'mission' from (values
    ('neon', ach >= 1), ('fire', ach >= 3), ('emerald', chal >= 1), ('ice', chal >= 3),
    ('galaxy', xp >= 1000), ('royal', gcount >= 3 and gavg >= 90), ('rainbow', xp >= 3000)
  ) as f(id, ok) where f.ok on conflict do nothing;
end $$;
revoke all on function public.claim_mission_frames() from public, anon;
grant execute on function public.claim_mission_frames() to authenticated;

create or replace function public.equip_frame(f text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if f <> 'basic' and not exists (select 1 from public.user_frames where user_id = auth.uid() and frame_id = f) then
    raise exception 'frame not owned';
  end if;
  update public.profiles set equipped_frame = f where id = auth.uid();
end $$;
revoke all on function public.equip_frame(text) from public, anon;
grant execute on function public.equip_frame(text) to authenticated;

-- لوحة الشرف مع البرواز المفعّل لكل طالب
drop function if exists public.leaderboard();
create or replace function public.leaderboard()
returns table(student_id uuid, student_name text, avg numeric, approved_count bigint, equipped_frame text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, round(avg(g.score / g.max_score * 100)::numeric, 1),
         (select count(*) from public.achievement_requests r where r.student_id = p.id and r.status = 'approved'),
         p.equipped_frame
  from public.profiles p join public.grades g on g.student_id = p.id
  where p.role = 'student'
  group by p.id, p.full_name, p.equipped_frame
  order by 3 desc, 4 desc
  limit 100;
$$;
revoke all on function public.leaderboard() from public, anon;
grant execute on function public.leaderboard() to authenticated;
