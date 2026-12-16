-- v13: دخول Google، إدارة الأدوار، استيراد الدرجات، حد محاولات الاختبار، إيقاف حساب كامل،
-- حدود الإرسال، البلاغات، سجل العمليات، حذف/تصدير بيانات الحساب. شغّله بعد v12.sql و storage.sql.

-- ===== اسم المستخدم من Google (full_name أو name) =====
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, role, email)
  values (new.id,
          coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)),
          'student', new.email)
  on conflict (id) do nothing;
  return new;
end $$;

-- ===== سجل العمليات =====
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid, actor_name text, action text not null, target text, details jsonb not null default '{}'::jsonb,
  created_at timestamptz default now());
alter table public.audit_log enable row level security;
drop policy if exists "admin reads audit" on public.audit_log;
create policy "admin reads audit" on public.audit_log for select to authenticated using (public.my_role() = 'admin');

create or replace function public.audit(p_action text, p_target text, p_details jsonb default '{}'::jsonb) returns void
language sql security definer set search_path = public as $$
  insert into public.audit_log (actor_id, actor_name, action, target, details)
  values (auth.uid(), (select full_name from public.profiles where id = auth.uid()), p_action, p_target, p_details);
$$;
revoke all on function public.audit(text, text, jsonb) from public, anon, authenticated;

-- ===== الأدوار وإيقاف الحسابات (للمدير فقط) =====
create or replace function public.set_user_role(p_user uuid, p_role text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'forbidden'; end if;
  if p_user = auth.uid() then raise exception 'cannot_change_self'; end if;
  if p_role not in ('student', 'moderator', 'admin') then raise exception 'bad_role'; end if;
  update public.profiles set role = p_role where id = p_user;
  if not found then return false; end if;
  perform public.audit('set_role', p_user::text, jsonb_build_object('role', p_role));
  return true;
end $$;
revoke all on function public.set_user_role(uuid, text) from public, anon;
grant execute on function public.set_user_role(uuid, text) to authenticated;

create or replace function public.set_user_active(p_user uuid, p_active boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'forbidden'; end if;
  if p_user = auth.uid() then raise exception 'cannot_change_self'; end if;
  update public.profiles set active = p_active where id = p_user;
  if not found then return false; end if;
  perform public.audit(case when p_active then 'activate' else 'suspend' end, p_user::text, '{}'::jsonb);
  return true;
end $$;
revoke all on function public.set_user_active(uuid, boolean) from public, anon;
grant execute on function public.set_user_active(uuid, boolean) to authenticated;

-- ===== استيراد الدرجات من CSV =====
create or replace function public.import_grades(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; i int := 0; ins int := 0; errs jsonb := '[]'::jsonb; sid uuid; sname text; sc numeric; mx numeric; subj text;
begin
  if public.my_role() is distinct from 'admin' then raise exception 'forbidden'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'bad_input'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    i := i + 1;
    select id, full_name into sid, sname from public.profiles where lower(email) = lower(trim(coalesce(r->>'email', ''))) and role = 'student';
    if sid is null then errs := errs || jsonb_build_object('row', i, 'reason', 'الطالب غير موجود'); continue; end if;
    begin sc := (r->>'score')::numeric; mx := (r->>'max_score')::numeric;
    exception when others then errs := errs || jsonb_build_object('row', i, 'reason', 'درجة غير صالحة'); continue; end;
    subj := trim(coalesce(r->>'subject', ''));
    if subj = '' or char_length(subj) > 80 or sc is null or mx is null or mx <= 0 or sc < 0 or sc > mx then
      errs := errs || jsonb_build_object('row', i, 'reason', 'قيم غير صالحة'); continue;
    end if;
    insert into public.grades (student_id, student_name, subject, term, score, max_score)
    values (sid, sname, subj, coalesce(nullif(trim(r->>'term'), ''), 'الفصل الأول'), sc, mx);
    ins := ins + 1;
  end loop;
  perform public.audit('import_grades', null, jsonb_build_object('inserted', ins, 'errors', jsonb_array_length(errs)));
  return jsonb_build_object('inserted', ins, 'errors', errs);
end $$;
revoke all on function public.import_grades(jsonb) from public, anon;
grant execute on function public.import_grades(jsonb) to authenticated;

-- ===== الاختبارات: تخزين الإجابات + حد المحاولات + الإيقاف =====
alter table public.exam_results add column if not exists answers int[];
create or replace function public.submit_exam_result(p_exam uuid, p_answers int[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare e record; total int; score int := 0; i int; pct numeric; awarded text; uname text; tries int;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not public.is_active() then raise exception 'suspended'; end if;
  select * into e from public.exams where id = p_exam;
  if not found then raise exception 'exam not found'; end if;
  select count(*) into tries from public.exam_results where exam_id = p_exam and student_id = auth.uid() and created_at > now() - interval '24 hours';
  if tries >= 3 and public.my_role() is distinct from 'admin' then raise exception 'attempt_limit'; end if;
  total := jsonb_array_length(e.questions);
  for i in 1..total loop
    if coalesce(p_answers[i], -1) = (e.questions -> (i - 1) ->> 'answer')::int then score := score + 1; end if;
  end loop;
  select full_name into uname from public.profiles where id = auth.uid();
  insert into public.exam_results (exam_id, student_id, student_name, score, total, answers) values (p_exam, auth.uid(), uname, score, total, p_answers);
  pct := score * 100.0 / total;
  if e.prize_frame is not null and pct >= coalesce(e.prize_min, 90) then
    insert into public.user_frames (user_id, frame_id, source) values (auth.uid(), e.prize_frame, 'exam') on conflict do nothing;
    if found then awarded := e.prize_frame; end if;
  end if;
  return jsonb_build_object('score', score, 'total', total, 'prize', awarded, 'tries_left', greatest(0, 2 - tries));
end $$;
revoke all on function public.submit_exam_result(uuid, int[]) from public, anon;
grant execute on function public.submit_exam_result(uuid, int[]) to authenticated;

-- ===== إيقاف الحساب يشمل الرسائل والتعليقات والحضور والمتجر =====
create or replace function public.daily_checkin() returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s int; bonus int := 0;
begin
  if uid is null or not public.is_active() then return jsonb_build_object('ok', false); end if;
  insert into public.checkins (user_id, day) values (uid, current_date) on conflict do nothing;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'already', 'streak', public.checkin_streak(uid), 'balance', public.coin_balance(uid));
  end if;
  s := public.checkin_streak(uid);
  if s > 0 and s % 7 = 0 then bonus := 30; insert into public.coin_grants (user_id, amount, reason) values (uid, bonus, 'streak-' || s); end if;
  return jsonb_build_object('ok', true, 'streak', s, 'gained', 5 + bonus, 'balance', public.coin_balance(uid));
end $$;
revoke all on function public.daily_checkin() from public, anon;
grant execute on function public.daily_checkin() to authenticated;

do $$ declare t text; begin
  foreach t in array array['messages','achievement_comments','checkins','purchases','contest_players'] loop
    execute format('drop policy if exists "active only" on public.%I', t);
    execute format('create policy "active only" on public.%I as restrictive for all to authenticated using (public.is_active()) with check (public.is_active())', t);
  end loop;
end $$;

-- ===== حدود الإرسال (منع الإزعاج) =====
create or replace function public.limit_messages() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not new.from_staff and (select count(*) from public.messages where sender_id = new.sender_id and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'rate_limit';
  end if;
  return new;
end $$;
drop trigger if exists messages_rate_limit on public.messages;
create trigger messages_rate_limit before insert on public.messages for each row execute function public.limit_messages();

create or replace function public.limit_comments() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.achievement_comments where author_id = new.author_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'rate_limit';
  end if;
  return new;
end $$;
drop trigger if exists comments_rate_limit on public.achievement_comments;
create trigger comments_rate_limit before insert on public.achievement_comments for each row execute function public.limit_comments();

-- ===== البلاغات =====
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('comment', 'message')), target_id bigint not null,
  reason text not null check (char_length(reason) between 1 and 300),
  resolved boolean not null default false, created_at timestamptz default now(),
  unique (reporter_id, kind, target_id));
alter table public.reports enable row level security;
drop policy if exists "report insert" on public.reports;
create policy "report insert" on public.reports for insert to authenticated with check (reporter_id = auth.uid());
drop policy if exists "report read" on public.reports;
create policy "report read" on public.reports for select to authenticated using (reporter_id = auth.uid() or public.my_role() in ('admin', 'moderator'));
drop policy if exists "report resolve" on public.reports;
create policy "report resolve" on public.reports for update to authenticated using (public.my_role() in ('admin', 'moderator'));
drop policy if exists "active only" on public.reports;
create policy "active only" on public.reports as restrictive for all to authenticated using (public.is_active()) with check (public.is_active());

-- المشرف يقدر يحذف تعليقًا مُبلَّغًا عنه
drop policy if exists "delete own or admin comment" on public.achievement_comments;
create policy "delete own or staff comment" on public.achievement_comments for delete to authenticated
  using (author_id = auth.uid() or public.my_role() in ('admin', 'moderator'));

-- ===== المفاتيح الخارجية: حذف المستخدم لا يُعطَّل بسبب محتوى أنشأه =====
do $$ declare c record; begin
  for c in select con.conname, con.conrelid::regclass as tbl, att.attname as col
           from pg_constraint con join pg_attribute att on att.attrelid = con.conrelid and att.attnum = con.conkey[1]
           where con.contype = 'f' and con.confrelid = 'public.profiles'::regclass and con.confdeltype = 'a'
             and array_length(con.conkey, 1) = 1 and con.connamespace = 'public'::regnamespace loop
    execute format('alter table %s alter column %I drop not null', c.tbl, c.col);
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
    execute format('alter table %s add constraint %I foreign key (%I) references public.profiles(id) on delete set null', c.tbl, c.conname, c.col);
  end loop;
end $$;

-- ===== خصوصية: تصدير وحذف بيانات الحساب =====
create or replace function public.export_my_data() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = auth.uid()),
    'grades', coalesce((select jsonb_agg(to_jsonb(g)) from public.grades g where g.student_id = auth.uid()), '[]'::jsonb),
    'achievements', coalesce((select jsonb_agg(to_jsonb(r)) from public.achievement_requests r where r.student_id = auth.uid()), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(to_jsonb(m)) from public.messages m where m.student_id = auth.uid()), '[]'::jsonb),
    'exam_results', coalesce((select jsonb_agg(to_jsonb(x)) from public.exam_results x where x.student_id = auth.uid()), '[]'::jsonb),
    'challenge_completions', coalesce((select jsonb_agg(to_jsonb(c)) from public.challenge_completions c where c.student_id = auth.uid()), '[]'::jsonb),
    'purchases', coalesce((select jsonb_agg(to_jsonb(u)) from public.purchases u where u.user_id = auth.uid()), '[]'::jsonb),
    'coin_grants', coalesce((select jsonb_agg(to_jsonb(k)) from public.coin_grants k where k.user_id = auth.uid()), '[]'::jsonb),
    'frames', coalesce((select jsonb_agg(to_jsonb(f)) from public.user_frames f where f.user_id = auth.uid()), '[]'::jsonb));
$$;
revoke all on function public.export_my_data() from public, anon;
grant execute on function public.export_my_data() to authenticated;

create or replace function public.delete_my_account() returns boolean
language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := auth.uid(); r text;
begin
  if uid is null then return false; end if;
  select role into r from public.profiles where id = uid;
  if r = 'admin' and (select count(*) from public.profiles where role = 'admin') <= 1 then raise exception 'last_admin'; end if;
  perform public.audit('delete_account', uid::text, '{}'::jsonb);
  delete from auth.users where id = uid;
  return true;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ===== المسابقات: تقدّم تلقائي =====
alter table public.contests add column if not exists auto_advance boolean not null default false;
create or replace function public.contest_state(p_id bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.contests; e public.exams; total int; left_s int; q jsonb; mine public.contest_answers; joined boolean; revealed boolean;
begin
  select * into c from public.contests where id = p_id;
  if not found then return 'null'::jsonb; end if;
  select * into e from public.exams where id = c.exam_id;
  total := jsonb_array_length(e.questions);
  left_s := case when c.status = 'live' then greatest(0, ceil(c.q_seconds - extract(epoch from (now() - c.q_started_at)))::int) else 0 end;
  select * into mine from public.contest_answers where contest_id = p_id and user_id = auth.uid() and q_index = c.current_q;
  joined := exists (select 1 from public.contest_players where contest_id = p_id and user_id = auth.uid());
  revealed := c.status = 'ended' or left_s = 0;
  if c.status = 'live' then q := (e.questions -> c.current_q) - 'answer'; end if;
  return jsonb_build_object('id', c.id, 'title', c.title, 'status', c.status, 'current_q', c.current_q, 'total', total,
    'seconds_left', left_s, 'q_seconds', c.q_seconds, 'question', q, 'auto', c.auto_advance,
    'players', (select count(*) from public.contest_players where contest_id = p_id),
    'joined', joined, 'answered', mine.user_id is not null, 'my_choice', mine.choice, 'my_points', mine.points,
    'correct_index', case when c.status = 'live' and revealed then (e.questions -> c.current_q ->> 'answer')::int end);
end $$;
revoke all on function public.contest_state(bigint) from public, anon;
grant execute on function public.contest_state(bigint) to authenticated;

do $$ declare t text; begin
  foreach t in array array['reports','audit_log'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; when undefined_object then null; end;
  end loop;
end $$;
