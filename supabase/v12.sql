-- v12: المتجر والعملات، الرسائل، التعليقات، المسابقات المباشرة، براويز جديدة. شغّله مرة واحدة بعد v11.sql.

-- ===== براويز جديدة + مصدر الشراء =====
alter table public.user_frames drop constraint if exists user_frames_frame_id_check;
alter table public.user_frames add constraint user_frames_frame_id_check check (frame_id in
  ('basic','neon','fire','ice','emerald','galaxy','royal','rainbow','champion','admin',
   'lightning','sunset','ocean','shadow','diamond','phoenix','dragon','cyber','storm','void'));
alter table public.user_frames drop constraint if exists user_frames_source_check;
alter table public.user_frames add constraint user_frames_source_check check (source in ('mission','exam','admin','shop'));

-- ===== العملات والمتجر =====
create table if not exists public.coin_grants (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount int not null, reason text not null, created_at timestamptz default now());
create table if not exists public.checkins (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null, primary key (user_id, day));
create table if not exists public.shop_items (
  id text primary key, kind text not null check (kind in ('frame','title')),
  name text not null, description text, cost int not null check (cost >= 0),
  frame_id text, sort int not null default 0, active boolean not null default true);
create table if not exists public.purchases (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id text not null references public.shop_items(id), cost int not null,
  created_at timestamptz default now(), unique (user_id, item_id));
alter table public.profiles add column if not exists equipped_title text;

alter table public.coin_grants enable row level security;
alter table public.checkins enable row level security;
alter table public.shop_items enable row level security;
alter table public.purchases enable row level security;
drop policy if exists "own or admin coin grants" on public.coin_grants;
create policy "own or admin coin grants" on public.coin_grants for select to authenticated using (user_id = auth.uid() or public.my_role() = 'admin');
drop policy if exists "admin grants coins" on public.coin_grants;
create policy "admin grants coins" on public.coin_grants for insert to authenticated with check (public.my_role() = 'admin');
drop policy if exists "own checkins" on public.checkins;
create policy "own checkins" on public.checkins for select to authenticated using (user_id = auth.uid());
drop policy if exists "read shop" on public.shop_items;
create policy "read shop" on public.shop_items for select to authenticated using (true);
drop policy if exists "admin shop" on public.shop_items;
create policy "admin shop" on public.shop_items for all to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
drop policy if exists "own purchases" on public.purchases;
create policy "own purchases" on public.purchases for select to authenticated using (user_id = auth.uid() or public.my_role() = 'admin');

create or replace function public.coin_balance(uid uuid) returns int
language sql stable security definer set search_path = public as $$
  select (
    coalesce((select count(*) from public.achievement_requests where student_id = uid and status = 'approved'), 0) * 50
    + coalesce((select sum(c.xp) from public.challenge_completions cc join public.challenges c on c.id = cc.challenge_id where cc.student_id = uid and cc.status = 'approved'), 0) / 2
    + coalesce((select count(*) from public.checkins where user_id = uid), 0) * 5
    + coalesce((select sum(amount) from public.coin_grants where user_id = uid), 0)
    - coalesce((select sum(cost) from public.purchases where user_id = uid), 0)
  )::int;
$$;
revoke all on function public.coin_balance(uuid) from public, anon, authenticated;

create or replace function public.checkin_streak(uid uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare d date; n int := 0;
begin
  d := current_date;
  if not exists (select 1 from public.checkins where user_id = uid and day = d) then d := d - 1; end if;
  while exists (select 1 from public.checkins where user_id = uid and day = d) loop n := n + 1; d := d - 1; end loop;
  return n;
end $$;
revoke all on function public.checkin_streak(uuid) from public, anon, authenticated;

create or replace function public.my_wallet() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('balance', public.coin_balance(auth.uid()), 'streak', public.checkin_streak(auth.uid()),
    'checked_today', exists (select 1 from public.checkins where user_id = auth.uid() and day = current_date),
    'purchased', coalesce((select jsonb_agg(item_id) from public.purchases where user_id = auth.uid()), '[]'::jsonb));
$$;
revoke all on function public.my_wallet() from public, anon;
grant execute on function public.my_wallet() to authenticated;

create or replace function public.daily_checkin() returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s int; bonus int := 0;
begin
  if uid is null then return jsonb_build_object('ok', false); end if;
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

create or replace function public.buy_item(p_item text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); it public.shop_items; bal int;
begin
  if uid is null or not public.is_active() then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  select * into it from public.shop_items where id = p_item and active;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if exists (select 1 from public.purchases where user_id = uid and item_id = p_item) then return jsonb_build_object('ok', false, 'error', 'owned'); end if;
  bal := public.coin_balance(uid);
  if bal < it.cost then return jsonb_build_object('ok', false, 'error', 'poor', 'balance', bal); end if;
  insert into public.purchases (user_id, item_id, cost) values (uid, p_item, it.cost);
  if it.kind = 'frame' and it.frame_id is not null then
    insert into public.user_frames (user_id, frame_id, source) values (uid, it.frame_id, 'shop') on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true, 'balance', public.coin_balance(uid));
end $$;
revoke all on function public.buy_item(text) from public, anon;
grant execute on function public.buy_item(text) to authenticated;

create or replace function public.equip_title(p_title text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if p_title is null or p_title = '' then update public.profiles set equipped_title = null where id = auth.uid(); return true; end if;
  if not exists (select 1 from public.purchases p join public.shop_items i on i.id = p.item_id where p.user_id = auth.uid() and i.kind = 'title' and i.name = p_title) then return false; end if;
  update public.profiles set equipped_title = p_title where id = auth.uid();
  return true;
end $$;
revoke all on function public.equip_title(text) from public, anon;
grant execute on function public.equip_title(text) to authenticated;

insert into public.shop_items (id, kind, name, description, cost, frame_id, sort) values
  ('frame-neon','frame','برواز النيون','سداسي مضيء',150,'neon',10),
  ('frame-emerald','frame','برواز الزمرد','إكليل أوراق وجوهرة',180,'emerald',11),
  ('frame-sunset','frame','برواز الغروب','شمس بأشعة متحركة',200,'sunset',12),
  ('frame-ocean','frame','برواز المحيط','أمواج وفقاعات',220,'ocean',13),
  ('frame-ice','frame','برواز الجليد','بلورات متجمدة',250,'ice',14),
  ('frame-fire','frame','برواز اللهب','ألسنة نار',300,'fire',15),
  ('frame-shadow','frame','برواز الظل','أشواك بنفسجية',400,'shadow',16),
  ('frame-lightning','frame','برواز البرق','صواعق متقطعة',450,'lightning',17),
  ('frame-galaxy','frame','برواز المجرة','مدارات وكواكب',600,'galaxy',18),
  ('frame-diamond','frame','برواز الألماس','مثمن لامع',700,'diamond',19),
  ('frame-cyber','frame','برواز السايبر','واجهة مستقبلية',600,'cyber',20),
  ('frame-storm','frame','برواز العاصفة','سحب وبرق ومطر',650,'storm',21),
  ('frame-royal','frame','البرواز الملكي','تاج وإكليل ذهبي',900,'royal',22),
  ('frame-dragon','frame','برواز التنين','قرون وحراشف ونفس ناري',1100,'dragon',23),
  ('frame-void','frame','برواز الفراغ','ثقب أسود يلتهم الضوء',1500,'void',24),
  ('title-diligent','title','المجتهد','لقب يظهر تحت اسمك',100,null,50),
  ('title-researcher','title','الباحث','لقب يظهر تحت اسمك',200,null,51),
  ('title-creator','title','المبدع','لقب يظهر تحت اسمك',300,null,52),
  ('title-leader','title','القائد','لقب يظهر تحت اسمك',500,null,53),
  ('title-legend','title','الأسطورة','لقب يظهر تحت اسمك',1200,null,54)
on conflict (id) do nothing;

-- ===== الرسائل بين الطالب والإدارة =====
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.profiles(id) on delete cascade,
  sender_id uuid not null references public.profiles(id),
  sender_name text, from_staff boolean not null default false,
  body text not null check (char_length(body) between 1 and 2000),
  student_read boolean not null default false, staff_read boolean not null default false,
  created_at timestamptz default now());
create index if not exists messages_student_idx on public.messages (student_id, created_at);
alter table public.messages enable row level security;
drop policy if exists "read own thread or staff" on public.messages;
create policy "read own thread or staff" on public.messages for select to authenticated
  using (student_id = auth.uid() or public.my_role() in ('admin','moderator'));
drop policy if exists "student writes own" on public.messages;
create policy "student writes own" on public.messages for insert to authenticated
  with check (student_id = auth.uid() and sender_id = auth.uid() and from_staff = false and staff_read = false and student_read = true);
drop policy if exists "staff writes" on public.messages;
create policy "staff writes" on public.messages for insert to authenticated
  with check (public.my_role() in ('admin','moderator') and sender_id = auth.uid() and from_staff = true and student_read = false and staff_read = true);

create or replace function public.mark_thread_read(p_student uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_student = auth.uid() then
    update public.messages set student_read = true where student_id = p_student and from_staff and not student_read;
  elsif public.my_role() in ('admin','moderator') then
    update public.messages set staff_read = true where student_id = p_student and not from_staff and not staff_read;
  end if;
end $$;
revoke all on function public.mark_thread_read(uuid) from public, anon;
grant execute on function public.mark_thread_read(uuid) to authenticated;

create or replace function public.thread_list() returns table(student_id uuid, student_name text, last_body text, last_at timestamptz, unread bigint)
language sql stable security definer set search_path = public as $$
  select m.student_id, p.full_name,
         (array_agg(m.body order by m.created_at desc))[1], max(m.created_at),
         count(*) filter (where not m.from_staff and not m.staff_read)
  from public.messages m join public.profiles p on p.id = m.student_id
  where public.my_role() in ('admin','moderator')
  group by m.student_id, p.full_name order by max(m.created_at) desc limit 200;
$$;
revoke all on function public.thread_list() from public, anon;
grant execute on function public.thread_list() to authenticated;

create or replace function public.my_unread_messages() returns int
language sql stable security definer set search_path = public as $$
  select case when public.my_role() in ('admin','moderator')
    then (select count(*) from public.messages where not from_staff and not staff_read)
    else (select count(*) from public.messages where student_id = auth.uid() and from_staff and not student_read) end::int;
$$;
revoke all on function public.my_unread_messages() from public, anon;
grant execute on function public.my_unread_messages() to authenticated;

-- ===== تعليقات على الإنجازات المعتمدة =====
create table if not exists public.achievement_comments (
  id bigint generated always as identity primary key,
  request_id bigint not null references public.achievement_requests(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  author_name text, body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz default now());
alter table public.achievement_comments enable row level security;
drop policy if exists "read comments on approved" on public.achievement_comments;
create policy "read comments on approved" on public.achievement_comments for select to authenticated
  using (exists (select 1 from public.achievement_requests r where r.id = request_id and r.status = 'approved'));
drop policy if exists "comment on approved" on public.achievement_comments;
create policy "comment on approved" on public.achievement_comments for insert to authenticated
  with check (author_id = auth.uid() and exists (select 1 from public.achievement_requests r where r.id = request_id and r.status = 'approved'));
drop policy if exists "delete own or admin comment" on public.achievement_comments;
create policy "delete own or admin comment" on public.achievement_comments for delete to authenticated
  using (author_id = auth.uid() or public.my_role() = 'admin');

-- ===== المسابقات المباشرة =====
create table if not exists public.contests (
  id bigint generated always as identity primary key,
  title text not null, exam_id uuid not null references public.exams(id) on delete cascade,
  status text not null default 'lobby' check (status in ('lobby','live','ended')),
  current_q int not null default 0, q_started_at timestamptz,
  q_seconds int not null default 20 check (q_seconds between 5 and 120),
  created_by uuid references public.profiles(id), created_at timestamptz default now());
create table if not exists public.contest_players (
  contest_id bigint not null references public.contests(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text, joined_at timestamptz default now(), primary key (contest_id, user_id));
create table if not exists public.contest_answers (
  contest_id bigint not null references public.contests(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  q_index int not null, choice int not null, correct boolean not null, points int not null,
  answered_at timestamptz default now(), primary key (contest_id, user_id, q_index));
alter table public.contests enable row level security;
alter table public.contest_players enable row level security;
alter table public.contest_answers enable row level security;
drop policy if exists "read contests" on public.contests;
create policy "read contests" on public.contests for select to authenticated using (true);
drop policy if exists "admin contests" on public.contests;
create policy "admin contests" on public.contests for all to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
drop policy if exists "read players" on public.contest_players;
create policy "read players" on public.contest_players for select to authenticated using (true);
drop policy if exists "own answers" on public.contest_answers;
create policy "own answers" on public.contest_answers for select to authenticated using (user_id = auth.uid() or public.my_role() = 'admin');

create or replace function public.contest_join(p_id bigint) returns boolean
language plpgsql security definer set search_path = public as $$
declare c public.contests;
begin
  if not public.is_active() then return false; end if;
  select * into c from public.contests where id = p_id;
  if not found or c.status = 'ended' then return false; end if;
  insert into public.contest_players (contest_id, user_id, name)
  select p_id, auth.uid(), full_name from public.profiles where id = auth.uid() on conflict do nothing;
  return true;
end $$;
revoke all on function public.contest_join(bigint) from public, anon;
grant execute on function public.contest_join(bigint) to authenticated;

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
    'seconds_left', left_s, 'q_seconds', c.q_seconds, 'question', q,
    'players', (select count(*) from public.contest_players where contest_id = p_id),
    'joined', joined, 'answered', mine.user_id is not null, 'my_choice', mine.choice, 'my_points', mine.points,
    'correct_index', case when c.status = 'live' and revealed then (e.questions -> c.current_q ->> 'answer')::int end);
end $$;
revoke all on function public.contest_state(bigint) from public, anon;
grant execute on function public.contest_state(bigint) to authenticated;

create or replace function public.contest_answer(p_id bigint, p_choice int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.contests; e public.exams; elapsed numeric; ans int; ok boolean; pts int := 0;
begin
  if not public.is_active() then return jsonb_build_object('ok', false, 'error', 'forbidden'); end if;
  select * into c from public.contests where id = p_id;
  if not found or c.status <> 'live' then return jsonb_build_object('ok', false, 'error', 'not_live'); end if;
  if not exists (select 1 from public.contest_players where contest_id = p_id and user_id = auth.uid()) then return jsonb_build_object('ok', false, 'error', 'not_joined'); end if;
  elapsed := extract(epoch from (now() - c.q_started_at));
  if elapsed > c.q_seconds + 1 then return jsonb_build_object('ok', false, 'error', 'late'); end if;
  select * into e from public.exams where id = c.exam_id;
  ans := (e.questions -> c.current_q ->> 'answer')::int;
  ok := p_choice = ans;
  if ok then pts := 500 + round(500 * greatest(0, 1 - elapsed / c.q_seconds))::int; end if;
  insert into public.contest_answers (contest_id, user_id, q_index, choice, correct, points)
  values (p_id, auth.uid(), c.current_q, p_choice, ok, pts) on conflict do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'already'); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.contest_answer(bigint, int) from public, anon;
grant execute on function public.contest_answer(bigint, int) to authenticated;

create or replace function public.contest_scores(p_id bigint) returns table(user_id uuid, name text, points bigint)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.name, coalesce(sum(a.points), 0)::bigint
  from public.contest_players p left join public.contest_answers a on a.contest_id = p.contest_id and a.user_id = p.user_id
  where p.contest_id = p_id group by p.user_id, p.name order by 3 desc, p.name limit 50;
$$;
revoke all on function public.contest_scores(bigint) from public, anon;
grant execute on function public.contest_scores(bigint) to authenticated;

create or replace function public.contest_finish(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare r record; i int := 0; rewards int[] := array[100, 60, 30];
begin
  update public.contests set status = 'ended' where id = p_id and status <> 'ended';
  if not found then return; end if;
  for r in select * from public.contest_scores(p_id) where points > 0 limit 3 loop
    i := i + 1;
    insert into public.coin_grants (user_id, amount, reason) values (r.user_id, rewards[i], 'contest-' || p_id || '-rank-' || i);
  end loop;
end $$;
revoke all on function public.contest_finish(bigint) from public, anon, authenticated;

create or replace function public.contest_start(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'forbidden'; end if;
  update public.contests set status = 'live', current_q = 0, q_started_at = now() where id = p_id and status = 'lobby';
end $$;
revoke all on function public.contest_start(bigint) from public, anon;
grant execute on function public.contest_start(bigint) to authenticated;

create or replace function public.contest_next(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare c public.contests; total int;
begin
  if public.my_role() is distinct from 'admin' then raise exception 'forbidden'; end if;
  select * into c from public.contests where id = p_id and status = 'live';
  if not found then return; end if;
  select jsonb_array_length(questions) into total from public.exams where id = c.exam_id;
  if c.current_q + 1 >= total then perform public.contest_finish(p_id);
  else update public.contests set current_q = current_q + 1, q_started_at = now() where id = p_id; end if;
end $$;
revoke all on function public.contest_next(bigint) from public, anon;
grant execute on function public.contest_next(bigint) to authenticated;

create or replace function public.contest_end(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'forbidden'; end if;
  perform public.contest_finish(p_id);
end $$;
revoke all on function public.contest_end(bigint) from public, anon;
grant execute on function public.contest_end(bigint) to authenticated;

-- ===== ملفات: أعمدة المرفقات =====
alter table public.library_items add column if not exists file_path text;
alter table public.library_items add column if not exists file_name text;
alter table public.library_items alter column url drop not null;
alter table public.library_items drop constraint if exists library_items_url_check;
alter table public.library_items add constraint library_items_url_check check (url is null or url ~* '^https?://');
alter table public.library_items drop constraint if exists library_items_source_check;
alter table public.library_items add constraint library_items_source_check check (url is not null or file_path is not null);
alter table public.achievement_requests add column if not exists attachment_path text;
alter table public.achievement_requests add column if not exists attachment_name text;

-- تحديث لحظي
do $$ declare t text; begin
  foreach t in array array['messages','contests','contest_players','contest_answers','coin_grants','purchases','achievement_comments','checkins'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; when undefined_object then null; end;
  end loop;
end $$;
