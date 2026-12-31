import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, Trash2, Sparkles } from 'lucide-react';
import { supabase } from '../supabase';
import { askAi, aiStatus, aiClear, aiHistory } from '../api';
import { renderMd } from '../mdLite';

const CHIPS = ['اشرح لي قانون نيوتن الثاني ببساطة', 'ضع لي خطة مذاكرة لـ 3 أيام قبل الاختبار', 'كيف أحل معادلة من الدرجة الثانية؟', 'لخّص لي درس الخلية في نقاط'];
const ERR = { limit: 'وصلت للحد اليومي من الأسئلة. عُد غدًا.', disabled: 'المساعد متوقف حاليًا من الإدارة.', forbidden: 'حسابك غير مفعّل.', net: 'تعذر الاتصال بالمساعد. ربما لم تنشر الإدارة الخدمة بعد (docs/AI.md).', model_error: 'تعذر الحصول على رد الآن. حاول بعد قليل.', unauthorized: 'سجّل الدخول من جديد.' };

function QuizGen({ user }) {
  const [subject, setSubject] = useState('');
  const [count, setCount] = useState(5);
  const [lesson, setLesson] = useState('');
  const [qs, setQs] = useState([]);
  const [sel, setSel] = useState({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const gen = async () => {
    if (lesson.trim().length < 80) return setMsg('الصق نص الدرس (80 حرفًا على الأقل) ليُبنى عليه التوليد.');
    setBusy(true); setMsg(''); setQs([]);
    const r = await askAi([{ role: 'user', content: `المادة: ${subject || 'عام'}\nعدد الأسئلة: ${count}\nنص الدرس:\n${lesson.trim().slice(0, 3000)}` }], 'quiz');
    setBusy(false);
    if (r.error) return setMsg({ limit: 'وصلت للحد اليومي.', disabled: 'المساعد متوقف.', forbidden: 'هذه الأداة للمعلمين والمدير فقط.', bad_quiz: 'لم يُنتج النموذج أسئلة صالحة. جرّب نصًا أوضح.' }[r.error] || ERR.net);
    setQs(r.questions); setSel(Object.fromEntries(r.questions.map((_, i) => [i, true])));
  };
  const save = async () => {
    const rows = qs.filter((_, i) => sel[i]).map(q => ({ subject: subject.trim() || 'عام', q, created_by: user.id }));
    if (!rows.length) return setMsg('اختر سؤالًا واحدًا على الأقل.');
    const { error } = await supabase.from('question_bank').insert(rows);
    setMsg(error ? 'تعذر الحفظ في بنك الأسئلة (المعلم والمدير فقط، وتأكد من تشغيل supabase/v17.sql).' : `حُفظ ${rows.length} سؤال في بنك الأسئلة. راجعها قبل استخدامها في اختبار.`);
  };
  return <section className="panel exam-admin">
    <div className="panel-title"><div><Sparkles size={20}/><h2>مولّد الأسئلة</h2></div><span className="exam-history-count">للمعلمين والمدير</span></div>
    <div className="exam-admin-grid"><label>المادة<input value={subject} onChange={e => setSubject(e.target.value)} maxLength={60}/></label><label>عدد الأسئلة<select value={count} onChange={e => setCount(Number(e.target.value))}>{[3, 5, 8, 10].map(n => <option key={n}>{n}</option>)}</select></label></div>
    <label>نص الدرس<textarea rows={6} value={lesson} maxLength={3000} onChange={e => setLesson(e.target.value)} placeholder="الصق فقرات من الدرس…"/></label>
    <div className="exam-admin-actions"><button type="button" onClick={gen} disabled={busy}>{busy ? 'جارٍ التوليد…' : 'ولّد الأسئلة'}</button></div>
    {msg && <div className="achievement-demo-note" role="status">{msg}</div>}
    {qs.length > 0 && <><div className="section-list">{qs.map((q, i) => <label key={i} className="section-card" style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}><input type="checkbox" checked={!!sel[i]} onChange={e => setSel(x => ({ ...x, [i]: e.target.checked }))} style={{ width: 20, minHeight: 20 }}/><div><b>{q.q}</b>{q.options.map((o, j) => <small key={j} style={{ color: j === q.answer ? '#6ee7b7' : undefined }}>{String.fromCharCode(65 + j)}) {o}{j === q.answer ? ' ✓' : ''}</small>)}</div></label>)}</div>
      <div className="exam-admin-actions"><button type="button" onClick={save}>حفظ المحدد في بنك الأسئلة</button></div></>}
  </section>;
}

export function AIPage({ user }) {
  const staff = ['admin', 'teacher', 'moderator'].includes(user.role);
  const [tab, setTab] = useState('chat');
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
  const studyPlan = async () => {
    const [ev, gr] = await Promise.all([supabase.from('events').select('title,kind,starts_at').gte('starts_at', new Date().toISOString()).order('starts_at').limit(8), supabase.from('grades').select('subject,score,max_score').eq('student_id', user.id).limit(200)]);
    const by = {}; (gr.data || []).forEach(g => { (by[g.subject] ||= []).push((g.score / g.max_score) * 100); });
    const grades = Object.entries(by).map(([k, v]) => `${k}: ${Math.round(v.reduce((a, b) => a + b, 0) / v.length)}%`).join('، ') || 'لا توجد درجات بعد';
    const events = (ev.data || []).map(e => `${e.title} (${e.kind}) في ${new Date(e.starts_at).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })}`).join('؛ ') || 'لا توجد مواعيد قادمة';
    send(`ضع لي خطة مذاكرة أسبوعية واقعية ومختصرة. مواعيدي القادمة: ${events}. متوسط درجاتي حسب المادة: ${grades}. ركّز أكثر على موادي الأضعف وقسّم الوقت يوميًا.`);
  };
  const clear = async () => { if (!window.confirm('مسح كل محادثتك مع المساعد؟')) return; await aiClear(); setMsgs([]); };
  const left = status ? Math.max(0, status.limit - status.used) : null;
  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><Sparkles size={13}/> AI TUTOR</span><h1>المساعد الذكي</h1><p>مدرّس خصوصي يشرح لك الدروس ويساعدك تفهم المسائل خطوة بخطوة.</p></div><div className="achievements-heading-icon"><Bot size={36}/></div></div>
    {status && !status.enabled && <div className="auth-error">المساعد متوقف حاليًا من الإدارة.</div>}
    {staff && <div className="shop-tabs"><button className={tab === 'chat' ? 'on' : ''} onClick={() => setTab('chat')}>المحادثة</button><button className={tab === 'quiz' ? 'on' : ''} onClick={() => setTab('quiz')}>مولّد الأسئلة</button></div>}
    {tab === 'quiz' && staff ? <QuizGen user={user}/> : <section className="chat ai-chat">
      <header className="chat-head"><b>اسألني عن أي درس</b><span className="ai-quota">{left === null ? '' : `متبقي اليوم: ${left}`}</span>{msgs.length > 0 && <button type="button" onClick={clear} aria-label="مسح المحادثة"><Trash2 size={16}/></button>}</header>
      <div className="chat-body">
        {!msgs.length && <div className="ai-welcome"><Bot size={34}/><p>أهلًا {user.name}! جرّب أحد هذه الأسئلة:</p><div className="ai-chips">{user.role === 'student' && <button type="button" onClick={studyPlan} style={{ borderColor: '#f4c65d88' }}>📅 خطة مذاكرة مخصصة لي</button>}{CHIPS.map(c => <button key={c} type="button" onClick={() => send(c)}>{c}</button>)}</div></div>}
        {msgs.map((m, i) => <div key={i} className={`chat-msg ${m.role === 'user' ? 'mine' : 'theirs'} ${m.role === 'assistant' ? 'ai-reply' : ''}`}>{m.role === 'assistant' ? renderMd(m.content) : <p>{m.content}</p>}</div>)}
        {busy && <div className="chat-msg theirs ai-typing" aria-label="المساعد يكتب"><i/><i/><i/></div>}
        <div ref={end}/>
      </div>
      {err && <div className="auth-error">{err}</div>}
      <form className="chat-form" onSubmit={e => { e.preventDefault(); send(); }}><input value={text} onChange={e => setText(e.target.value)} maxLength={1500} placeholder="اكتب سؤالك…" aria-label="سؤالك" disabled={status && !status.enabled}/><button type="submit" disabled={busy || !text.trim()} aria-label="إرسال"><Send size={17}/></button></form>
    </section>}
    <p className="auth-legal">قد يخطئ المساعد أحيانًا؛ راجع المعلومات المهمة مع معلمك. لا تكتب كلمات مرور أو بيانات شخصية.</p>
  </div>;
}
