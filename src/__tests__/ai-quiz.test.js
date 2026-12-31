import { describe, it, expect, vi } from 'vitest';
import { parseQuiz, handleAsk, QUIZ_PROMPT } from '../../supabase/functions/ask-ai/core.ts';
import { handleReport, buildEmail, esc } from '../../supabase/functions/weekly-report/core.ts';

const good = { q: 'ما عاصمة مصر؟', options: ['القاهرة', 'الجيزة', 'الإسكندرية', 'أسوان'], answer: 0 };
describe('parseQuiz', () => {
  it('extracts a valid array even with surrounding text/markdown', () => { expect(parseQuiz('```json\n' + JSON.stringify([good]) + '\n```')).toEqual([good]); });
  it('drops malformed items (3 options, duplicates, bad answer, empty)', () => {
    const bad = [{ ...good, options: ['a', 'b', 'c'] }, { ...good, options: ['a', 'a', 'b', 'c'] }, { ...good, answer: 4 }, { ...good, q: '  ' }, { ...good, answer: '1' }, null];
    expect(parseQuiz(JSON.stringify([...bad, good]))).toEqual([good]);
  });
  it('returns [] for non-JSON and respects max', () => { expect(parseQuiz('hello')).toEqual([]); expect(parseQuiz(JSON.stringify(Array(15).fill(good)), 4)).toHaveLength(4); });
});
describe('quiz mode in handleAsk', () => {
  const mk = over => ({ beginAi: vi.fn().mockResolvedValue({ ok: true, remaining: 5, limit: 60 }), callModel: vi.fn().mockResolvedValue({ text: JSON.stringify([good]) }), saveMessages: vi.fn(), model: 'm', ...over });
  const body = { mode: 'quiz', messages: [{ role: 'user', content: 'الدرس: ...' }] };
  it('uses the quiz prompt, asks the gate for quiz mode, returns questions, saves no chat history', async () => {
    const d = mk(); const r = await handleAsk({ hasAuth: true, body }, d);
    expect(d.beginAi).toHaveBeenCalledWith('quiz'); expect(d.callModel.mock.calls[0][0]).toMatchObject({ system: QUIZ_PROMPT, max_tokens: 2200 });
    expect(r).toEqual({ status: 200, json: { questions: [good], remaining: 5, limit: 60 } }); expect(d.saveMessages).not.toHaveBeenCalled();
  });
  it('maps a student attempt to 403 without calling the model', async () => {
    const d = mk({ beginAi: vi.fn().mockResolvedValue({ ok: false, error: 'forbidden' }) });
    expect((await handleAsk({ hasAuth: true, body }, d)).status).toBe(403); expect(d.callModel).not.toHaveBeenCalled();
  });
  it('502 when the model returns unusable JSON', async () => { expect((await handleAsk({ hasAuth: true, body }, mk({ callModel: vi.fn().mockResolvedValue({ text: 'sorry' }) }))).status).toBe(502); });
});
describe('weekly report', () => {
  const sum = id => ({ student: id === 'k1' ? 'سارة' : 'عمر', grades: [{ subject: 'Math', score: 9, max: 10 }], attendance: { present: 4, late: 1, absent: 0, excused: 0 }, approved: 1, homework_graded: [], homework_due: 2 });
  it('escapes html', () => { expect(esc('<b>"x"</b>')).toBe('&lt;b&gt;&quot;x&quot;&lt;/b&gt;'); expect(buildEmail('<x>', [sum('k1')]).html).not.toContain('<x>'); });
  it('sends one combined email per parent and counts failures', async () => {
    const send = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const out = await handleReport({ targets: async () => [{ parent_email: 'a@x.com', parent_name: 'أ', student_id: 'k1' }, { parent_email: 'a@x.com', parent_name: 'أ', student_id: 'k2' }, { parent_email: 'b@x.com', parent_name: 'ب', student_id: 'k1' }], summary: async id => sum(id), send });
    expect(out).toEqual({ sent: 1, failed: 1 }); expect(send.mock.calls[0][0].html).toContain('سارة'); expect(send.mock.calls[0][0].html).toContain('عمر');
  });
  it('skips parents whose children have no data', async () => { const send = vi.fn(); expect(await handleReport({ targets: async () => [{ parent_email: 'a@x.com', parent_name: 'أ', student_id: 'k1' }], summary: async () => null, send })).toEqual({ sent: 0, failed: 0 }); expect(send).not.toHaveBeenCalled(); });
});
