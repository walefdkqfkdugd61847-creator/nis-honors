import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Settings } from 'lucide-react';
import { supabase } from '../supabase';
import { GRANTABLE } from '../frames';
import { uploadFile, safeName } from '../api';

const blankQuestion = () => ({ q: '', options: ['', '', '', ''], answer: 0, image: '' });
const SETUP_HINT = 'تعذر الحفظ. تأكد أنك شغّلت ملف supabase/exams.sql وأن حسابك مدير.';

export function ExamAdmin({ exams, subjects, userId, onChanged }) {
  const [newSubject, setNewSubject] = useState('');
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [duration, setDuration] = useState('10');
  const [reveal, setReveal] = useState(false);
  const [practice, setPractice] = useState(false);
  const [level, setLevel] = useState('متوسط');
  const [prizeFrame, setPrizeFrame] = useState('');
  const [prizeMin, setPrizeMin] = useState('90');
  const [questions, setQuestions] = useState([blankQuestion()]);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);
  const say = (type, text) => setMsg({ type, text });

  const addSubject = async e => {
    e.preventDefault();
    const name = newSubject.trim();
    if (name.length < 2) return say('error', 'اكتب اسم مادة صحيح.');
    setBusy(true);
    const { error } = await supabase.from('subjects').insert({ name });
    setBusy(false);
    if (error) return say('error', error.code === '23505' ? 'هذه المادة موجودة بالفعل.' : SETUP_HINT);
    setNewSubject(''); say('ok', 'تمت إضافة المادة.'); onChanged();
  };
  const removeSubject = async s => {
    if (!window.confirm(`حذف المادة «${s.name}»؟ لن تُحذف الاختبارات المرتبطة بها.`)) return;
    const { error } = await supabase.from('subjects').delete().eq('id', s.id);
    if (error) return say('error', SETUP_HINT);
    say('ok', 'تم حذف المادة.'); onChanged();
  };
  const [bank, setBank] = useState([]);
  const [showBank, setShowBank] = useState(false);
  const [bankSubject, setBankSubject] = useState('');
  const loadBank = async () => { const { data } = await supabase.from('question_bank').select('id,subject,q').order('created_at', { ascending: false }).limit(200); setBank(data || []); };
  useEffect(() => { if (showBank) loadBank(); }, [showBank]);
  const pickImage = async (i, file) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return say('error', 'الصورة أكبر من 2MB.');
    const path = `${Date.now()}-${safeName(file.name)}`;
    const up = await uploadFile('exam-images', path, file);
    if (up.error) return say('error', 'تعذر رفع الصورة. تأكد من تشغيل supabase/storage2.sql.');
    setQ(i, { image: path });
  };
  const saveToBank = async i => {
    const q = questions[i]; const opts = q.options.map(o => o.trim());
    if (!q.q.trim() || opts.some(o => !o)) return say('error', 'أكمل السؤال وخياراته قبل حفظه في البنك.');
    const { error } = await supabase.from('question_bank').insert({ subject: subject || 'عام', q: { q: q.q.trim(), options: opts, answer: Number(q.answer), ...(q.image ? { image: q.image } : {}) }, created_by: userId });
    say(error ? 'error' : 'ok', error ? 'تعذر الحفظ في البنك. شغّل supabase/v15.sql.' : 'حُفظ السؤال في بنك الأسئلة.'); if (!error && showBank) loadBank();
  };
  const addFromBank = item => { setQuestions(list => [...list.filter(q => q.q.trim() || q.options.some(o => o.trim())), { ...blankQuestion(), ...item.q }]); say('ok', 'أُضيف السؤال من البنك.'); };
  const setQ = (i, patch) => setQuestions(list => list.map((q, k) => k === i ? { ...q, ...patch } : q));
  const setOpt = (i, j, value) => setQuestions(list => list.map((q, k) => k === i ? { ...q, options: q.options.map((o, m) => m === j ? value : o) } : q));

  const addExam = async e => {
    e.preventDefault();
    if (title.trim().length < 3) return say('error', 'اكتب عنوانًا للاختبار (3 أحرف على الأقل).');
    if (!subject) return say('error', 'اختر المادة. أضف مادة أولًا إن لم توجد.');
    const mins = Number(duration);
    if (!Number.isFinite(mins) || mins < 1 || mins > 300) return say('error', 'المدة يجب أن تكون بين 1 و300 دقيقة.');
    const cleaned = [];
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const opts = q.options.map(o => o.trim());
      if (!q.q.trim()) return say('error', `اكتب نص السؤال ${i + 1}.`);
      if (opts.some(o => !o)) return say('error', `املأ كل خيارات السؤال ${i + 1}.`);
      if (new Set(opts).size !== opts.length) return say('error', `خيارات السؤال ${i + 1} يجب ألا تتكرر.`);
      cleaned.push({ q: q.q.trim(), options: opts, answer: Number(q.answer), ...(q.image ? { image: q.image } : {}) });
    }
    setBusy(true);
    const { error } = await supabase.from('exams').insert({ title: title.trim(), subject, duration: `${mins} دقائق`, duration_min: mins, reveal_answers: reveal, practice, level, questions: cleaned, created_by: userId, prize_frame: prizeFrame || null, prize_min: Math.min(100, Math.max(1, Number(prizeMin) || 90)) });
    setBusy(false);
    if (error) return say('error', SETUP_HINT);
    setTitle(''); setQuestions([blankQuestion()]); say('ok', 'تمت إضافة الاختبار وسيظهر للطلاب فورًا.'); onChanged();
  };
  const removeExam = async exam => {
    if (!window.confirm(`حذف الاختبار «${exam.title}»؟`)) return;
    const { error } = await supabase.from('exams').delete().eq('id', exam.id);
    if (error) return say('error', SETUP_HINT);
    say('ok', 'تم حذف الاختبار.'); onChanged();
  };

  return <section className="panel exam-admin">
    <div className="panel-title"><div><Settings size={21}/><h2>إدارة المواد والاختبارات</h2></div><span className="exam-history-count">للمدير فقط</span></div>
    {msg.text && <div className={msg.type === 'error' ? 'auth-error' : 'achievement-demo-note'} role="status">{msg.text}</div>}

    <form className="exam-admin-row" onSubmit={addSubject}>
      <label>إضافة مادة جديدة<input value={newSubject} onChange={e => setNewSubject(e.target.value)} placeholder="مثال: Networks"/></label>
      <button type="submit" disabled={busy}><Plus size={15}/> إضافة مادة</button>
    </form>
    {subjects.length > 0 && <div className="exam-admin-chips">{subjects.map(s => <span key={s.id}>{s.name}<button type="button" aria-label={`حذف ${s.name}`} onClick={() => removeSubject(s)}><Trash2 size={12}/></button></span>)}</div>}

    <form className="exam-admin-form" onSubmit={addExam}>
      <h3>إضافة اختبار جديد</h3>
      <div className="exam-admin-grid">
        <label>عنوان الاختبار<input value={title} onChange={e => setTitle(e.target.value)} placeholder="عنوان الاختبار"/></label>
        <label>المادة<select value={subject} onChange={e => setSubject(e.target.value)}><option value="">اختر المادة</option>{subjects.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}</select></label>
        <label>المدة (دقائق)<input type="number" min="1" max="300" value={duration} onChange={e => setDuration(e.target.value)}/></label>
        <label>المستوى<select value={level} onChange={e => setLevel(e.target.value)}><option>مبتدئ</option><option>متوسط</option><option>متقدم</option></select></label>
        <label>إظهار الإجابات الصحيحة بعد التسليم<input type="checkbox" checked={reveal} onChange={e => setReveal(e.target.checked)} style={{ width: 22, minHeight: 22 }}/></label>
        <label>وضع تدريب (بلا حد محاولات ولا جوائز ولا تسجيل نتيجة)<input type="checkbox" checked={practice} onChange={e => setPractice(e.target.checked)} style={{ width: 22, minHeight: 22 }}/></label>
        <label>جائزة البرواز<select value={prizeFrame} onChange={e => setPrizeFrame(e.target.value)}><option value="">بدون جائزة</option>{GRANTABLE.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
        {prizeFrame && <label>أقل نسبة للحصول عليه (%)<input type="number" min="1" max="100" value={prizeMin} onChange={e => setPrizeMin(e.target.value)}/></label>}
      </div>
      {questions.map((q, i) => <fieldset className="exam-admin-question" key={i}>
        <legend>السؤال {i + 1}</legend>
        <input value={q.q} onChange={e => setQ(i, { q: e.target.value })} placeholder="نص السؤال"/>
        {q.options.map((o, j) => <input key={j} value={o} onChange={e => setOpt(i, j, e.target.value)} placeholder={`الخيار ${String.fromCharCode(65 + j)}`}/>)}
        <label>صورة للسؤال (اختياري، حتى 2MB){q.image && <small> ✓ مرفوعة</small>}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => pickImage(i, e.target.files?.[0])}/></label>
        <label>الإجابة الصحيحة<select value={q.answer} onChange={e => setQ(i, { answer: Number(e.target.value) })}>{q.options.map((_, j) => <option key={j} value={j}>{String.fromCharCode(65 + j)}</option>)}</select></label>
        <div className="exam-admin-actions"><button type="button" className="exam-secondary" onClick={() => saveToBank(i)}>حفظ في بنك الأسئلة</button>{questions.length > 1 && <button type="button" className="exam-secondary" onClick={() => setQuestions(list => list.filter((_, k) => k !== i))}>حذف السؤال</button>}</div>
      </fieldset>)}
      <div className="exam-admin-actions"><button type="button" className="exam-secondary" onClick={() => setShowBank(v => !v)}>{showBank ? 'إخفاء بنك الأسئلة' : 'إضافة من بنك الأسئلة'}</button></div>
      {showBank && <div className="bank-panel"><label>المادة<select value={bankSubject} onChange={e => setBankSubject(e.target.value)}><option value="">كل المواد</option>{[...new Set(bank.map(b => b.subject))].map(x => <option key={x}>{x}</option>)}</select></label>
        {bank.filter(b => !bankSubject || b.subject === bankSubject).map(b => <div className="audit-row" key={b.id}><span>{b.q.q}<small> · {b.subject}</small></span><button type="button" className="exam-secondary" onClick={() => addFromBank(b)}>إضافة</button></div>)}
        {!bank.length && <div className="empty">البنك فارغ. احفظ أسئلة من النموذج بزر «حفظ في بنك الأسئلة».</div>}</div>}
      <div className="exam-admin-actions">
        <button type="button" className="exam-secondary" onClick={() => setQuestions(list => [...list, blankQuestion()])}><Plus size={15}/> سؤال آخر</button>
        <button type="submit" disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ الاختبار'}</button>
      </div>
    </form>

    {exams.length > 0 && <div className="exam-admin-list"><h3>الاختبارات الحالية</h3>{exams.map(exam => <div key={exam.id}><span><b>{exam.title}</b><small>{exam.subject} · {exam.questions.length} أسئلة</small></span><button type="button" aria-label={`حذف ${exam.title}`} onClick={() => removeExam(exam)}><Trash2 size={15}/></button></div>)}</div>}
  </section>;
}
