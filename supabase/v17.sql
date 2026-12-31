-- v17: إصلاح عمود الدرجات، جدول الحصص، نهاية العام، قائمة الطلاب المسبقة (Roster)، ملخص أسبوعي،
-- مولّد أسئلة (للمعلم)، استطلاعات، حضور بمسح QR. شغّله بعد v16.sql.

-- ===== إصلاح: الواجهة كانت ترتّب الدرجات بـ created_at وهو غير موجود فلا تظهر الدرجات =====
alter table public.grades add column if not exists created_at timestamptz;
update public.grades set created_at = coalesce(updated_at, now()) where created_at is null;
alter table public.grades alter column created_at set default now();
alter table public.grades alter column created_at set not null;

-- ===== جدول الحصص =====
create table if not exists public.timetable (
  id bigint generated always as identity primary key,
  class_id bigint not null references public.classes(id) on delete cascade,
  weekday int not null check (weekday between 0 and 6), period int not null check (period between 1 and 12),
  subject text not null check (char_length(subject) between 1 and 60),
  teacher_name text check (teacher_name is null or char_length(teacher_name) <= 60), room text check (room is null or char_length(room) <= 30),
  start_time time, end_time time, unique (class_id, weekday, period));
alter table public.timetable enable row level security;
drop policy if exists "read timetable" on public.timetable;
create policy "read timetable" on public.timetable for select to authenticated using (
  public.my_role() in ('admin', 'moderator') or class_id = public.my_class() or public.teaches_class(class_id)
  or (public.my_role() = 'parent' and exists (select 1 from public.parent_links pl join public.profiles p on p.id = pl.student_id where pl.parent_id = auth.uid() and p.class_id = timetable.class_id)));
drop policy if exists "edit timetable" on public.timetable;
create policy "edit timetable" on public.timetable for all to authenticated using (public.my_role() = 'admin' or public.teaches_class(class_id)) with check (public.my_role() = 'admin' or public.teaches_class(class_id));

-- ===== نهاية العام: أرشفة الدرجات والحضور وترحيل الفصول =====
create table if not exists public.academic_years (id bigint generated always as identity primary key, label text not null unique check (char_length(label) between 1 and 40), archived_at timestamptz default now(), archived_by uuid references public.profiles(id) on delete set null);
create table if not exists public.grades_archive (id bigint generated always as identity primary key, year_id bigint not null references public.academic_years(id) on delete cascade, student_id uuid not null references public.profiles(id) on delete cascade, student_name text, subject text not null, term text not null, score numeric not null, max_score numeric not null, created_at timestamptz);
create table if not exists public.attendance_archive (id bigint generated always as identity primary key, year_id bigint not null references public.academic_years(id) on delete cascade, student_id uuid not null references public.profiles(id) on delete cascade, day date not null, status text not null, note text);
alter table public.academic_years enable row level security;
alter table public.grades_archive enable row level security;
alter table public.attendance_archive enable row level security;
drop policy if exists "read years" on public.academic_years;
create policy "read years" on public.academic_years for select to authenticated using (true);
drop policy if exists "read grades archive" on public.grades_archive;
create policy "read grades archive" on public.grades_archive for select to authenticated using (student_id = auth.uid() or public.my_role() in ('admin', 'moderator') or public.teaches_student(student_id) or public.is_parent_of(student_id));
drop policy if exists "read attendance archive" on public.attendance_archive;
create policy "read attendance archive" on public.attendance_archive for select to authenticated using (student_id = auth.uid() or public.my_role() in ('admin', 'moderator') or public.teaches_student(student_id) or public.is_parent_of(student_id));

create or replace function public.archive_year(p_label text, p_moves jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare yid bigint; g int; a int; moved int;
begin
  if public.my_role() is distinct from 'admin' then raise exception 'forbidden'; end if;
  if char_length(trim(coalesce(p_label, ''))) < 1 then raise exception 'bad_label'; end if;
  if jsonb_typeof(coalesce(p_moves, '[]'::jsonb)) <> 'array' then raise exception 'bad_input'; end if;
  insert into public.academic_years (label, archived_by) values (trim(p_label), auth.uid()) returning id into yid;
  insert into public.grades_archive (year_id, student_id, student_name, subject, term, score, max_score, created_at)
    select yid, student_id, student_name, subject, term, score, max_score, created_at from public.grades;
  get diagnostics g = row_count;
  insert into public.attendance_archive (year_id, student_id, day, status, note) select yid, student_id, day, status, note from public.attendance;
  get diagnostics a = row_count;
  delete from public.grades; delete from public.attendance;
  update public.profiles p set class_id = m.t
    from (select (x->>'from')::bigint as f, nullif(x->>'to', '')::bigint as t from jsonb_array_elements(coalesce(p_moves, '[]'::jsonb)) x) m
    where p.class_id = m.f and p.role = 'student';
  get diagnostics moved = row_count;
  perform public.audit('archive_year', yid::text, jsonb_build_object('label', p_label, 'grades', g, 'attendance', a, 'moved', moved));
  return jsonb_build_object('year_id', yid, 'grades', g, 'attendance', a, 'moved', moved);
end $$;
revoke all on function public.archive_year(text, jsonb) from public, anon;
grant execute on function public.archive_year(text, jsonb) to authenticated;

-- ===== قائمة الطلاب المسبقة (Roster) =====
create table if not exists public.roster (
  email text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  full_name text not null check (char_length(full_name) between 1 and 100),
  class_id bigint references public.classes(id) on delete set null, student_code text,
  claimed boolean not null default false, created_at timestamptz default now());
alter table public.roster enable row level security;
drop policy if exists "admin roster" on public.roster;
create policy "admin roster" on public.roster for all to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
insert into public.app_settings (key, value) values ('roster_only', 'false'::jsonb) on conflict (key) do nothing;

create or replace function public.apply_roster_to_profile(p_id uuid, p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare r public.roster;
begin
  select * into r from public.roster where email = lower(p_email);
  if not found then return; end if;
  update public.profiles set full_name = r.full_name, class_id = coalesce(r.class_id, class_id) where id = p_id and role = 'student';
  begin update public.profiles set student_code = r.student_code where id = p_id and role = 'student' and r.student_code is not null;
  exception when unique_violation then null; end;
  update public.roster set claimed = true where email = lower(p_email);
end $$;
revoke all on function public.apply_roster_to_profile(uuid, text) from public, anon, authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, role, email)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)), 'student', new.email)
  on conflict (id) do nothing;
  perform public.apply_roster_to_profile(new.id, new.email);
  return new;
end $$;

create or replace function public.enforce_email_domain() returns trigger
language plpgsql security definer set search_path = public as $$
declare em text := lower(coalesce(new.email, '')); invited boolean; rostered boolean; roster_only boolean;
begin
  invited := exists (select 1 from public.parent_invites i where i.parent_email = em and i.expires_at > now());
  rostered := exists (select 1 from public.roster r where r.email = em);
  roster_only := coalesce((select value = 'true'::jsonb from public.app_settings where key = 'roster_only'), false);
  if invited or rostered then return new; end if;
  if roster_only then raise exception 'domain_not_allowed'; end if;
  if exists (select 1 from public.allowed_domains) and not exists (select 1 from public.allowed_domains d where d.domain = lower(split_part(em, '@', 2))) then
    raise exception 'domain_not_allowed';
  end if;
  return new;
end $$;

create or replace function public.import_roster(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; i int := 0; ins int := 0; errs jsonb := '[]'::jsonb; em text; nm text; cid bigint; cname text; code text; applied int := 0; pr record;
begin
  if public.my_role() is distinct from 'admin' then raise exception 'forbidden'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 1000 then raise exception 'bad_input'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    i := i + 1; em := lower(trim(coalesce(r->>'email', ''))); nm := trim(coalesce(r->>'name', '')); cname := trim(coalesce(r->>'class', '')); code := nullif(upper(trim(coalesce(r->>'code', ''))), '');
    if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or nm = '' or char_length(nm) > 100 then errs := errs || jsonb_build_object('row', i, 'reason', 'بريد أو اسم غير صالح'); continue; end if;
    cid := null;
    if cname <> '' then select id into cid from public.classes where name = cname; if cid is null then errs := errs || jsonb_build_object('row', i, 'reason', 'الفصل غير موجود: ' || cname); continue; end if; end if;
    insert into public.roster (email, full_name, class_id, student_code) values (em, nm, cid, code)
    on conflict (email) do update set full_name = excluded.full_name, class_id = excluded.class_id, student_code = excluded.student_code;
    ins := ins + 1;
  end loop;
  for pr in select p.id, p.email from public.profiles p join public.roster ro on ro.email = lower(p.email) where p.role = 'student' loop
    perform public.apply_roster_to_profile(pr.id, pr.email); applied := applied + 1;
  end loop;
  perform public.audit('import_roster', null, jsonb_build_object('rows', ins, 'applied', applied));
  return jsonb_build_object('inserted', ins, 'applied_to_existing', applied, 'errors', errs);
end $$;
revoke all on function public.import_roster(jsonb) from public, anon;
grant execute on function public.import_roster(jsonb) to authenticated;

-- ===== ملخص الأسبوع + هدف التقرير الأسبوعي بالبريد =====
create or replace function public.week_summary_internal(p_student uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'student', (select full_name from public.profiles where id = p_student),
    'grades', coalesce((select jsonb_agg(jsonb_build_object('subject', g.subject, 'score', g.score, 'max', g.max_score) order by g.created_at desc) from public.grades g where g.student_id = p_student and g.created_at >= now() - interval '7 days'), '[]'::jsonb),
    'attendance', jsonb_build_object(
      'present', (select count(*) from public.attendance a where a.student_id = p_student and a.day >= public.today_cairo() - 6 and a.status = 'present'),
      'late', (select count(*) from public.attendance a where a.student_id = p_student and a.day >= public.today_cairo() - 6 and a.status = 'late'),
      'absent', (select count(*) from public.attendance a where a.student_id = p_student and a.day >= public.today_cairo() - 6 and a.status = 'absent'),
      'excused', (select count(*) from public.attendance a where a.student_id = p_student and a.day >= public.today_cairo() - 6 and a.status = 'excused')),
    'approved', (select count(*) from public.achievement_requests r where r.student_id = p_student and r.status = 'approved' and coalesce(r.reviewed_at, r.created_at) >= now() - interval '7 days'),
    'homework_graded', coalesce((select jsonb_agg(jsonb_build_object('title', a.title, 'score', s.score, 'max', a.max_score)) from public.submissions s join public.assignments a on a.id = s.assignment_id where s.student_id = p_student and s.graded_at >= now() - interval '7 days'), '[]'::jsonb),
    'homework_due', (select count(*) from public.assignments a join public.profiles p on p.class_id = a.class_id where p.id = p_student and a.due_at between now() and now() + interval '7 days' and not exists (select 1 from public.submissions s where s.assignment_id = a.id and s.student_id = p_student)));
$$;
revoke all on function public.week_summary_internal(uuid) from public, anon, authenticated;
grant execute on function public.week_summary_internal(uuid) to service_role;

create or replace function public.week_summary(p_student uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not (p_student = auth.uid() or public.is_parent_of(p_student) or public.my_role() in ('admin', 'moderator') or public.teaches_student(p_student)) then return null; end if;
  return public.week_summary_internal(p_student);
end $$;
revoke all on function public.week_summary(uuid) from public, anon;
grant execute on function public.week_summary(uuid) to authenticated;

create or replace function public.weekly_report_targets() returns table(parent_email text, parent_name text, student_id uuid)
language sql stable security definer set search_path = public as $$
  select p.email, p.full_name, pl.student_id from public.parent_links pl join public.profiles p on p.id = pl.parent_id where p.email is not null and p.active and p.email_notifications;
$$;
revoke all on function public.weekly_report_targets() from public, anon, authenticated;
grant execute on function public.weekly_report_targets() to service_role;

-- ===== مساعد ذكي: وضع توليد الأسئلة للمعلمين فقط =====
drop function if exists public.ai_begin();
create or replace function public.ai_begin(p_mode text default 'chat') returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); lim int; used int;
begin
  if uid is null or not public.is_active() then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  if p_mode = 'quiz' and public.my_role() not in ('admin', 'teacher', 'moderator') then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  if coalesce((select (value)::text = 'true' from public.app_settings where key = 'ai_enabled'), true) is not true then return jsonb_build_object('ok', false, 'error', 'disabled'); end if;
  lim := coalesce((select (value)::text::int from public.app_settings where key = 'ai_daily_limit'), 20);
  if public.my_role() in ('admin', 'teacher', 'moderator') then lim := lim * 3; end if;
  insert into public.ai_usage (user_id, day, n) values (uid, public.today_cairo(), 0) on conflict do nothing;
  update public.ai_usage set n = n + 1 where user_id = uid and day = public.today_cairo() and n < lim returning n into used;
  if used is null then return jsonb_build_object('ok', false, 'error', 'limit', 'limit', lim, 'remaining', 0); end if;
  return jsonb_build_object('ok', true, 'limit', lim, 'remaining', lim - used);
end $$;
revoke all on function public.ai_begin(text) from public, anon;
grant execute on function public.ai_begin(text) to authenticated;

drop policy if exists "teacher bank insert" on public.question_bank;
create policy "teacher bank insert" on public.question_bank for insert to authenticated with check (public.my_role() = 'teacher' and created_by = auth.uid());
drop policy if exists "teacher bank read own" on public.question_bank;
create policy "teacher bank read own" on public.question_bank for select to authenticated using (public.my_role() = 'teacher' and created_by = auth.uid());

-- ===== استطلاعات الرأي =====
create table if not exists public.polls (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 160),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 8),
  audience text not null default 'students' check (audience in ('students', 'parents', 'teachers', 'all')),
  class_id bigint references public.classes(id) on delete set null, closes_at timestamptz not null,
  created_by uuid references public.profiles(id) on delete set null, created_at timestamptz default now());
create table if not exists public.poll_votes (poll_id bigint not null references public.polls(id) on delete cascade, user_id uuid not null references public.profiles(id) on delete cascade, option_idx int not null check (option_idx >= 0), voted_at timestamptz default now(), primary key (poll_id, user_id));
alter table public.polls enable row level security;
alter table public.poll_votes enable row level security;

create or replace function public.poll_visible(p public.polls) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.my_role()
    when 'admin' then true when 'moderator' then true
    when 'student' then p.audience in ('students', 'all') and (p.class_id is null or p.class_id = public.my_class())
    when 'parent' then p.audience in ('parents', 'all') and (p.class_id is null or exists (select 1 from public.parent_links pl join public.profiles s on s.id = pl.student_id where pl.parent_id = auth.uid() and s.class_id = p.class_id))
    when 'teacher' then (p.audience in ('teachers', 'all') and (p.class_id is null or public.teaches_class(p.class_id))) or p.created_by = auth.uid()
    else false end;
$$;
revoke all on function public.poll_visible(public.polls) from public, anon;
grant execute on function public.poll_visible(public.polls) to authenticated;

drop policy if exists "read polls" on public.polls;
create policy "read polls" on public.polls for select to authenticated using (public.poll_visible(polls));
drop policy if exists "create polls" on public.polls;
create policy "create polls" on public.polls for insert to authenticated with check (created_by = auth.uid() and (public.my_role() = 'admin' or (public.my_role() = 'teacher' and class_id is not null and public.teaches_class(class_id))));
drop policy if exists "delete polls" on public.polls;
create policy "delete polls" on public.polls for delete to authenticated using (public.my_role() = 'admin' or created_by = auth.uid());
drop policy if exists "own votes" on public.poll_votes;
create policy "own votes" on public.poll_votes for select to authenticated using (user_id = auth.uid());
drop policy if exists "active only" on public.poll_votes;
create policy "active only" on public.poll_votes as restrictive for all to authenticated using (public.is_active()) with check (public.is_active());

create or replace function public.vote_poll(p_id bigint, p_opt int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.polls;
begin
  if auth.uid() is null or not public.is_active() then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  select * into p from public.polls where id = p_id;
  if not found or not public.poll_visible(p) then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  if p.closes_at <= now() then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if p_opt < 0 or p_opt >= jsonb_array_length(p.options) then return jsonb_build_object('ok', false, 'error', 'bad_option'); end if;
  insert into public.poll_votes (poll_id, user_id, option_idx) values (p_id, auth.uid(), p_opt) on conflict do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'already'); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.vote_poll(bigint, int) from public, anon;
grant execute on function public.vote_poll(bigint, int) to authenticated;

create or replace function public.poll_results(p_id bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare p public.polls; mine int; counts jsonb;
begin
  select * into p from public.polls where id = p_id;
  if not found or not public.poll_visible(p) then return null; end if;
  select option_idx into mine from public.poll_votes where poll_id = p_id and user_id = auth.uid();
  if mine is null and p.closes_at > now() and not (public.my_role() = 'admin' or p.created_by = auth.uid()) then return jsonb_build_object('hidden', true); end if;
  select coalesce(jsonb_agg(coalesce(c.n, 0) order by o.i), '[]'::jsonb) into counts
  from generate_series(0, jsonb_array_length(p.options) - 1) as o(i) left join (select option_idx, count(*) as n from public.poll_votes where poll_id = p_id group by option_idx) c on c.option_idx = o.i;
  return jsonb_build_object('counts', counts, 'total', (select count(*) from public.poll_votes where poll_id = p_id), 'my_vote', mine, 'closed', p.closes_at <= now());
end $$;
revoke all on function public.poll_results(bigint) from public, anon;
grant execute on function public.poll_results(bigint) to authenticated;

create or replace function public.trg_notify_poll() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, kind, title, body, page)
  select p.id, 'announcement', left('استطلاع جديد: ' || new.title, 140), 'شارك قبل ' || to_char(new.closes_at at time zone 'Africa/Cairo', 'YYYY-MM-DD'), 'الاستطلاعات'
  from public.profiles p where p.active and (
    (p.role = 'student' and new.audience in ('students', 'all') and (new.class_id is null or p.class_id = new.class_id))
    or (p.role = 'parent' and new.audience in ('parents', 'all') and (new.class_id is null or exists (select 1 from public.parent_links pl join public.profiles s on s.id = pl.student_id where pl.parent_id = p.id and s.class_id = new.class_id)))
    or (p.role = 'teacher' and new.audience in ('teachers', 'all')));
  return new;
end $$;
drop trigger if exists notify_poll on public.polls;
create trigger notify_poll after insert on public.polls for each row execute function public.trg_notify_poll();

-- ===== حضور بمسح QR (رمز يتجدد كل 30 ثانية) =====
create table if not exists public.qr_sessions (
  id bigint generated always as identity primary key,
  class_id bigint not null references public.classes(id) on delete cascade, day date not null default public.today_cairo(),
  secret text not null default md5(random()::text || clock_timestamp()::text), opened_by uuid references public.profiles(id) on delete set null,
  expires_at timestamptz not null, late_after timestamptz not null, closed boolean not null default false, created_at timestamptz default now());
alter table public.qr_sessions enable row level security;
create or replace function public.qr_bucket() returns bigint language sql stable as $$ select floor(extract(epoch from now()) / 30)::bigint $$;

create or replace function public.open_qr_session(p_class bigint, p_minutes int default 20) returns jsonb
language plpgsql security definer set search_path = public as $$
declare sid bigint;
begin
  if not (public.my_role() in ('admin', 'moderator') or public.teaches_class(p_class)) then raise exception 'forbidden'; end if;
  insert into public.qr_sessions (class_id, opened_by, expires_at, late_after)
  values (p_class, auth.uid(), now() + make_interval(mins => greatest(1, least(coalesce(p_minutes, 20), 90))), now() + interval '10 minutes') returning id into sid;
  return jsonb_build_object('id', sid);
end $$;
revoke all on function public.open_qr_session(bigint, int) from public, anon;
grant execute on function public.open_qr_session(bigint, int) to authenticated;

create or replace function public.qr_token(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.qr_sessions;
begin
  select * into s from public.qr_sessions where id = p_id;
  if not found or not (public.my_role() in ('admin', 'moderator') or public.teaches_class(s.class_id)) then raise exception 'forbidden'; end if;
  return jsonb_build_object('token', left(md5(s.secret || public.qr_bucket()::text), 10), 'active', not s.closed and s.expires_at > now(), 'expires_at', s.expires_at);
end $$;
revoke all on function public.qr_token(bigint) from public, anon;
grant execute on function public.qr_token(bigint) to authenticated;

create or replace function public.close_qr_session(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare s public.qr_sessions;
begin
  select * into s from public.qr_sessions where id = p_id;
  if found and (public.my_role() in ('admin', 'moderator') or public.teaches_class(s.class_id)) then update public.qr_sessions set closed = true where id = p_id; end if;
end $$;
revoke all on function public.close_qr_session(bigint) from public, anon;
grant execute on function public.close_qr_session(bigint) to authenticated;

create or replace function public.qr_checkin(p_id bigint, p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.qr_sessions; st text;
begin
  if auth.uid() is null or public.my_role() is distinct from 'student' or not public.is_active() then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  select * into s from public.qr_sessions where id = p_id;
  if not found or s.closed or s.expires_at <= now() then return jsonb_build_object('ok', false, 'error', 'expired'); end if;
  if s.class_id is distinct from public.my_class() then return jsonb_build_object('ok', false, 'error', 'wrong_class'); end if;
  if p_token is distinct from left(md5(s.secret || public.qr_bucket()::text), 10) and p_token is distinct from left(md5(s.secret || (public.qr_bucket() - 1)::text), 10) then return jsonb_build_object('ok', false, 'error', 'bad_token'); end if;
  st := case when now() > s.late_after then 'late' else 'present' end;
  insert into public.attendance (student_id, day, status, marked_by) values (auth.uid(), s.day, st, s.opened_by)
  on conflict (student_id, day) do update set status = excluded.status where public.attendance.status = 'absent';
  return jsonb_build_object('ok', true, 'status', st);
end $$;
revoke all on function public.qr_checkin(bigint, text) from public, anon;
grant execute on function public.qr_checkin(bigint, text) to authenticated;

do $$ declare t text; begin
  foreach t in array array['timetable', 'polls'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; when undefined_object then null; end;
  end loop;
end $$;
