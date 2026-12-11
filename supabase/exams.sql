-- شغّل هذا الملف مرة واحدة (بعد schema.sql و setup.sql): إدارة المواد والاختبارات للمدير
create table if not exists public.subjects (
  id bigint generated always as identity primary key,
  name text not null unique,
  created_at timestamptz default now()
);
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subject text not null,
  duration text not null default '10 دقائق',
  level text not null default 'متوسط',
  questions jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) > 0),
  created_by uuid references public.profiles(id),
  created_at timestamptz default now()
);
alter table public.subjects enable row level security;
alter table public.exams enable row level security;

drop policy if exists "signed-in read subjects" on public.subjects;
drop policy if exists "admin manage subjects" on public.subjects;
drop policy if exists "signed-in read exams" on public.exams;
drop policy if exists "admin manage exams" on public.exams;
create policy "signed-in read subjects" on public.subjects for select to authenticated using (true);
create policy "admin manage subjects" on public.subjects for all to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
create policy "signed-in read exams" on public.exams for select to authenticated using (true);
create policy "admin manage exams" on public.exams for all to authenticated using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

-- بيانات ابتدائية (الاختبارات والمواد التجريبية الحالية)
insert into public.subjects (name) values ('Data Structures'), ('Object-Oriented Programming'), ('Database Systems') on conflict (name) do nothing;
insert into public.exams (title, subject, duration, level, questions) select $t$أساسيات هياكل البيانات$t$, $t$Data Structures$t$, $t$10 دقائق$t$, $t$متوسط$t$, $q$[{"q": "أي بنية بيانات تعمل بمبدأ LIFO؟", "options": ["Queue", "Stack", "Tree", "Graph"], "answer": 1}, {"q": "ما التعقيد الزمني للوصول إلى عنصر بمؤشر في Array؟", "options": ["O(1)", "O(n)", "O(log n)", "O(n²)"], "answer": 0}, {"q": "أي بنية مناسبة لتنفيذ FIFO؟", "options": ["Stack", "Heap", "Queue", "Tree"], "answer": 2}]$q$::jsonb where not exists (select 1 from public.exams where title = $t$أساسيات هياكل البيانات$t$);
insert into public.exams (title, subject, duration, level, questions) select $t$مبادئ البرمجة كائنية التوجه$t$, $t$Object-Oriented Programming$t$, $t$10 دقائق$t$, $t$مبتدئ$t$, $q$[{"q": "ما المقصود بالتغليف Encapsulation؟", "options": ["إخفاء التفاصيل الداخلية وتنظيم الوصول للبيانات", "تكرار الكود", "حذف الكائنات", "ترتيب المصفوفة"], "answer": 0}, {"q": "أي مفهوم يسمح بإعادة تعريف سلوك الدالة في الصنف المشتق؟", "options": ["Compilation", "Overriding", "Indexing", "Iteration"], "answer": 1}, {"q": "ما الذي يُستخدم لإنشاء كائن من Class؟", "options": ["Loop", "Condition", "Constructor", "Array"], "answer": 2}]$q$::jsonb where not exists (select 1 from public.exams where title = $t$مبادئ البرمجة كائنية التوجه$t$);
insert into public.exams (title, subject, duration, level, questions) select $t$مدخل إلى قواعد البيانات$t$, $t$Database Systems$t$, $t$8 دقائق$t$, $t$مبتدئ$t$, $q$[{"q": "ما وظيفة المفتاح الأساسي Primary Key؟", "options": ["تكرار السجلات", "تمييز كل سجل بشكل فريد", "حذف الجدول", "تشفير قاعدة البيانات"], "answer": 1}, {"q": "أي أمر SQL يُستخدم لاسترجاع البيانات؟", "options": ["SELECT", "UPDATE", "DROP", "INSERT"], "answer": 0}, {"q": "ما الغرض الأساسي من Foreign Key؟", "options": ["تغيير اسم الجدول", "تحديد حجم الحقل", "ربط الجداول والحفاظ على التكامل المرجعي", "ترتيب النتائج"], "answer": 2}]$q$::jsonb where not exists (select 1 from public.exams where title = $t$مدخل إلى قواعد البيانات$t$);
