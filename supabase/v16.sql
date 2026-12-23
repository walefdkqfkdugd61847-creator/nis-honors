-- v16: مساعد ذكي (حدود وسجل)، واجبات مدرسية، ترتيب أسبوعي وللفصل، وضع التدريب للاختبارات،
-- عرض اليوم في المتجر، 3 براويز جديدة. شغّله بعد v15.sql.

-- ===== براويز جديدة =====
alter table public.user_frames drop constraint if exists user_frames_frame_id_check;
alter table public.user_frames add constraint user_frames_frame_id_check check (frame_id in
  ('basic','neon','fire','ice','emerald','galaxy','royal','rainbow','champion','admin',
   'lightning','sunset','ocean','shadow','diamond','phoenix','dragon','cyber','storm','void','angel','samurai','quantum'));
insert into public.shop_items (id, kind, name, description, cost, frame_id, sort) values
  ('frame-angel','frame','برواز الملاك','هالة وأجنحة من ريش متساقط',1300,'angel',25),
  ('frame-samurai','frame','برواز الساموراي','سيوف متقاطعة وبتلات متساقطة',1400,'samurai',26),
  ('frame-quantum','frame','برواز الكمّ','إلكترونات تدور بذيول ضوئية',1600,'quantum',27)
on conflict (id) do nothing;

-- ===== إعدادات عامة =====
create table if not exists public.app_settings (key text primary key, value jsonb not null, updated_at timestamptz default now());
alter table public.app_settings enable row level security;
drop policy if exists "read settings" on public.app_settings;
create policy "read settings" on public.app_settings for select to authenticated using (true);
drop policy if exists "admin writes settings" on public.app_settings;
create policy "admin writes settings" on public.app_settings for all to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
insert into public.app_settings (key, value) values ('ai_enabled', 'true'::jsonb), ('ai_daily_limit', '20'::jsonb) on conflict (key) do nothing;

-- ===== المساعد الذكي =====
create table if not exists public.ai_usage (user_id uuid not null references public.profiles(id) on delete cascade, day date not null, n int not null default 0, primary key (user_id, day));
alter table public.ai_usage enable row level security;
drop policy if exists "own ai usage" on public.ai_usage;
create policy "own ai usage" on public.ai_usage for select to authenticated using (user_id = auth.uid());
create table if not exists public.ai_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')), content text not null check (char_length(content) <= 12000),
  created_at timestamptz not null default now());
create index if not exists ai_messages_user_idx on public.ai_messages (user_id, created_at);
alter table public.ai_messages enable row level security;
drop policy if exists "own ai messages" on public.ai_messages;
create policy "own ai messages" on public.ai_messages for select to authenticated using (user_id = auth.uid());

-- تُستدعى من Edge Function بصلاحية المستخدم: تتحقق من التفعيل والإيقاف والحد اليومي وتزيد العداد
create or replace function public.ai_begin() returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); lim int; used int;
begin
  if uid is null or not public.is_active() then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  if coalesce((select (value)::text = 'true' from public.app_settings where key = 'ai_enabled'), true) is not true then return jsonb_build_object('ok', false, 'error', 'disabled'); end if;
  lim := coalesce((select (value)::text::int from public.app_settings where key = 'ai_daily_limit'), 20);
  if public.my_role() in ('admin', 'teacher', 'moderator') then lim := lim * 3; end if;
  insert into public.ai_usage (user_id, day, n) values (uid, public.today_cairo(), 0) on conflict do nothing;
  update public.ai_usage set n = n + 1 where user_id = uid and day = public.today_cairo() and n < lim returning n into used;
  if used is null then return jsonb_build_object('ok', false, 'error', 'limit', 'limit', lim, 'remaining', 0); end if;
  return jsonb_build_object('ok', true, 'limit', lim, 'remaining', lim - used);
end $$;
revoke all on function public.ai_begin() from public, anon;
grant execute on function public.ai_begin() to authenticated;

create or replace function public.ai_status() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'enabled', coalesce((select (value)::text = 'true' from public.app_settings where key = 'ai_enabled'), true),
    'limit', coalesce((select (value)::text::int from public.app_settings where key = 'ai_daily_limit'), 20) * case when public.my_role() in ('admin', 'teacher', 'moderator') then 3 else 1 end,
    'used', coalesce((select n from public.ai_usage where user_id = auth.uid() and day = public.today_cairo()), 0));
$$;
revoke all on function public.ai_status() from public, anon;
grant execute on function public.ai_status() to authenticated;

create or replace function public.ai_clear_history() returns void
language sql security definer set search_path = public as $$ delete from public.ai_messages where user_id = auth.uid(); $$;
revoke all on function public.ai_clear_history() from public, anon;
grant execute on function public.ai_clear_history() to authenticated;

-- ===== ترتيب أسبوعي وللفصل =====
create or replace function public.weekly_leaderboard() returns table(student_id uuid, student_name text, xp bigint, equipped_frame text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name,
         (select count(*) from public.achievement_requests r where r.student_id = p.id and r.status = 'approved' and coalesce(r.reviewed_at, r.created_at) >= now() - interval '7 days') * 100
         + coalesce((select sum(c.xp) from public.challenge_completions cc join public.challenges c on c.id = cc.challenge_id where cc.student_id = p.id and cc.status = 'approved' and cc.created_at >= now() - interval '7 days'), 0),
         coalesce(p.equipped_frame, 'basic')
  from public.profiles p where p.role = 'student' and p.active
  order by 3 desc, p.full_name limit 50;
$$;
revoke all on function public.weekly_leaderboard() from public, anon;
grant execute on function public.weekly_leaderboard() to authenticated;

create or replace function public.class_leaderboard() returns table(student_id uuid, student_name text, avg numeric, approved_count bigint, equipped_frame text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, round(avg(g.score / g.max_score * 100)::numeric, 1),
         (select count(*) from public.achievement_requests r where r.student_id = p.id and r.status = 'approved'), coalesce(p.equipped_frame, 'basic')
  from public.profiles p join public.grades g on g.student_id = p.id
  where p.role = 'student' and p.active and p.class_id is not null and p.class_id = public.my_class()
  group by p.id, p.full_name, p.equipped_frame order by 3 desc limit 50;
$$;
revoke all on function public.class_leaderboard() from public, anon;
grant execute on function public.class_leaderboard() to authenticated;

-- ===== وضع التدريب للاختبارات =====
alter table public.exams add column if not exists practice boolean not null default false;
drop function if exists public.list_exams();
create or replace function public.list_exams()
returns table(id uuid, title text, subject text, duration text, level text, questions jsonb, prize_frame text, prize_min int, duration_min int, reveal_answers boolean, practice boolean)
language sql stable security definer set search_path = public as $$
  select e.id, e.title, e.subject, e.duration, e.level,
         coalesce((select jsonb_agg(t.q - 'answer' order by t.ord) from jsonb_array_elements(e.questions) with ordinality as t(q, ord)), '[]'::jsonb),
         e.prize_frame, e.prize_min, coalesce(e.duration_min, 10), e.reveal_answers, e.practice
  from public.exams e order by e.created_at;
$$;
revoke all on function public.list_exams() from public, anon;
grant execute on function public.list_exams() to authenticated;

create or replace function public.start_exam(p_exam uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e record; tries int; aid bigint;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not public.is_active() then raise exception 'suspended'; end if;
  select * into e from public.exams where id = p_exam;
  if not found then raise exception 'exam not found'; end if;
  select count(*) into tries from public.exam_results where exam_id = p_exam and student_id = auth.uid() and created_at > now() - interval '24 hours';
  if not e.practice and tries >= 3 and public.my_role() is distinct from 'admin' then raise exception 'attempt_limit'; end if;
  insert into public.exam_attempts (user_id, exam_id) values (auth.uid(), p_exam) returning id into aid;
  return jsonb_build_object('attempt_id', aid, 'duration_sec', coalesce(e.duration_min, 10) * 60, 'tries_left', case when e.practice then null else greatest(0, 2 - tries) end, 'practice', e.practice);
end $$;
revoke all on function public.start_exam(uuid) from public, anon;
grant execute on function public.start_exam(uuid) to authenticated;

create or replace function public.submit_exam_result(p_exam uuid, p_answers int[], p_attempt bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare e record; a record; total int; score int := 0; i int; pct numeric; awarded text; uname text; wrong int[] := '{}'; correct int[] := '{}'; ans int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not public.is_active() then raise exception 'suspended'; end if;
  select * into e from public.exams where id = p_exam;
  if not found then raise exception 'exam not found'; end if;
  select * into a from public.exam_attempts where id = p_attempt and user_id = auth.uid() and exam_id = p_exam;
  if not found then raise exception 'attempt_required'; end if;
  if a.submitted then raise exception 'attempt_used'; end if;
  update public.exam_attempts set submitted = true where id = p_attempt;
  if not e.practice and extract(epoch from (now() - a.started_at)) > coalesce(e.duration_min, 10) * 60 + 20 then raise exception 'time_up'; end if;
  total := jsonb_array_length(e.questions);
  for i in 1..total loop
    ans := (e.questions -> (i - 1) ->> 'answer')::int;
    correct := correct || ans;
    if coalesce(p_answers[i], -1) = ans then score := score + 1; else wrong := wrong || (i - 1); end if;
  end loop;
  if e.practice then
    return jsonb_build_object('score', score, 'total', total, 'prize', null, 'wrong', to_jsonb(wrong), 'correct', to_jsonb(correct), 'practice', true);
  end if;
  select full_name into uname from public.profiles where id = auth.uid();
  insert into public.exam_results (exam_id, student_id, student_name, score, total, answers) values (p_exam, auth.uid(), uname, score, total, p_answers);
  pct := score * 100.0 / total;
  if e.prize_frame is not null and pct >= coalesce(e.prize_min, 90) then
    insert into public.user_frames (user_id, frame_id, source) values (auth.uid(), e.prize_frame, 'exam') on conflict do nothing;
    if found then awarded := e.prize_frame; end if;
  end if;
  return jsonb_build_object('score', score, 'total', total, 'prize', awarded, 'wrong', to_jsonb(wrong),
    'correct', case when e.reveal_answers then to_jsonb(correct) else null end, 'practice', false);
end $$;
revoke all on function public.submit_exam_result(uuid, int[], bigint) from public, anon;
grant execute on function public.submit_exam_result(uuid, int[], bigint) to authenticated;

-- ===== عرض اليوم في المتجر (خصم 25% على برواز يتغير يوميًا) =====
create or replace function public.shop_deal() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('item_id', i.id, 'pct', 25, 'name', i.name, 'cost', i.cost, 'price', round(i.cost * 0.75)::int)
                   from public.shop_items i where i.kind = 'frame' and i.active order by md5(i.id || public.today_cairo()::text) limit 1), 'null'::jsonb);
$$;
revoke all on function public.shop_deal() from public, anon;
grant execute on function public.shop_deal() to authenticated;

create or replace function public.buy_item(p_item text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); it public.shop_items; bal int; price int; deal jsonb;
begin
  if uid is null or not public.is_active() then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  select * into it from public.shop_items where id = p_item and active;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if exists (select 1 from public.purchases where user_id = uid and item_id = p_item) then return jsonb_build_object('ok', false, 'error', 'owned'); end if;
  deal := public.shop_deal(); price := it.cost;
  if deal->>'item_id' = it.id then price := (deal->>'price')::int; end if;
  bal := public.coin_balance(uid);
  if bal < price then return jsonb_build_object('ok', false, 'error', 'poor', 'balance', bal); end if;
  insert into public.purchases (user_id, item_id, cost) values (uid, p_item, price);
  if it.kind = 'frame' and it.frame_id is not null then
    insert into public.user_frames (user_id, frame_id, source) values (uid, it.frame_id, 'shop') on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true, 'balance', public.coin_balance(uid), 'paid', price);
end $$;
revoke all on function public.buy_item(text) from public, anon;
grant execute on function public.buy_item(text) to authenticated;

-- ===== الواجبات =====
create table if not exists public.assignments (
  id bigint generated always as identity primary key,
  class_id bigint not null references public.classes(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120), description text check (description is null or char_length(description) <= 3000),
  due_at timestamptz not null, max_score numeric not null default 10 check (max_score > 0 and max_score <= 1000),
  created_by uuid references public.profiles(id) on delete set null, created_at timestamptz default now());
create table if not exists public.submissions (
  id bigint generated always as identity primary key,
  assignment_id bigint not null references public.assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  student_name text, body text check (body is null or char_length(body) <= 5000), file_path text, file_name text,
  submitted_at timestamptz not null default now(),
  score numeric, feedback text check (feedback is null or char_length(feedback) <= 1000), graded_by uuid references public.profiles(id) on delete set null, graded_at timestamptz,
  check (body is not null or file_path is not null),
  unique (assignment_id, student_id));
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;

drop policy if exists "read assignments" on public.assignments;
create policy "read assignments" on public.assignments for select to authenticated using (
  public.my_role() in ('admin', 'moderator') or class_id = public.my_class() or public.teaches_class(class_id)
  or (public.my_role() = 'parent' and exists (select 1 from public.parent_links pl join public.profiles p on p.id = pl.student_id where pl.parent_id = auth.uid() and p.class_id = assignments.class_id)));
drop policy if exists "create assignments" on public.assignments;
create policy "create assignments" on public.assignments for insert to authenticated with check (created_by = auth.uid() and (public.my_role() = 'admin' or public.teaches_class(class_id)));
drop policy if exists "edit assignments" on public.assignments;
create policy "edit assignments" on public.assignments for update to authenticated using (public.my_role() = 'admin' or (created_by = auth.uid() and public.teaches_class(class_id))) with check (public.my_role() = 'admin' or (created_by = auth.uid() and public.teaches_class(class_id)));
drop policy if exists "delete assignments" on public.assignments;
create policy "delete assignments" on public.assignments for delete to authenticated using (public.my_role() = 'admin' or (created_by = auth.uid() and public.teaches_class(class_id)));

drop policy if exists "read submissions" on public.submissions;
create policy "read submissions" on public.submissions for select to authenticated using (student_id = auth.uid() or public.my_role() in ('admin', 'moderator') or public.teaches_student(student_id) or public.is_parent_of(student_id));
drop policy if exists "student submits" on public.submissions;
create policy "student submits" on public.submissions for insert to authenticated with check (
  student_id = auth.uid() and score is null and graded_by is null and graded_at is null
  and exists (select 1 from public.assignments a where a.id = assignment_id and a.class_id = public.my_class()));
drop policy if exists "student edits ungraded" on public.submissions;
create policy "student edits ungraded" on public.submissions for update to authenticated using (student_id = auth.uid() and score is null) with check (student_id = auth.uid() and score is null and graded_by is null and graded_at is null);
drop policy if exists "student deletes ungraded" on public.submissions;
create policy "student deletes ungraded" on public.submissions for delete to authenticated using (student_id = auth.uid() and score is null);
drop policy if exists "active only" on public.submissions;
create policy "active only" on public.submissions as restrictive for all to authenticated using (public.is_active()) with check (public.is_active());

create or replace function public.grade_submission(p_id bigint, p_score numeric, p_feedback text) returns boolean
language plpgsql security definer set search_path = public as $$
declare s record; mx numeric;
begin
  select sb.*, a.max_score as mx, a.class_id as cid into s from public.submissions sb join public.assignments a on a.id = sb.assignment_id where sb.id = p_id;
  if not found then return false; end if;
  if not (public.my_role() in ('admin', 'moderator') or public.teaches_class(s.cid)) then raise exception 'forbidden'; end if;
  if p_score is null or p_score < 0 or p_score > s.mx then raise exception 'bad_score'; end if;
  update public.submissions set score = p_score, feedback = nullif(left(p_feedback, 1000), ''), graded_by = auth.uid(), graded_at = now() where id = p_id;
  return true;
end $$;
revoke all on function public.grade_submission(bigint, numeric, text) from public, anon;
grant execute on function public.grade_submission(bigint, numeric, text) to authenticated;

create or replace function public.trg_notify_assignment() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, kind, title, body, page)
  select p.id, 'announcement', left('واجب جديد: ' || new.title, 140), 'آخر موعد: ' || to_char(new.due_at at time zone 'Africa/Cairo', 'YYYY-MM-DD HH24:MI'), 'الواجبات'
  from public.profiles p where p.role = 'student' and p.active and p.class_id = new.class_id;
  return new;
end $$;
drop trigger if exists notify_assignment on public.assignments;
create trigger notify_assignment after insert on public.assignments for each row execute function public.trg_notify_assignment();

create or replace function public.trg_notify_submission() returns trigger language plpgsql security definer set search_path = public as $$
declare ttl text;
begin
  select title into ttl from public.assignments where id = new.assignment_id;
  if tg_op = 'INSERT' then
    perform public.notify_staff_for(new.student_id, 'request', 'تسليم واجب جديد', coalesce(new.student_name, '') || ': ' || coalesce(ttl, ''), 'الواجبات');
  elsif old.score is null and new.score is not null then
    perform public.notify(new.student_id, 'success', 'تم تصحيح واجبك', coalesce(ttl, '') || ' — الدرجة: ' || new.score || coalesce(' — ' || new.feedback, ''), 'الواجبات');
  end if;
  return new;
end $$;
drop trigger if exists notify_submission_ins on public.submissions;
create trigger notify_submission_ins after insert on public.submissions for each row execute function public.trg_notify_submission();
drop trigger if exists notify_submission_upd on public.submissions;
create trigger notify_submission_upd after update of score on public.submissions for each row execute function public.trg_notify_submission();

do $$ declare t text; begin
  foreach t in array array['assignments','submissions'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; when undefined_object then null; end;
  end loop;
end $$;
