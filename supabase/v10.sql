-- v10: براويز جديدة + تحقق الشهادات (QR) + دليل الطلاب الحقيقي. شغّله مرة واحدة بعد الملفات السابقة.

-- ===== 1) البراويز الجديدة =====
alter table public.user_frames drop constraint if exists user_frames_frame_id_check;
alter table public.user_frames add constraint user_frames_frame_id_check check (frame_id in
  ('basic','neon','fire','ice','emerald','galaxy','royal','rainbow','champion','admin',
   'lightning','sunset','ocean','shadow','diamond','phoenix'));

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
    ('neon', ach >= 1), ('sunset', ach >= 2), ('fire', ach >= 3), ('lightning', ach >= 5),
    ('emerald', chal >= 1), ('ocean', chal >= 2), ('ice', chal >= 3),
    ('shadow', gcount >= 8), ('galaxy', xp >= 1000), ('diamond', xp >= 2000),
    ('royal', gcount >= 3 and gavg >= 90), ('rainbow', xp >= 3000), ('phoenix', xp >= 5000 and ach >= 10)
  ) as f(id, ok) where f.ok on conflict do nothing;
end $$;

-- ===== 2) رمز تحقق الشهادات =====
alter table public.achievement_requests add column if not exists cert_code text;
update public.achievement_requests set cert_code = upper(substr(md5(random()::text || id::text || clock_timestamp()::text), 1, 10)) where cert_code is null;
alter table public.achievement_requests alter column cert_code set default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10));
create unique index if not exists achievement_requests_cert_code_key on public.achievement_requests (cert_code);

create or replace function public.verify_certificate(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('student', r.student_name, 'achievement', r.title, 'category', r.category,
                          'date', coalesce(r.reviewed_at, r.created_at))
                   from public.achievement_requests r
                   where r.cert_code = upper(trim(p_code)) and r.status = 'approved' limit 1), 'null'::jsonb);
$$;
revoke all on function public.verify_certificate(text) from public;
grant execute on function public.verify_certificate(text) to anon, authenticated;

-- ===== 3) دليل الطلاب الحقيقي =====
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists student_code text;
alter table public.profiles add column if not exists active boolean not null default true;
update public.profiles p set email = u.email from auth.users u where u.id = p.id and p.email is null;
create unique index if not exists profiles_student_code_key on public.profiles (student_code) where student_code is not null;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, role, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), 'student', new.email)
  on conflict (id) do nothing;
  return new;
end $$;

drop policy if exists "admin updates profiles" on public.profiles;
create policy "admin updates profiles" on public.profiles for update to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

create or replace function public.assign_student_codes() returns int
language plpgsql security definer set search_path = public as $$
declare n int; r record; c int := 0;
begin
  if public.my_role() is distinct from 'admin' then raise exception 'forbidden'; end if;
  select coalesce(max(substring(student_code from 5)::int), 0) into n from public.profiles where student_code ~ '^NIS-[0-9]+$';
  for r in select id from public.profiles where role = 'student' and student_code is null order by created_at loop
    n := n + 1;
    update public.profiles set student_code = 'NIS-' || lpad(n::text, 3, '0') where id = r.id;
    c := c + 1;
  end loop;
  return c;
end $$;
revoke all on function public.assign_student_codes() from public, anon;
grant execute on function public.assign_student_codes() to authenticated;

-- إيقاف الطالب: يمنع قراءة/كتابة بياناته الأساسية (سياسات صارمة)
create or replace function public.is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select p.active or p.role in ('admin','moderator') from public.profiles p where p.id = auth.uid()), true);
$$;
do $$ declare t text; begin
  foreach t in array array['achievement_requests','grades','challenge_completions','exam_results','user_frames'] loop
    execute format('drop policy if exists "active only" on public.%I', t);
    execute format('create policy "active only" on public.%I as restrictive for all to authenticated using (public.is_active()) with check (public.is_active())', t);
  end loop;
end $$;
