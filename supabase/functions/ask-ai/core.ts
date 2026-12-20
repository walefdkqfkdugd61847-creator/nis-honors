// Pure logic of the AI tutor endpoint (no Deno globals) so it can be unit-tested with mocks.
export const MAX_MSG = 1500;
export const MAX_HISTORY = 10;
export const MAX_TOTAL = 8000;
export type Msg = { role: 'user' | 'assistant'; content: string };

export const SYSTEM_PROMPT = `أنت «مساعد NIS»، مدرّس خصوصي ودود لطلاب المدارس.
- أجب بالعربية المبسطة، وإن كتب الطالب بالعامية فأجبه بنفس بساطته، وبلغة أخرى إن طلب ذلك.
- اشرح خطوة بخطوة وبأمثلة قصيرة. عند سؤال عن واجب أو مسألة فاعرض طريقة التفكير والحل وشجّع الطالب على المحاولة بنفسه، ولا تكتفِ بالجواب النهائي المجرّد.
- اجعل الإجابة مختصرة (أقل من 250 كلمة) واستخدم قوائم نقطية أو مرقّمة عند الحاجة.
- إن لم تكن متأكدًا فاعترف بذلك ولا تخترع معلومات أو مصادر.
- لا تُنتج محتوى غير لائق أو مؤذيًا أو عنيفًا، ولا تطلب من الطالب بياناته الشخصية أو كلمات مروره.
- إن كان السؤال خارج الدراسة والتعلّم فأعد توجيه الطالب بلطف إلى ما يمكنك مساعدته فيه.
- إن بدا الطالب في ضيق نفسي شديد فاطلب منه بلطف أن يحدّث شخصًا بالغًا يثق به أو المرشد المدرسي.`;

export function cleanHistory(raw: unknown): Msg[] {
  if (!Array.isArray(raw)) return [];
  const out: Msg[] = [];
  for (const m of raw.slice(-MAX_HISTORY)) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string') continue;
    const content = m.content.trim().slice(0, MAX_MSG);
    if (!content) continue;
    if (out.length && out[out.length - 1].role === m.role) out[out.length - 1].content = content; else out.push({ role: m.role, content });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  let total = out.reduce((n, m) => n + m.content.length, 0);
  while (out.length > 1 && total > MAX_TOTAL) { total -= out[0].content.length; out.shift(); while (out.length && out[0].role !== 'user') { total -= out[0].content.length; out.shift(); } }
  return out;
}

export function buildAnthropicBody(history: Msg[], model: string) {
  return { model, max_tokens: 900, system: SYSTEM_PROMPT, messages: history };
}

export type Deps = {
  beginAi: () => Promise<{ ok: boolean; error?: string; remaining?: number; limit?: number }>;
  callModel: (body: ReturnType<typeof buildAnthropicBody>) => Promise<{ text?: string; error?: string }>;
  saveMessages: (userText: string, assistantText: string) => Promise<void>;
  model: string;
};

export async function handleAsk(input: { hasAuth: boolean; body: any }, deps: Deps): Promise<{ status: number; json: Record<string, unknown> }> {
  if (!input.hasAuth) return { status: 401, json: { error: 'unauthorized' } };
  const history = cleanHistory(input.body?.messages);
  const last = history[history.length - 1];
  if (!last || last.role !== 'user') return { status: 400, json: { error: 'bad_request' } };
  const gate = await deps.beginAi();
  if (!gate.ok) {
    const map: Record<string, number> = { limit: 429, disabled: 503, forbidden: 403 };
    return { status: map[gate.error ?? ''] ?? 403, json: { error: gate.error ?? 'forbidden', limit: gate.limit } };
  }
  const res = await deps.callModel(buildAnthropicBody(history, deps.model));
  if (res.error || !res.text) return { status: 502, json: { error: 'model_error' } };
  try { await deps.saveMessages(last.content, res.text); } catch { /* history is best-effort */ }
  return { status: 200, json: { reply: res.text, remaining: gate.remaining, limit: gate.limit } };
}
