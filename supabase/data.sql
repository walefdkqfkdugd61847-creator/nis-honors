-- v6: نقل الدرجات وطلبات الإنجاز للقاعدة. شغّله مرة واحدة بعد الملفات السابقة.
alter table public.grades add column if not exists student_name text;
alter table public.achievement_requests add column if not exists student_name text;
alter table public.achievement_requests add column if not exists student_email text;

drop policy if exists "student submits request" on public.achievement_requests;
create policy "student submits request" on public.achievement_requests for insert to authenticated
  with check (student_id = auth.uid() and status = 'pending');
drop policy if exists "approved visible to all" on public.achievement_requests;
create policy "approved visible to all" on public.achievement_requests for select to authenticated using (status = 'approved');

-- لوحة الشرف: متوسط الدرجات وعدد الإنجازات المعتمدة بدون كشف درجات الطلاب الفردية
create or replace function public.leaderboard()
returns table(student_name text, avg numeric, approved_count bigint)
language sql stable security definer set search_path = public as $$
  select p.full_name,
         round(avg(g.score / g.max_score * 100)::numeric, 1),
         (select count(*) from public.achievement_requests r where r.student_id = p.id and r.status = 'approved')
  from public.profiles p join public.grades g on g.student_id = p.id
  where p.role = 'student'
  group by p.id, p.full_name
  order by 2 desc
  limit 100;
$$;
revoke all on function public.leaderboard() from public, anon;
grant execute on function public.leaderboard() to authenticated;

-- المشرف يحتاج قراءة قائمة الطلاب لعرض أسمائهم في المراجعة (اسم الطالب مخزّن في الطلب نفسه لذلك لا حاجة لسياسة إضافية)
