# إشعارات خارج الموقع (Push + إيميل) — اختيارية
الإشعارات داخل الموقع تعمل مباشرة بعد `v15.sql`. هذه الخطوات لإشعارات الجهاز والبريد. **كود الدالة لم يُجرَّب على خدمة Push حقيقية**، جرّبها بحساب واحد أولًا.

1. توليد المفاتيح: `npx web-push generate-vapid-keys`.
2. في Vercel أضف `VITE_VAPID_PUBLIC_KEY` (المفتاح العام) وأعد النشر.
3. انشر الدالة: `supabase functions deploy notify --no-verify-jwt`.
4. الأسرار: `supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@school.edu WEBHOOK_SECRET=كلمة-سرية` (واختياريًا `RESEND_API_KEY` و`MAIL_FROM` للبريد).
5. Database → Webhooks → إنشاء Webhook على جدول `notifications` (INSERT) يستدعي رابط الدالة، وأضف Header: `x-webhook-secret` بنفس القيمة.
6. تذكير المواعيد كل ساعة: من SQL Editor شغّل `create extension if not exists pg_cron;` ثم `select cron.schedule('event-reminders', '0 * * * *', 'select public.send_event_reminders()');`.
7. على iPhone: يعمل فقط بعد «إضافة إلى الشاشة الرئيسية» (iOS 16.4+).
