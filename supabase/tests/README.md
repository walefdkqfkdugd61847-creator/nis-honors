# اختبارات SQL
تشغّل ملفات SQL كلها على Postgres حقيقي محلي (بدون Supabase) وتختبر الصلاحيات (RLS) والدوال.

```
pip install pgserver
python supabase/tests/run_sql_tests.py   # يُنشئ قاعدة مؤقتة ويشغّل كل الملفات
python supabase/tests/behaviour_tests.py # اختبارات السلوك والصلاحيات (شغّلها فور الأولى، في نفس العملية التالية)
```
ملاحظة: `storage.sql` لا يُشغَّل هنا لأنه يعتمد على مخطط Storage الخاص بـ Supabase.
