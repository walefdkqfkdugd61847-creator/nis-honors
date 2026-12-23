import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, Trash2, Sparkles } from 'lucide-react';
import { askAi, aiStatus, aiClear, aiHistory } from '../api';
import { renderMd } from '../mdLite';

const CHIPS = ['اشرح لي قانون نيوتن الثاني ببساطة', 'ضع لي خطة مذاكرة لـ 3 أيام قبل الاختبار', 'كيف أحل معادلة من الدرجة الثانية؟', 'لخّص لي درس الخلية في نقاط'];
const ERR = { limit: 'وصلت للحد اليومي من الأسئلة. عُد غدًا.', disabled: 'المساعد متوقف حاليًا من الإدارة.', forbidden: 'حسابك غير مفعّل.', net: 'تعذر الاتصال بالمساعد. ربما لم تنشر الإدارة الخدمة بعد (docs/AI.md).', model_error: 'تعذر الحصول على رد الآن. حاول بعد قليل.', unauthorized: 'سجّل الدخول من جديد.' };

export function AIPage({ user }) {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [status, setStatus] = useState(null);
  const end = useRef(null);
  useEffect(() => { aiHistory().then(setMsgs); aiStatus().then(setStatus); }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length, busy]);
  const send = async (q) => {
    const content = (q ?? text).trim();
    if (!content || busy) return;
    setErr(''); setText(''); setBusy(true);
    const next = [...msgs, { role: 'user', content }];
    setMsgs(next);
    const r = await askAi(next.slice(-10));
    setBusy(false);
    if (r.error) { setErr(ERR[r.error] || ERR.net); return; }
    setMsgs([...next, { role: 'assistant', content: r.reply }]);
    setStatus(s => ({ ...(s || {}), limit: r.limit ?? s?.limit, used: (r.limit ?? 0) - (r.remaining ?? 0) }));
  };
  const clear = async () => { if (!window.confirm('مسح كل محادثتك مع المساعد؟')) return; await aiClear(); setMsgs([]); };
  const left = status ? Math.max(0, status.limit - status.used) : null;
  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><Sparkles size={13}/> AI TUTOR</span><h1>المساعد الذكي</h1><p>مدرّس خصوصي يشرح لك الدروس ويساعدك تفهم المسائل خطوة بخطوة.</p></div><div className="achievements-heading-icon"><Bot size={36}/></div></div>
    {status && !status.enabled && <div className="auth-error">المساعد متوقف حاليًا من الإدارة.</div>}
    <section className="chat ai-chat">
      <header className="chat-head"><b>اسألني عن أي درس</b><span className="ai-quota">{left === null ? '' : `متبقي اليوم: ${left}`}</span>{msgs.length > 0 && <button type="button" onClick={clear} aria-label="مسح المحادثة"><Trash2 size={16}/></button>}</header>
      <div className="chat-body">
        {!msgs.length && <div className="ai-welcome"><Bot size={34}/><p>أهلًا {user.name}! جرّب أحد هذه الأسئلة:</p><div className="ai-chips">{CHIPS.map(c => <button key={c} type="button" onClick={() => send(c)}>{c}</button>)}</div></div>}
        {msgs.map((m, i) => <div key={i} className={`chat-msg ${m.role === 'user' ? 'mine' : 'theirs'} ${m.role === 'assistant' ? 'ai-reply' : ''}`}>{m.role === 'assistant' ? renderMd(m.content) : <p>{m.content}</p>}</div>)}
        {busy && <div className="chat-msg theirs ai-typing" aria-label="المساعد يكتب"><i/><i/><i/></div>}
        <div ref={end}/>
      </div>
      {err && <div className="auth-error">{err}</div>}
      <form className="chat-form" onSubmit={e => { e.preventDefault(); send(); }}><input value={text} onChange={e => setText(e.target.value)} maxLength={1500} placeholder="اكتب سؤالك…" aria-label="سؤالك" disabled={status && !status.enabled}/><button type="submit" disabled={busy || !text.trim()} aria-label="إرسال"><Send size={17}/></button></form>
    </section>
    <p className="auth-legal">قد يخطئ المساعد أحيانًا؛ راجع المعلومات المهمة مع معلمك. لا تكتب كلمات مرور أو بيانات شخصية.</p>
  </div>;
}
