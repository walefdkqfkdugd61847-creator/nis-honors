import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { cleanHistory, buildAnthropicBody, handleAsk, MAX_MSG, SYSTEM_PROMPT } from '../../supabase/functions/ask-ai/core.ts';
import { renderMd } from '../mdLite.jsx';

const okGate = () => Promise.resolve({ ok: true, remaining: 7, limit: 20 });
const mk = over => ({ beginAi: okGate, callModel: vi.fn().mockResolvedValue({ text: 'مرحبًا' }), saveMessages: vi.fn().mockResolvedValue(), model: 'claude-haiku-5-5', ...over });

describe('cleanHistory', () => {
  it('rejects non-arrays and bad roles', () => { expect(cleanHistory('x')).toEqual([]); expect(cleanHistory([{ role: 'system', content: 'x' }, { role: 'user' }])).toEqual([]); });
  it('drops leading assistant messages and merges duplicates', () => {
    const h = cleanHistory([{ role: 'assistant', content: 'a' }, { role: 'user', content: 'q1' }, { role: 'user', content: 'q2' }, { role: 'assistant', content: 'r' }]);
    expect(h).toEqual([{ role: 'user', content: 'q2' }, { role: 'assistant', content: 'r' }]);
  });
  it('trims long messages and keeps only the latest 10', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'x'.repeat(5000) }));
    const h = cleanHistory(many); expect(h.length).toBeLessThanOrEqual(10); expect(h.every(m => m.content.length <= MAX_MSG)).toBe(true); expect(h[0].role).toBe('user');
  });
});

describe('handleAsk', () => {
  it('requires auth and a final user message', async () => {
    expect((await handleAsk({ hasAuth: false, body: {} }, mk())).status).toBe(401);
    expect((await handleAsk({ hasAuth: true, body: { messages: [{ role: 'assistant', content: 'x' }] } }, mk())).status).toBe(400);
  });
  it('sends the right body to the model and returns reply + remaining', async () => {
    const d = mk(); const r = await handleAsk({ hasAuth: true, body: { messages: [{ role: 'user', content: 'ما هو الجذر التربيعي؟' }] } }, d);
    expect(r).toEqual({ status: 200, json: { reply: 'مرحبًا', remaining: 7, limit: 20 } });
    const body = d.callModel.mock.calls[0][0];
    expect(body).toMatchObject({ model: 'claude-haiku-5-5', max_tokens: 900, system: SYSTEM_PROMPT, messages: [{ role: 'user', content: 'ما هو الجذر التربيعي؟' }] });
    expect(d.saveMessages).toHaveBeenCalledWith('ما هو الجذر التربيعي؟', 'مرحبًا');
  });
  it('maps quota/disabled/forbidden to HTTP codes and never calls the model', async () => {
    for (const [error, status] of [['limit', 429], ['disabled', 503], ['forbidden', 403]]) {
      const d = mk({ beginAi: () => Promise.resolve({ ok: false, error, limit: 20 }) });
      expect((await handleAsk({ hasAuth: true, body: { messages: [{ role: 'user', content: 'hi' }] } }, d)).status).toBe(status);
      expect(d.callModel).not.toHaveBeenCalled();
    }
  });
  it('returns 502 on model failure and survives a history-save failure', async () => {
    expect((await handleAsk({ hasAuth: true, body: { messages: [{ role: 'user', content: 'hi' }] } }, mk({ callModel: () => Promise.resolve({ error: 'status 500' }) }))).status).toBe(502);
    expect((await handleAsk({ hasAuth: true, body: { messages: [{ role: 'user', content: 'hi' }] } }, mk({ saveMessages: () => Promise.reject(new Error('db')) }))).status).toBe(200);
  });
  it('builds a system prompt in Arabic for the tutor', () => { expect(buildAnthropicBody([{ role: 'user', content: 'x' }], 'm').system).toContain('مساعد NIS'); });
});

describe('renderMd', () => {
  it('renders bold, lists and escapes html', () => {
    const html = renderToStaticMarkup(<div>{renderMd('**مهم**\n- أ\n- ب\n1. واحد\n<script>alert(1)</script>')}</div>);
    expect(html).toContain('<strong>مهم</strong>'); expect(html).toContain('<ul><li>أ</li><li>ب</li></ul>'); expect(html).toContain('<ol><li>واحد</li></ol>');
    expect(html).not.toContain('<script>'); expect(html).toContain('&lt;script&gt;');
  });
});
