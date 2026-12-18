// Supabase Edge Function: يرسل Web Push (وإيميل اختياري) عند إضافة صف في notifications.
// الإعداد في docs/NOTIFICATIONS.md. هذا الكود لم يُجرَّب على خدمة Push حقيقية.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const url = Deno.env.get('SUPABASE_URL')!;
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const secret = Deno.env.get('WEBHOOK_SECRET') ?? '';
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com', Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);
const db = createClient(url, key, { auth: { persistSession: false } });

Deno.serve(async (req) => {
  if (secret && req.headers.get('x-webhook-secret') !== secret) return new Response('forbidden', { status: 403 });
  const payload = await req.json().catch(() => null);
  const n = payload?.record;
  if (!n?.user_id) return new Response('ignored');

  const { data: subs } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', n.user_id);
  const body = JSON.stringify({ title: n.title, body: n.body ?? '', page: n.page ?? '', tag: `n-${n.id}` });
  for (const s of subs ?? []) {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body); }
    catch (e) { if (e?.statusCode === 404 || e?.statusCode === 410) await db.from('push_subscriptions').delete().eq('id', s.id); }
  }

  const resend = Deno.env.get('RESEND_API_KEY');
  if (resend) {
    const { data: p } = await db.from('profiles').select('email, email_notifications').eq('id', n.user_id).maybeSingle();
    if (p?.email && p.email_notifications) {
      await fetch('https://api.resend.com/emails', {
        method: 'POST', headers: { Authorization: `Bearer ${resend}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: Deno.env.get('MAIL_FROM') ?? 'NIS HONORS <onboarding@resend.dev>', to: [p.email], subject: n.title, html: `<div dir="rtl" style="font-family:sans-serif"><h3>${n.title}</h3><p>${n.body ?? ''}</p></div>` }),
      });
    }
  }
  return new Response('ok');
});
