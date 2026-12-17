-- v14: دومينات مسموحة، رصد أخطاء، فصول، حضور وغياب، اختبارات بمؤقت ومراجعة، ملف عام، أوسمة ومهام يومية.
-- شغّله بعد v13.sql.

create or replace function public.today_cairo() returns date language sql stable as $$ select (now() at time zone 'Africa/Cairo')::date $$;

-- ===== دومينات التسجيل المسموحة (فارغ = مفتوح للجميع) =====
create table if not exists public.allowed_domains (domain text primary key check (domain = lower(domain) and domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$'));
alter table public.allowed_domains enable row level security;
drop policy if exists "admin domains" on public.allowed_domains;
create policy "admin domains" on public.allowed_domains for all to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

create or replace function public.enforce_email_domain() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.allowed_domains)
     and not exists (select 1 from public.allowed_domains d where d.domain = lower(split_part(coalesce(new.email, ''), '@', 2))) then
    raise exception 'domain_not_allowed';
  end if;
  return new;
end $$;
drop trigger if exists enforce_email_domain on auth.users;
create trigger enforce_email_domain before insert on auth.users for each row execute function public.enforce_email_domain();

-- ===== رصد أخطاء المتصفح =====
create table if not exists public.client_errors (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  message text not null, stack text, url text, ua text, created_at timestamptz default now());
alter table public.client_errors enable row level security;
drop policy if exists "report own error" on public.client_errors;
create policy "report own error" on public.client_errors for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "admin reads errors" on public.client_errors;
create policy "admin reads errors" on public.client_errors for select to authenticated using (public.my_role() = 'admin');
drop policy if exists "admin clears errors" on public.client_errors;
create policy "admin clears errors" on public.client_errors for delete to authenticated using (public.my_role() = 'admin');
create or replace function public.limit_errors() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.message := left(new.message, 500); new.stack := left(new.stack, 3000); new.url := left(new.url, 300); new.ua := left(new.ua, 300);
  if (select count(*) from public.client_errors where user_id = new.user_id and created_at > now() - interval '1 hour') >= 20 then return null; end if;
  return new;
end $$;
drop trigger if exists errors_rate_limit on public.client_errors;
create trigger errors_rate_limit before insert on public.client_errors for each row execute function public.limit_errors();

-- ===== الفصول =====
create table if not exists public.classes (id bigint generated always as identity primary key, name text not null unique check (char_length(name) between 1 and 60), created_at timestamptz default now());
alter table public.classes enable row level security;
drop policy if exists "read classes" on public.classes;
create policy "read classes" on public.classes for select to authenticated using (true);
drop policy if exists "admin classes" on public.classes;
create policy "admin classes" on public.classes for all to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
alter table public.profiles add column if not exists class_id bigint references public.classes(id) on delete set null;
create or replace function public.my_class() returns bigint language sql stable security definer set search_path = public as $$ select class_id from public.profiles where id = auth.uid() $$;
revoke all on function public.my_class() from public, anon;
grant execute on function public.my_class() to authenticated;

do $$ declare t text; begin
  foreach t in array array['announcements','events','library_items','challenges'] loop
    execute format('alter table public.%I add column if not exists class_id bigint references public.classes(id) on delete set null', t);
    execute format('drop policy if exists "read %1$s" on public.%1$s', t);
    execute format('create policy "read %1$s" on public.%1$s for select to authenticated using (class_id is null or class_id = public.my_class() or public.my_role() in (''admin'',''moderator''))', t);
  end loop;
end $$;

-- ===== الحضور والغياب =====
create table if not exists public.attendance (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.profiles(id) on delete cascade,
  day date not null, status text not null check (status in ('present','absent','late','excused')),
  note text check (note is null or char_length(note) <= 200),
  marked_by uuid references public.profiles(id) on delete set null, created_at timestamptz default now(),
  unique (student_id, day));
alter table public.attendance enable row level security;
drop policy if exists "read attendance" on public.attendance;
create policy "read attendance" on public.attendance for select to authenticated using (student_id = auth.uid() or public.my_role() in ('admin','moderator'));
drop policy if exists "active only" on public.attendance;
create policy "active only" on public.attendance as restrictive for all to authenticated using (public.is_active()) with check (public.is_active());

create or replace function public.mark_attendance(p_class bigint, p_day date, p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare r jsonb; n int := 0; sid uuid;
begin
  if public.my_role() not in ('admin','moderator') then raise exception 'forbidden'; end if;
  if p_day > public.today_cairo() then raise exception 'future_date'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 300 then raise exception 'bad_input'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    sid := (r->>'student_id')::uuid;
    if not exists (select 1 from public.profiles where id = sid and role = 'student' and class_id = p_class) then continue; end if;
    if (r->>'status') not in ('present','absent','late','excused') then continue; end if;
    insert into public.attendance (student_id, day, status, note, marked_by)
    values (sid, p_day, r->>'status', nullif(left(r->>'note', 200), ''), auth.uid())
    on conflict (student_id, day) do update set status = excluded.status, note = excluded.note, marked_by = excluded.marked_by;
    n := n + 1;
  end loop;
  perform public.audit('mark_attendance', p_class::text, jsonb_build_object('day', p_day, 'rows', n));
  return n;
end $$;
revoke all on function public.mark_attendance(bigint, date, jsonb) from public, anon;
grant execute on function public.mark_attendance(bigint, date, jsonb) to authenticated;

-- ===== الاختبارات: مؤقت من الخادم + مراجعة =====
alter table public.exams add column if not exists duration_min int;
alter table public.exams add column if not exists reveal_answers boolean not null default false;
update public.exams set duration_min = coalesce(nullif(regexp_replace(duration, '\D', '', 'g'), '')::int, 10) where duration_min is null;
alter table public.exams alter column duration_min set default 10;
alter table public.exams drop constraint if exists exams_duration_min_check;
alter table public.exams add constraint exams_duration_min_check check (duration_min is null or duration_min between 1 and 300);

create table if not exists public.exam_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  started_at timestamptz not null default now(), submitted boolean not null default false);
alter table public.exam_attempts enable row level security;
drop policy if exists "own attempts" on public.exam_attempts;
create policy "own attempts" on public.exam_attempts for select to authenticated using (user_id = auth.uid() or public.my_role() = 'admin');

drop function if exists public.list_exams();
create or replace function public.list_exams()
returns table(id uuid, title text, subject text, duration text, level text, questions jsonb, prize_frame text, prize_min int, duration_min int, reveal_answers boolean)
language sql stable security definer set search_path = public as $$
  select e.id, e.title, e.subject, e.duration, e.level,
         coalesce((select jsonb_agg(t.q - 'answer' order by t.ord) from jsonb_array_elements(e.questions) with ordinality as t(q, ord)), '[]'::jsonb),
         e.prize_frame, e.prize_min, coalesce(e.duration_min, 10), e.reveal_answers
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
  if tries >= 3 and public.my_role() is distinct from 'admin' then raise exception 'attempt_limit'; end if;
  insert into public.exam_attempts (user_id, exam_id) values (auth.uid(), p_exam) returning id into aid;
  return jsonb_build_object('attempt_id', aid, 'duration_sec', coalesce(e.duration_min, 10) * 60, 'tries_left', greatest(0, 2 - tries));
end $$;
revoke all on function public.start_exam(uuid) from public, anon;
grant execute on function public.start_exam(uuid) to authenticated;

drop function if exists public.submit_exam_result(uuid, int[]);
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
  if extract(epoch from (now() - a.started_at)) > coalesce(e.duration_min, 10) * 60 + 20 then raise exception 'time_up'; end if;
  total := jsonb_array_length(e.questions);
  for i in 1..total loop
    ans := (e.questions -> (i - 1) ->> 'answer')::int;
    correct := correct || ans;
    if coalesce(p_answers[i], -1) = ans then score := score + 1; else wrong := wrong || (i - 1); end if;
  end loop;
  select full_name into uname from public.profiles where id = auth.uid();
  insert into public.exam_results (exam_id, student_id, student_name, score, total, answers) values (p_exam, auth.uid(), uname, score, total, p_answers);
  pct := score * 100.0 / total;
  if e.prize_frame is not null and pct >= coalesce(e.prize_min, 90) then
    insert into public.user_frames (user_id, frame_id, source) values (auth.uid(), e.prize_frame, 'exam') on conflict do nothing;
    if found then awarded := e.prize_frame; end if;
  end if;
  return jsonb_build_object('score', score, 'total', total, 'prize', awarded, 'wrong', to_jsonb(wrong),
    'correct', case when e.reveal_answers then to_jsonb(correct) else null end);
end $$;
revoke all on function public.submit_exam_result(uuid, int[], bigint) from public, anon;
grant execute on function public.submit_exam_result(uuid, int[], bigint) to authenticated;

-- ===== توقيت القاهرة للحضور اليومي =====
create or replace function public.checkin_streak(uid uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare d date; n int := 0;
begin
  d := public.today_cairo();
  if not exists (select 1 from public.checkins where user_id = uid and day = d) then d := d - 1; end if;
  while exists (select 1 from public.checkins where user_id = uid and day = d) loop n := n + 1; d := d - 1; end loop;
  return n;
end $$;
revoke all on function public.checkin_streak(uuid) from public, anon, authenticated;

create or replace function public.my_wallet() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('balance', public.coin_balance(auth.uid()), 'streak', public.checkin_streak(auth.uid()),
    'checked_today', exists (select 1 from public.checkins where user_id = auth.uid() and day = public.today_cairo()),
    'purchased', coalesce((select jsonb_agg(item_id) from public.purchases where user_id = auth.uid()), '[]'::jsonb));
$$;
revoke all on function public.my_wallet() from public, anon;
grant execute on function public.my_wallet() to authenticated;

create or replace function public.daily_checkin() returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s int; bonus int := 0;
begin
  if uid is null or not public.is_active() then return jsonb_build_object('ok', false); end if;
  insert into public.checkins (user_id, day) values (uid, public.today_cairo()) on conflict do nothing;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'already', 'streak', public.checkin_streak(uid), 'balance', public.coin_balance(uid));
  end if;
  s := public.checkin_streak(uid);
  if s > 0 and s % 7 = 0 then bonus := 30; insert into public.coin_grants (user_id, amount, reason) values (uid, bonus, 'streak-' || s); end if;
  return jsonb_build_object('ok', true, 'streak', s, 'gained', 5 + bonus, 'balance', public.coin_balance(uid));
end $$;
revoke all on function public.daily_checkin() from public, anon;
grant execute on function public.daily_checkin() to authenticated;

-- ===== الأوسمة =====
create or replace function public.badges_of(uid uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare ach int; comm int; chal int; buys int; best numeric; perfect boolean; streak boolean; winner boolean;
begin
  select count(*) into ach from public.achievement_requests where student_id = uid and status = 'approved';
  select count(*) into comm from public.achievement_comments where author_id = uid;
  select count(*) into chal from public.challenge_completions where student_id = uid and status = 'approved';
  select count(*) into buys from public.purchases where user_id = uid;
  select coalesce(max(score * 100.0 / nullif(total, 0)), 0), coalesce(bool_or(score = total), false) into best, perfect from public.exam_results where student_id = uid;
  streak := exists (select 1 from public.coin_grants where user_id = uid and reason like 'streak-%');
  winner := exists (select 1 from public.coin_grants where user_id = uid and reason like 'contest-%-rank-1');
  return jsonb_build_array(
    jsonb_build_object('id', 'first', 'name', 'الخطوة الأولى', 'desc', 'أول إنجاز معتمد', 'earned', ach >= 1),
    jsonb_build_object('id', 'five', 'name', 'المنجز', 'desc', '5 إنجازات معتمدة', 'earned', ach >= 5),
    jsonb_build_object('id', 'challenger', 'name', 'المتحدّي', 'desc', '3 تحديات معتمدة', 'earned', chal >= 3),
    jsonb_build_object('id', 'exam90', 'name', 'متفوق', 'desc', 'نتيجة 90% في اختبار', 'earned', best >= 90),
    jsonb_build_object('id', 'perfect', 'name', 'الدرجة الكاملة', 'desc', 'اختبار بلا أخطاء', 'earned', perfect),
    jsonb_build_object('id', 'streak', 'name', 'مواظب', 'desc', 'حضور 7 أيام متتالية', 'earned', streak),
    jsonb_build_object('id', 'winner', 'name', 'بطل المسابقة', 'desc', 'المركز الأول في مسابقة مباشرة', 'earned', winner),
    jsonb_build_object('id', 'social', 'name', 'اجتماعي', 'desc', '5 تعليقات', 'earned', comm >= 5),
    jsonb_build_object('id', 'shopper', 'name', 'مقتنٍ', 'desc', 'أول عملية شراء', 'earned', buys >= 1));
end $$;
revoke all on function public.badges_of(uuid) from public, anon, authenticated;
create or replace function public.my_badges() returns jsonb language sql stable security definer set search_path = public as $$ select public.badges_of(auth.uid()) $$;
revoke all on function public.my_badges() from public, anon;
grant execute on function public.my_badges() to authenticated;

-- ===== الملف العام =====
create or replace function public.public_profile(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'name', p.full_name, 'title', p.equipped_title, 'role', p.role,
    'frame', case when p.role = 'admin' and coalesce(p.equipped_frame, 'basic') = 'basic' then 'admin' else coalesce(p.equipped_frame, 'basic') end,
    'class', (select name from public.classes where id = p.class_id),
    'approved', (select count(*) from public.achievement_requests where student_id = p.id and status = 'approved'),
    'xp', (select count(*) from public.achievement_requests where student_id = p.id and status = 'approved') * 100
          + coalesce((select sum(c.xp) from public.challenge_completions cc join public.challenges c on c.id = cc.challenge_id where cc.student_id = p.id and cc.status = 'approved'), 0),
    'recent', coalesce((select jsonb_agg(x) from (select r.title, r.category, coalesce(r.reviewed_at, r.created_at) as at from public.achievement_requests r where r.student_id = p.id and r.status = 'approved' order by 3 desc limit 5) x), '[]'::jsonb),
    'badges', public.badges_of(p.id))
  from public.profiles p where p.id = p_user and public.is_active();
$$;
revoke all on function public.public_profile(uuid) from public, anon;
grant execute on function public.public_profile(uuid) to authenticated;

-- ===== مهام يومية =====
create unique index if not exists coin_grants_quest_once on public.coin_grants (user_id, reason) where reason like 'quest-%';
create or replace function public.my_quests() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); d date := public.today_cairo(); res jsonb := '[]'::jsonb; q record;
begin
  for q in select * from (values
    ('checkin', 'سجّل حضورك اليوم', 5, exists (select 1 from public.checkins where user_id = uid and day = d)),
    ('exam', 'حلّ اختبارًا اليوم', 10, exists (select 1 from public.exam_results where student_id = uid and (created_at at time zone 'Africa/Cairo')::date = d)),
    ('comment', 'علّق على إنجاز زميل', 5, exists (select 1 from public.achievement_comments where author_id = uid and (created_at at time zone 'Africa/Cairo')::date = d)),
    ('contest', 'شارك في مسابقة مباشرة', 10, exists (select 1 from public.contest_answers where user_id = uid and (answered_at at time zone 'Africa/Cairo')::date = d))
  ) as t(id, title, reward, done) loop
    res := res || jsonb_build_object('id', q.id, 'title', q.title, 'reward', q.reward, 'done', q.done,
      'claimed', exists (select 1 from public.coin_grants where user_id = uid and reason = 'quest-' || q.id || '-' || d));
  end loop;
  return res;
end $$;
revoke all on function public.my_quests() from public, anon;
grant execute on function public.my_quests() to authenticated;

create or replace function public.claim_quest(p_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); q jsonb; d date := public.today_cairo();
begin
  if uid is null or not public.is_active() then return jsonb_build_object('ok', false); end if;
  select x into q from jsonb_array_elements(public.my_quests()) x where x->>'id' = p_id;
  if q is null or not (q->>'done')::boolean then return jsonb_build_object('ok', false, 'error', 'not_done'); end if;
  insert into public.coin_grants (user_id, amount, reason) values (uid, (q->>'reward')::int, 'quest-' || p_id || '-' || d) on conflict do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'claimed'); end if;
  return jsonb_build_object('ok', true, 'gained', (q->>'reward')::int, 'balance', public.coin_balance(uid));
end $$;
revoke all on function public.claim_quest(text) from public, anon;
grant execute on function public.claim_quest(text) to authenticated;

-- ===== برواز الكاتب في التعليقات والرسائل =====
alter table public.achievement_comments add column if not exists author_frame text;
alter table public.messages add column if not exists sender_frame text;
create or replace function public.stamp_frame() returns trigger language plpgsql security definer set search_path = public as $$
declare f text;
begin
  if tg_table_name = 'messages' then
    select case when role = 'admin' and coalesce(equipped_frame, 'basic') = 'basic' then 'admin' else coalesce(equipped_frame, 'basic') end into f from public.profiles where id = new.sender_id;
    new.sender_frame := f;
  else
    select case when role = 'admin' and coalesce(equipped_frame, 'basic') = 'basic' then 'admin' else coalesce(equipped_frame, 'basic') end into f from public.profiles where id = new.author_id;
    new.author_frame := f;
  end if;
  return new;
end $$;
drop trigger if exists stamp_comment_frame on public.achievement_comments;
create trigger stamp_comment_frame before insert on public.achievement_comments for each row execute function public.stamp_frame();
drop trigger if exists stamp_message_frame on public.messages;
create trigger stamp_message_frame before insert on public.messages for each row execute function public.stamp_frame();

do $$ declare t text; begin
  foreach t in array array['attendance','classes','exam_attempts'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; when undefined_object then null; end;
  end loop;
end $$;

-- المشرف يقرأ قائمة الطلاب (للحضور وأسماء المحادثات) دون صلاحيات تعديل
drop policy if exists "moderator reads students" on public.profiles;
create policy "moderator reads students" on public.profiles for select to authenticated
  using (public.my_role() = 'moderator' and role = 'student');
