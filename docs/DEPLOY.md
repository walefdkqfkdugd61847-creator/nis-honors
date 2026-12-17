# النشر والتشغيل
## Vercel
ارفع المستودع على GitHub ثم اربطه بـ Vercel (Vite تلقائيًا). متغيرات اختيارية: `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY`, `VITE_TURNSTILE_SITEKEY`.

## الإيميل (مهم)
خدمة Supabase المجانية تبعت عددًا قليلًا من الرسائل في الساعة. للإنتاج: Authentication ← SMTP Settings وأدخل مزوّد SMTP (Resend / Brevo / SendGrid).

## الحماية من التسجيل الوهمي
1. قيّد الدومينات من لوحة التحكم ← «دومينات التسجيل المسموحة» (أضف دومين المدرسة).
2. CAPTCHA: أنشئ Turnstile في Cloudflare، فعّله في Supabase (Authentication ← Attack Protection)، وضع `VITE_TURNSTILE_SITEKEY` في Vercel.

## نسخ احتياطي
زر «تنزيل نسخة احتياطية» في لوحة التحكم أسبوعيًا، والملفات المرفوعة (Storage) تُنسخ يدويًا من لوحة Supabase.

## مراقبة الأخطاء
أخطاء المتصفح تُسجَّل تلقائيًا وتظهر في لوحة التحكم. لمراقبة أقوى يمكن إضافة Sentry لاحقًا.
