// Supabase Edge Function: التقرير الأسبوعي لأولياء الأمور بالبريد. المنطق في core.ts (مُختبر)؛ الإرسال عبر Resend.
// الإعداد في docs/NOTIFICATIONS.md. لم يُجرَّب إرسال فعلي.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handleReport } from './core.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('forbidden', { status: 403 });
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) return new Response('RESEND_API_KEY missing', { status: 500 });
  const out = await handleReport({
    targets: async () => (await db.rpc('weekly_report_targets')).data ?? [],
    summary: async (id) => (await db.rpc('week_summary_internal', { p_student: id })).data ?? null,
    send: async (m) => (await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: Deno.env.get('MAIL_FROM') ?? 'NIS HONORS <onboarding@resend.dev>', to: [m.to], subject: m.subject, html: m.html }) })).ok,
  });
  return new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json' } });
});
