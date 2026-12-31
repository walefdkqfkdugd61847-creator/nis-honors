// Supabase Edge Function: المساعد الذكي. المفتاح يبقى في الخادم ولا يصل للمتصفح.
// الإعداد في docs/AI.md. المنطق في core.ts (مُختبر)، وهذا الملف يربطه بـ Supabase وAnthropic فقط.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handleAsk } from './core.ts';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'method' });
  const auth = req.headers.get('Authorization') ?? '';
  const url = Deno.env.get('SUPABASE_URL')!;
  const user = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const body = await req.json().catch(() => null);
  const { data: me } = await user.auth.getUser();
  if (!me?.user) return json(401, { error: 'unauthorized' });

  const out = await handleAsk({ hasAuth: true, body }, {
    model: Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-haiku-5-5',
    beginAi: async (mode) => { const { data, error } = await user.rpc('ai_begin', { p_mode: mode }); return error || !data ? { ok: false, error: 'forbidden' } : data; },
    callModel: async (b) => {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', headers: { 'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify(b) });
      if (!r.ok) return { error: `status ${r.status}` };
      const j = await r.json();
      const text = (j.content ?? []).filter((c: { type: string }) => c.type === 'text').map((c: { text: string }) => c.text).join('\n').trim();
      return text ? { text } : { error: 'empty' };
    },
    saveMessages: async (u, a) => { await admin.from('ai_messages').insert([{ user_id: me.user.id, role: 'user', content: u }, { user_id: me.user.id, role: 'assistant', content: a }]); },
  });
  return json(out.status, out.json);
});
