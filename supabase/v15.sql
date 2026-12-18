-- v15: دور «معلم» بنطاق فصوله، حسابات أولياء الأمور، إشعارات حقيقية في القاعدة + تذكير بالمواعيد،
-- بنك أسئلة وصور للأسئلة، اشتراكات Push. شغّله بعد v14.sql.

-- ===== الأدوار =====
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('student','moderator','admin','teacher','parent'));

create or replace function public.set_user_role(p_user uuid, p_role text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'forbidden'; end if;
  if p_user = auth.uid() then raise exception 'cannot_change_self'; end if;
  if p_role not in ('student', 'moderator', 'admin', 'teacher', 'parent') then raise exception 'bad_role'; end if;
  update public.profiles set role = p_role where id = p_user;
  if not found then return false; end if;
  perform public.audit('set_role', p_user::text, jsonb_build_object('role', p_role));
  return true;
end $$;

-- ===== المعلم: فصوله =====
create table if not exists public.teacher_classes (
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  class_id bigint not null references public.classes(id) on delete cascade,
  primary key (teacher_id, class_id));
alter table public.teacher_classes enable row level security;
drop policy if exists "admin manages teacher classes" on public.teacher_classes;
create policy "admin manages teacher classes" on public.teacher_classes for all to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
drop policy if exists "teacher reads own classes" on public.teacher_classes;
create policy "teacher reads own classes" on public.teacher_classes for select to authenticated using (teacher_id = auth.uid());

create or replace function public.teaches_class(c bigint) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.teacher_classes where teacher_id = auth.uid() and class_id = c) and public.my_role() = 'teacher' $$;
create or replace function public.teaches_student(s uuid) returns boolean language sql stable security definer set search_path = public as $$
  select public.my_role() = 'teacher' and exists (select 1 from public.teacher_classes tc join public.profiles p on p.class_id = tc.class_id where tc.teacher_id = auth.uid() and p.id = s) $$;
revoke all on function public.teaches_class(bigint) from public, anon;
revoke all on function public.teaches_student(uuid) from public, anon;
grant execute on function public.teaches_class(bigint) to authenticated;
grant execute on function public.teaches_student(uuid) to authenticated;

-- ===== ولي الأمر =====
create table if not exists public.parent_invites (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.profiles(id) on delete cascade,
  parent_email text not null check (parent_email = lower(parent_email) and parent_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  expires_at timestamptz not null default now() + interval '14 days', created_at timestamptz default now(),
  unique (student_id, parent_email));
create table if not exists public.parent_links (
  parent_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now(), primary key (parent_id, student_id));
alter table public.parent_invites enable row level security;
alter table public.parent_links enable row level security;
drop policy if exists "student sees own invites" on public.parent_invites;
create policy "student sees own invites" on public.parent_invites for select to authenticated using (student_id = auth.uid());
drop policy if exists "student deletes own invites" on public.parent_invites;
create policy "student deletes own invites" on public.parent_invites for delete to authenticated using (student_id = auth.uid());
drop policy if exists "links visible to both" on public.parent_links;
create policy "links visible to both" on public.parent_links for select to authenticated using (parent_id = auth.uid() or student_id = auth.uid() or public.my_role() = 'admin');
drop policy if exists "student revokes link" on public.parent_links;
create policy "student revokes link" on public.parent_links for delete to authenticated using (student_id = auth.uid() or public.my_role() = 'admin');

create or replace function public.is_parent_of(s uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.parent_links where parent_id = auth.uid() and student_id = s) $$;
revoke all on function public.is_parent_of(uuid) from public, anon;
grant execute on function public.is_parent_of(uuid) to authenticated;

create or replace function public.invite_parent(p_email text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(p_email));
begin
  if auth.uid() is null or public.my_role() is distinct from 'student' or not public.is_active() then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok', false, 'error', 'bad_email'); end if;
  if (select count(*) from public.parent_invites where student_id = auth.uid()) + (select count(*) from public.parent_links where student_id = auth.uid()) >= 4 then
    return jsonb_build_object('ok', false, 'error', 'too_many');
  end if;
  insert into public.parent_invites (student_id, parent_email) values (auth.uid(), e)
  on conflict (student_id, parent_email) do update set expires_at = now() + interval '14 days';
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.invite_parent(text) from public, anon;
grant execute on function public.invite_parent(text) to authenticated;

-- يُستدعى بعد الدخول: يربط البريد المؤكَّد بدعوات الأبناء ويحوّل الحساب إلى «ولي أمر»
create or replace function public.claim_parent_invites() returns int
language plpgsql security definer set search_path = public, auth as $$
declare em text; confirmed timestamptz; n int := 0; r record;
begin
  if auth.uid() is null then return 0; end if;
  select lower(email), email_confirmed_at into em, confirmed from auth.users where id = auth.uid();
  if em is null or confirmed is null then return 0; end if;
  if not exists (select 1 from public.parent_invites where parent_email = em and expires_at > now()) then return 0; end if;
  if public.my_role() not in ('student', 'parent') then return 0; end if;
  for r in select * from public.parent_invites where parent_email = em and expires_at > now() loop
    if r.student_id <> auth.uid() then
      insert into public.parent_links (parent_id, student_id) values (auth.uid(), r.student_id) on conflict do nothing;
      n := n + 1;
    end if;
    delete from public.parent_invites where id = r.id;
  end loop;
  if n > 0 then update public.profiles set role = 'parent' where id = auth.uid() and role = 'student'; end if;
  return n;
end $$;
revoke all on function public.claim_parent_invites() from public, anon;
grant execute on function public.claim_parent_invites() to authenticated;

create or replace function public.my_children() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.full_name, 'class', (select name from public.classes where id = p.class_id), 'class_id', p.class_id) order by p.full_name), '[]'::jsonb)
  from public.parent_links pl join public.profiles p on p.id = pl.student_id where pl.parent_id = auth.uid();
$$;
revoke all on function public.my_children() from public, anon;
grant execute on function public.my_children() to authenticated;

-- المسموح لهم بالتسجيل من خارج دومين المدرسة: أولياء الأمور المدعوّون
create or replace function public.enforce_email_domain() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.allowed_domains)
     and not exists (select 1 from public.allowed_domains d where d.domain = lower(split_part(coalesce(new.email, ''), '@', 2)))
     and not exists (select 1 from public.parent_invites i where i.parent_email = lower(coalesce(new.email, '')) and i.expires_at > now()) then
    raise exception 'domain_not_allowed';
  end if;
  return new;
end $$;

-- ===== سياسات القراءة/الكتابة للمعلم وولي الأمر (تُضاف إلى السياسات الحالية) =====
drop policy if exists "teacher or parent reads profiles" on public.profiles;
create policy "teacher or parent reads profiles" on public.profiles for select to authenticated using (public.teaches_student(id) or public.is_parent_of(id));

drop policy if exists "teacher manages grades" on public.grades;
create policy "teacher manages grades" on public.grades for all to authenticated using (public.teaches_student(student_id)) with check (public.teaches_student(student_id));
drop policy if exists "parent reads grades" on public.grades;
create policy "parent reads grades" on public.grades for select to authenticated using (public.is_parent_of(student_id));

drop policy if exists "teacher reads requests" on public.achievement_requests;
create policy "teacher reads requests" on public.achievement_requests for select to authenticated using (public.teaches_student(student_id) or public.is_parent_of(student_id));
drop policy if exists "teacher reviews requests" on public.achievement_requests;
create policy "teacher reviews requests" on public.achievement_requests for update to authenticated using (public.teaches_student(student_id)) with check (public.teaches_student(student_id));

drop policy if exists "teacher reads completions" on public.challenge_completions;
create policy "teacher reads completions" on public.challenge_completions for select to authenticated using (public.teaches_student(student_id) or public.is_parent_of(student_id));
drop policy if exists "teacher reviews completions" on public.challenge_completions;
create policy "teacher reviews completions" on public.challenge_completions for update to authenticated using (public.teaches_student(student_id));

drop policy if exists "teacher or parent reads attendance" on public.attendance;
create policy "teacher or parent reads attendance" on public.attendance for select to authenticated using (public.teaches_student(student_id) or public.is_parent_of(student_id));
drop policy if exists "teacher or parent reads exam results" on public.exam_results;
create policy "teacher or parent reads exam results" on public.exam_results for select to authenticated using (public.teaches_student(student_id) or public.is_parent_of(student_id));

drop policy if exists "teacher reads thread" on public.messages;
create policy "teacher reads thread" on public.messages for select to authenticated using (public.teaches_student(student_id));
drop policy if exists "teacher writes" on public.messages;
create policy "teacher writes" on public.messages for insert to authenticated
  with check (public.teaches_student(student_id) and sender_id = auth.uid() and from_staff = true and student_read = false and staff_read = true);

do $$ declare t text; begin
  foreach t in array array['announcements','events','library_items','challenges'] loop
    execute format('drop policy if exists "teacher reads classes" on public.%I', t);
    execute format('create policy "teacher reads classes" on public.%I for select to authenticated using (public.my_role() = ''teacher'' and (class_id is null or public.teaches_class(class_id)))', t);
    execute format('drop policy if exists "parent reads class content" on public.%I', t);
    execute format('create policy "parent reads class content" on public.%I for select to authenticated using (public.my_role() = ''parent'' and (class_id is null or exists (select 1 from public.parent_links pl join public.profiles p on p.id = pl.student_id where pl.parent_id = auth.uid() and p.class_id = %I.class_id)))', t, t);
    execute format('drop policy if exists "teacher writes content" on public.%I', t);
    execute format('create policy "teacher writes content" on public.%I for insert to authenticated with check (class_id is not null and public.teaches_class(class_id) and created_by = auth.uid())', t);
    execute format('drop policy if exists "teacher edits own content" on public.%I', t);
    execute format('create policy "teacher edits own content" on public.%I for update to authenticated using (created_by = auth.uid() and public.teaches_class(class_id)) with check (created_by = auth.uid() and public.teaches_class(class_id))', t);
    execute format('drop policy if exists "teacher deletes own content" on public.%I', t);
    execute format('create policy "teacher deletes own content" on public.%I for delete to authenticated using (created_by = auth.uid() and public.teaches_class(class_id))', t);
  end loop;
end $$;

drop policy if exists "teacher reads classes list" on public.classes;

-- ===== دوال الرسائل والحضور والاستيراد بنطاق المعلم =====
create or replace function public.mark_attendance(p_class bigint, p_day date, p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare r jsonb; n int := 0; sid uuid;
begin
  if not (public.my_role() in ('admin','moderator') or public.teaches_class(p_class)) then raise exception 'forbidden'; end if;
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

create or replace function public.mark_thread_read(p_student uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_student = auth.uid() then
    update public.messages set student_read = true where student_id = p_student and from_staff and not student_read;
  elsif public.my_role() in ('admin','moderator') or public.teaches_student(p_student) then
    update public.messages set staff_read = true where student_id = p_student and not from_staff and not staff_read;
  end if;
end $$;

drop function if exists public.thread_list();
create or replace function public.thread_list() returns table(student_id uuid, student_name text, last_body text, last_at timestamptz, unread bigint)
language sql stable security definer set search_path = public as $$
  select m.student_id, p.full_name, (array_agg(m.body order by m.created_at desc))[1], max(m.created_at),
         count(*) filter (where not m.from_staff and not m.staff_read)
  from public.messages m join public.profiles p on p.id = m.student_id
  where public.my_role() in ('admin','moderator') or public.teaches_student(m.student_id)
  group by m.student_id, p.full_name order by max(m.created_at) desc limit 200;
$$;
revoke all on function public.thread_list() from public, anon;
grant execute on function public.thread_list() to authenticated;

create or replace function public.my_unread_messages() returns int
language sql stable security definer set search_path = public as $$
  select case
    when public.my_role() in ('admin','moderator') then (select count(*) from public.messages where not from_staff and not staff_read)
    when public.my_role() = 'teacher' then (select count(*) from public.messages m where not m.from_staff and not m.staff_read and public.teaches_student(m.student_id))
    else (select count(*) from public.messages where student_id = auth.uid() and from_staff and not student_read) end::int;
$$;
revoke all on function public.my_unread_messages() from public, anon;
grant execute on function public.my_unread_messages() to authenticated;

create or replace function public.import_grades(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; i int := 0; ins int := 0; errs jsonb := '[]'::jsonb; sid uuid; sname text; sc numeric; mx numeric; subj text;
begin
  if public.my_role() not in ('admin', 'teacher') then raise exception 'forbidden'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'bad_input'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    i := i + 1;
    select id, full_name into sid, sname from public.profiles where lower(email) = lower(trim(coalesce(r->>'email', ''))) and role = 'student';
    if sid is null or (public.my_role() = 'teacher' and not public.teaches_student(sid)) then errs := errs || jsonb_build_object('row', i, 'reason', 'الطالب غير موجود أو ليس في فصولك'); continue; end if;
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

-- ===== الإشعارات في القاعدة =====
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null, title text not null, body text, page text,
  created_at timestamptz not null default now(), read_at timestamptz);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "own notifications" on public.notifications;
create policy "own notifications" on public.notifications for select to authenticated using (user_id = auth.uid());

create or replace function public.mark_notifications_read(p_ids bigint[] default null) returns void
language sql security definer set search_path = public as $$
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null and (p_ids is null or id = any(p_ids));
$$;
revoke all on function public.mark_notifications_read(bigint[]) from public, anon;
grant execute on function public.mark_notifications_read(bigint[]) to authenticated;

create or replace function public.notify(p_user uuid, p_kind text, p_title text, p_body text, p_page text) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, title, body, page) values (p_user, p_kind, left(p_title, 140), left(p_body, 300), p_page);
$$;
revoke all on function public.notify(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public.notify_staff_for(p_student uuid, p_kind text, p_title text, p_body text, p_page text) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, title, body, page)
  select distinct u.id, p_kind, left(p_title, 140), left(p_body, 300), p_page from public.profiles u
  where u.active and (u.role in ('admin', 'moderator')
     or (u.role = 'teacher' and exists (select 1 from public.teacher_classes tc join public.profiles s on s.class_id = tc.class_id where tc.teacher_id = u.id and s.id = p_student)));
$$;
revoke all on function public.notify_staff_for(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public.trg_notify_request() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.notify_staff_for(new.student_id, 'request', 'طلب إنجاز جديد بانتظار المراجعة', coalesce(new.student_name, '') || ': ' || new.title, 'الإدارة');
  elsif old.status = 'pending' and new.status in ('approved', 'rejected') then
    perform public.notify(new.student_id, case when new.status = 'approved' then 'success' else 'info' end,
      case when new.status = 'approved' then 'تم اعتماد إنجازك' else 'تم رفض طلب الإنجاز' end,
      new.title || coalesce(' — ملاحظة المراجع: ' || nullif(new.review_note, ''), ''), 'طلباتي');
  end if;
  return new;
end $$;
drop trigger if exists notify_request_ins on public.achievement_requests;
create trigger notify_request_ins after insert on public.achievement_requests for each row execute function public.trg_notify_request();
drop trigger if exists notify_request_upd on public.achievement_requests;
create trigger notify_request_upd after update of status on public.achievement_requests for each row when (old.status is distinct from new.status) execute function public.trg_notify_request();

create or replace function public.trg_notify_message() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.from_staff then perform public.notify(new.student_id, 'message', 'رسالة جديدة من ' || coalesce(new.sender_name, 'الإدارة'), new.body, 'الرسائل');
  else perform public.notify_staff_for(new.student_id, 'message', 'رسالة جديدة من ' || coalesce(new.sender_name, 'طالب'), new.body, 'الرسائل'); end if;
  return new;
end $$;
drop trigger if exists notify_message on public.messages;
create trigger notify_message after insert on public.messages for each row execute function public.trg_notify_message();

create or replace function public.trg_notify_content() returns trigger language plpgsql security definer set search_path = public as $$
declare k text := tg_table_name; ttl text; pg text; bdy text;
begin
  if k = 'announcements' then ttl := 'إعلان جديد: ' || new.title; pg := 'الإعلانات'; bdy := new.body;
  elsif k = 'events' then ttl := 'موعد جديد: ' || new.title; pg := 'التقويم'; bdy := new.details;
  else ttl := 'تحدٍّ جديد: ' || new.title; pg := 'التحديات'; bdy := new.description; end if;
  insert into public.notifications (user_id, kind, title, body, page)
  select p.id, 'announcement', left(ttl, 140), left(coalesce(bdy, ''), 200), pg
  from public.profiles p where p.role = 'student' and p.active and (new.class_id is null or p.class_id = new.class_id);
  return new;
end $$;
drop trigger if exists notify_announcement on public.announcements;
create trigger notify_announcement after insert on public.announcements for each row execute function public.trg_notify_content();
drop trigger if exists notify_event on public.events;
create trigger notify_event after insert on public.events for each row execute function public.trg_notify_content();
drop trigger if exists notify_challenge on public.challenges;
create trigger notify_challenge after insert on public.challenges for each row execute function public.trg_notify_content();

create or replace function public.trg_notify_completion() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'pending' and new.status in ('approved', 'rejected') then
    perform public.notify(new.student_id, case when new.status = 'approved' then 'success' else 'info' end,
      case when new.status = 'approved' then 'تم اعتماد إنجاز التحدي' else 'لم يُعتمد إنجاز التحدي' end,
      coalesce((select title from public.challenges where id = new.challenge_id), ''), 'التحديات');
  end if;
  return new;
end $$;
drop trigger if exists notify_completion on public.challenge_completions;
create trigger notify_completion after update of status on public.challenge_completions for each row when (old.status is distinct from new.status) execute function public.trg_notify_completion();

create or replace function public.trg_notify_frame() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify(new.user_id, 'award', 'برواز جديد في مجموعتك', 'فتحت برواز «' || new.frame_id || '». فعّله من ملفك الشخصي.', 'ملفي الشخصي');
  return new;
end $$;
drop trigger if exists notify_frame on public.user_frames;
create trigger notify_frame after insert on public.user_frames for each row execute function public.trg_notify_frame();

-- تذكير بالمواعيد القادمة (يُجدول كل ساعة بـ pg_cron، انظر docs/DEPLOY.md)
alter table public.events add column if not exists reminded_at timestamptz;
create or replace function public.send_event_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare e record; n int := 0;
begin
  for e in select * from public.events where reminded_at is null and starts_at > now() and starts_at <= now() + interval '24 hours' loop
    insert into public.notifications (user_id, kind, title, body, page)
    select p.id, 'reminder', 'تذكير: ' || e.title, 'غدًا أو اليوم: ' || to_char(e.starts_at at time zone 'Africa/Cairo', 'HH24:MI'), 'التقويم'
    from public.profiles p where p.role = 'student' and p.active and (e.class_id is null or p.class_id = e.class_id);
    update public.events set reminded_at = now() where id = e.id; n := n + 1;
  end loop;
  delete from public.notifications where created_at < now() - interval '90 days';
  return n;
end $$;
revoke all on function public.send_event_reminders() from public, anon, authenticated;

-- ===== إشعارات الجهاز (Push) =====
create table if not exists public.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique, p256dh text not null, auth text not null, created_at timestamptz default now());
alter table public.push_subscriptions enable row level security;
drop policy if exists "own push subs" on public.push_subscriptions;
create policy "own push subs" on public.push_subscriptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
alter table public.profiles add column if not exists email_notifications boolean not null default false;

-- ===== بنك الأسئلة =====
create table if not exists public.question_bank (
  id bigint generated always as identity primary key,
  subject text not null, q jsonb not null check (jsonb_typeof(q) = 'object' and q ? 'q' and q ? 'options' and q ? 'answer'),
  created_by uuid references public.profiles(id) on delete set null, created_at timestamptz default now());
alter table public.question_bank enable row level security;
drop policy if exists "admin question bank" on public.question_bank;
create policy "admin question bank" on public.question_bank for all to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

do $$ declare t text; begin
  foreach t in array array['notifications','teacher_classes','parent_links'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; when undefined_object then null; end;
  end loop;
end $$;

-- ===== مساعدات الواجهة =====
create or replace function public.my_parents() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('parent_id', p.id, 'name', p.full_name, 'email', p.email)), '[]'::jsonb)
  from public.parent_links pl join public.profiles p on p.id = pl.parent_id where pl.student_id = auth.uid();
$$;
revoke all on function public.my_parents() from public, anon;
grant execute on function public.my_parents() to authenticated;

create or replace function public.set_email_notifications(p_on boolean) returns void
language sql security definer set search_path = public as $$ update public.profiles set email_notifications = p_on where id = auth.uid(); $$;
revoke all on function public.set_email_notifications(boolean) from public, anon;
grant execute on function public.set_email_notifications(boolean) to authenticated;

create or replace function public.my_notification_prefs() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('email', coalesce((select email_notifications from public.profiles where id = auth.uid()), false),
                            'push_devices', (select count(*) from public.push_subscriptions where user_id = auth.uid()));
$$;
revoke all on function public.my_notification_prefs() from public, anon;
grant execute on function public.my_notification_prefs() to authenticated;
