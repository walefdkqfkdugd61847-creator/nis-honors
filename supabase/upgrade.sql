-- v9: إخفاء إجابات الاختبارات + تحديث لحظي. شغّله مرة واحدة بعد الملفات السابقة.

-- 1) الطلاب لا يقرؤون جدول الاختبارات مباشرة (فيه الإجابات الصحيحة)
drop policy if exists "signed-in read exams" on public.exams;

create or replace function public.list_exams()
returns table(id uuid, title text, subject text, duration text, level text, questions jsonb, prize_frame text, prize_min int)
language sql stable security definer set search_path = public as $$
  select e.id, e.title, e.subject, e.duration, e.level,
         coalesce((select jsonb_agg(t.q - 'answer' order by t.ord) from jsonb_array_elements(e.questions) with ordinality as t(q, ord)), '[]'::jsonb),
         e.prize_frame, e.prize_min
  from public.exams e order by e.created_at;
$$;
revoke all on function public.list_exams() from public, anon;
grant execute on function public.list_exams() to authenticated;

-- 2) تحديث لحظي (Realtime) للجداول الرئيسية
do $$ declare t text; begin
  foreach t in array array['achievement_requests','announcements','events','library_items','challenges','challenge_completions','grades','user_frames'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; when undefined_object then null; end;
  end loop;
end $$;
