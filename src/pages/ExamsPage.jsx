import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../supabase';
import { SignedImage } from '../components/SignedImage';
import { askAi } from '../api';
import { renderMd } from '../mdLite';
import { ExamAdmin } from './ExamAdmin';
import { FrameAdmin } from './FrameAdmin';
import { FramedAvatar } from '../components/FramedAvatar';
import { frameName } from '../frames';
import { Award, BookOpen, ChevronLeft, ShieldCheck, Trophy, Clock3, ClipboardCheck, Target, CheckCircle2, ClipboardList } from 'lucide-react';

export const examCatalog = [
  { id: 'ds-basics', title: 'أساسيات هياكل البيانات', subject: 'Data Structures', duration: '10 دقائق', level: 'متوسط', questions: [
    { q: 'أي بنية بيانات تعمل بمبدأ LIFO؟', options: ['Queue', 'Stack', 'Tree', 'Graph'], answer: 1 },
    { q: 'ما التعقيد الزمني للوصول إلى عنصر بمؤشر في Array؟', options: ['O(1)', 'O(n)', 'O(log n)', 'O(n²)'], answer: 0 },
    { q: 'أي بنية مناسبة لتنفيذ FIFO؟', options: ['Stack', 'Heap', 'Queue', 'Tree'], answer: 2 },
  ]},
  { id: 'oop-intro', title: 'مبادئ البرمجة كائنية التوجه', subject: 'Object-Oriented Programming', duration: '10 دقائق', level: 'مبتدئ', questions: [
    { q: 'ما المقصود بالتغليف Encapsulation؟', options: ['إخفاء التفاصيل الداخلية وتنظيم الوصول للبيانات', 'تكرار الكود', 'حذف الكائنات', 'ترتيب المصفوفة'], answer: 0 },
    { q: 'أي مفهوم يسمح بإعادة تعريف سلوك الدالة في الصنف المشتق؟', options: ['Compilation', 'Overriding', 'Indexing', 'Iteration'], answer: 1 },
    { q: 'ما الذي يُستخدم لإنشاء كائن من Class؟', options: ['Loop', 'Condition', 'Constructor', 'Array'], answer: 2 },
  ]},
  { id: 'db-intro', title: 'مدخل إلى قواعد البيانات', subject: 'Database Systems', duration: '8 دقائق', level: 'مبتدئ', questions: [
    { q: 'ما وظيفة المفتاح الأساسي Primary Key؟', options: ['تكرار السجلات', 'تمييز كل سجل بشكل فريد', 'حذف الجدول', 'تشفير قاعدة البيانات'], answer: 1 },
    { q: 'أي أمر SQL يُستخدم لاسترجاع البيانات؟', options: ['SELECT', 'UPDATE', 'DROP', 'INSERT'], answer: 0 },
    { q: 'ما الغرض الأساسي من Foreign Key؟', options: ['تغيير اسم الجدول', 'تحديد حجم الحقل', 'ربط الجداول والحفاظ على التكامل المرجعي', 'ترتيب النتائج'], answer: 2 },
  ]},
];

function ExplainBox({ exam, review, answers }) {
  const [txt, setTxt] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => {
    setBusy(true); setErr('');
    const lines = review.wrong.slice(0, 5).map((i, n) => { const q = exam.questions[i]; return `${n + 1}) ${q.q} | الخيارات: ${q.options.map((o, j) => `${String.fromCharCode(65 + j)}-${o}`).join(' ، ')} | إجابتي: ${answers[i] !== undefined ? q.options[answers[i]] : 'لم أجب'}${review.correct ? ` | الإجابة الصحيحة: ${q.options[review.correct[i]]}` : ''}`; });
    const r = await askAi([{ role: 'user', content: `أخطأت في هذه الأسئلة من اختبار «${exam.title}». اشرح لي سؤالًا بسؤال، ببساطة، كيف أفكر للوصول للإجابة الصحيحة، وما الخطأ الشائع الذي وقعت فيه:\n${lines.join('\n')}` }]);
    setBusy(false);
    if (r.error) return setErr({ limit: 'وصلت للحد اليومي للمساعد.', disabled: 'المساعد متوقف حاليًا.' }[r.error] || 'تعذر الاتصال بالمساعد حاليًا.');
    setTxt(r.reply);
  };
  return <div className="exam-review" style={{ borderColor: '#f4c65d55', background: '#f4c65d10' }}>
    {!txt && <button type="button" className="exam-secondary" onClick={go} disabled={busy}>{busy ? 'المساعد يحلّل أخطاءك…' : '🤖 اشرح لي أخطائي بالمساعد الذكي'}</button>}
    {err && <div className="auth-error">{err}</div>}{txt && <div className="ai-reply">{renderMd(txt)}</div>}
  </div>;
}

const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const isUuid = v => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v);

export function ExamsPage({ user }) {
  const isAdmin = user?.role === 'admin';
  const [catalog, setCatalog] = useState(examCatalog);
  const [subjects, setSubjects] = useState([]);
  const [loadNote, setLoadNote] = useState('');
  const loadCatalog = async () => {
    const [ex, sub] = await Promise.all([
      supabase.rpc('list_exams'),
      supabase.from('subjects').select('id,name').order('name'),
    ]);
    if (ex.error) { setLoadNote('تعذر تحميل الاختبارات من القاعدة؛ تُعرض الاختبارات التجريبية.'); return; }
    setLoadNote(''); setCatalog(ex.data || []); if (!sub.error) setSubjects(sub.data || []);
  };
  useEffect(() => { loadCatalog(); }, []);
  const [selectedExam, setSelectedExam] = useState(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [finished, setFinished] = useState(false);
  const [prize, setPrize] = useState(null);
  const [finalScore, setFinalScore] = useState(0);
  const [attempt, setAttempt] = useState(null);
  const [shuf, setShuf] = useState(null);
  const [remaining, setRemaining] = useState(null);
  const [review, setReview] = useState(null);
  const finishRef = useRef(null);
  const [sending, setSending] = useState(false);
  const [results, setResults] = useState(() => {
    try { const saved = JSON.parse(localStorage.getItem('nis-honors-exam-results-v1') || '[]'); return Array.isArray(saved) ? saved : []; }
    catch { return []; }
  });
  const startExam = async exam => {
    setPrize(null); setReview(null);
    let att = null;
    if (isUuid(exam.id)) {
      const { data, error } = await supabase.rpc('start_exam', { p_exam: exam.id });
      if (error || !data) { window.alert(error?.message?.includes('attempt_limit') ? 'وصلت للحد الأقصى: 3 محاولات لكل اختبار خلال 24 ساعة. حاول لاحقًا.' : error?.message?.includes('suspended') ? 'حسابك غير مفعّل.' : 'تعذر بدء الاختبار. تأكد من الاتصال وتشغيل supabase/v14.sql.'); return; }
      att = { id: data.attempt_id, endsAt: data.practice ? null : Date.now() + data.duration_sec * 1000, practice: !!data.practice };
    }
    setAttempt(att);
    setShuf({ qOrder: shuffle(exam.questions.map((_, i) => i)), optOrder: exam.questions.map(q => shuffle(q.options.map((_, i) => i))) });
    setSelectedExam(exam); setQuestionIndex(0); setAnswers({}); setFinished(false);
  };
  useEffect(() => {
    if (!attempt || !attempt.endsAt || finished || !selectedExam) { setRemaining(null); return undefined; }
    const tick = () => { const r = Math.max(0, Math.round((attempt.endsAt - Date.now()) / 1000)); setRemaining(r); if (r <= 0) finishRef.current?.(); };
    tick(); const t = setInterval(tick, 1000); return () => clearInterval(t);
  }, [attempt, finished, selectedExam]);
  const finishExam = async () => {
    if (sending || finished) return;
    const total = selectedExam.questions.length;
    const isDb = typeof selectedExam.id === 'string' && /^[0-9a-f-]{36}$/i.test(selectedExam.id);
    let score;
    if (isDb) {
      setSending(true);
      const { data, error } = await supabase.rpc('submit_exam_result', { p_exam: selectedExam.id, p_answers: selectedExam.questions.map((_, i) => (answers[i] ?? -1)), p_attempt: attempt?.id });
      setSending(false);
      if (error || !data) { window.alert(error?.message?.includes('time_up') ? 'انتهى وقت الاختبار قبل الإرسال، فلم تُحتسب هذه المحاولة.' : error?.message?.includes('suspended') ? 'حسابك غير مفعّل.' : 'تعذر إرسال الاختبار. تأكد من الاتصال بالإنترنت وحاول مرة أخرى.'); setSelectedExam(null); return; }
      score = data.score; if (data.prize) setPrize(data.prize);
      setReview({ wrong: data.wrong || [], correct: data.correct || null });
    } else {
      score = selectedExam.questions.reduce((sum, q, i) => sum + (answers[i] === q.answer ? 1 : 0), 0);
      setReview({ wrong: selectedExam.questions.map((q, i) => (answers[i] === q.answer ? -1 : i)).filter(i => i >= 0), correct: selectedExam.questions.map(q => q.answer) });
    }
    setFinalScore(score);
    const result = { id: `${selectedExam.id}-${Date.now()}`, title: selectedExam.title, score, total, date: new Date().toLocaleDateString('ar-EG') };
    if (!attempt?.practice) {
      const next = [result, ...results].slice(0, 20);
      setResults(next);
      try { localStorage.setItem('nis-honors-exam-results-v1', JSON.stringify(next)); } catch (error) { console.warn('تعذر حفظ نتيجة الاختبار:', error); }
    }
    setFinished(true);
  };
  finishRef.current = finishExam;
  if (selectedExam && finished) {
    const score = finalScore;
    return <div className="exams-page"><div className="achievements-heading"><div><span className="eyebrow"><Award size={13}/> EXAM RESULT</span><h1>نتيجة الاختبار</h1><p>{selectedExam.title}</p></div><div className="achievements-heading-icon"><Trophy size={36}/></div></div><section className="panel exam-result-panel"><div className="exam-score-ring"><strong>{Math.round(score / selectedExam.questions.length * 100)}%</strong><span>نتيجتك</span></div><h2>{score === selectedExam.questions.length ? 'ممتاز! إجابات كلها صحيحة' : score > 0 ? 'أحسنت، استمر في التقدم' : 'بداية جيدة، حاول مرة أخرى'}</h2><p>أجبت إجابة صحيحة عن {score} من {selectedExam.questions.length} أسئلة.</p>{review && review.wrong.length > 0 && isUuid(selectedExam.id) && <ExplainBox exam={selectedExam} review={review} answers={answers}/>}{review && review.wrong.length > 0 && <div className="exam-review"><h3>راجع هذه الأسئلة</h3>{review.wrong.map(i => <div key={i}><b>{selectedExam.questions[i].q}</b><small>إجابتك: {answers[i] !== undefined ? selectedExam.questions[i].options[answers[i]] : 'بدون إجابة'}{review.correct ? ` · الصحيحة: ${selectedExam.questions[i].options[review.correct[i]]}` : ''}</small></div>)}</div>}{prize && <div className="prize-banner"><FramedAvatar frame={prize} size={56} label="★"/><span>مبروك! حصلت على برواز «{frameName(prize)}» 🎉<br/><small>فعّله من ملفك الشخصي</small></span></div>}<div className="exam-result-actions"><button onClick={() => startExam(selectedExam)}>إعادة الاختبار</button><button className="exam-secondary" onClick={() => setSelectedExam(null)}>العودة للاختبارات</button></div></section></div>;
  }
  if (selectedExam) {
    const qi = shuf ? shuf.qOrder[questionIndex] : questionIndex;
    const question = selectedExam.questions[qi];
    const chosen = answers[qi];
    const optIdx = shuf ? shuf.optOrder[qi] : question.options.map((_, i) => i);
    const mm = remaining === null ? '' : `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
    return <div className="exams-page"><div className="achievements-heading"><div><span className="eyebrow"><ClipboardCheck size={13}/> EXAM IN PROGRESS</span><h1>{selectedExam.title}</h1><p>{selectedExam.subject}</p></div><div className="achievements-heading-icon"><BookOpen size={36}/></div></div><section className="panel exam-question-panel"><div className="exam-progress-line"><span>السؤال {questionIndex + 1} من {selectedExam.questions.length}</span><b>{Math.round((questionIndex + 1) / selectedExam.questions.length * 100)}%</b>{remaining !== null && <b className={`exam-timer ${remaining < 30 ? 'low' : ''}`}>⏱ {mm}</b>}</div><div className="exam-progress-track"><i style={{width: `${(questionIndex + 1) / selectedExam.questions.length * 100}%`}}/></div><h2>{question.q}</h2>{question.image && <SignedImage path={question.image}/>}<div className="exam-options">{optIdx.map((oi, pos) => <button key={oi} className={chosen === oi ? 'selected' : ''} onClick={() => setAnswers(current => ({...current, [qi]: oi}))}><span>{String.fromCharCode(65 + pos)}</span>{question.options[oi]}</button>)}</div><div className="exam-question-actions"><button className="exam-secondary" onClick={() => setSelectedExam(null)}>إنهاء لاحقًا</button>{questionIndex < selectedExam.questions.length - 1 ? <button disabled={chosen === undefined} onClick={() => setQuestionIndex(i => i + 1)}>السؤال التالي <ChevronLeft size={16}/></button> : <button disabled={chosen === undefined} onClick={finishExam}>إنهاء الاختبار <CheckCircle2 size={16}/></button>}</div></section></div>;
  }
  return <div className="exams-page"><div className="achievements-heading"><div><span className="eyebrow"><ClipboardCheck size={13}/> NIS EXAM CENTER</span><h1>مركز الاختبارات</h1><p>اختبر معلوماتك وتابع نتائج محاولاتك في مكان واحد.</p></div><div className="achievements-heading-icon"><BookOpen size={36}/></div></div><div className="exam-intro-strip"><div><b>جاهز للتحدي؟</b><span>اختر اختبارًا وابدأ المحاولة.</span></div><div><Target size={23}/><strong>{examCatalog.length} اختبارات متاحة</strong></div></div>{isAdmin && <ExamAdmin exams={catalog} subjects={subjects} userId={user.id} onChanged={loadCatalog}/>}{isAdmin && <FrameAdmin/>}{loadNote && <div className="achievement-demo-note">{loadNote}</div>}{!catalog.length && <div className="exam-history-empty">لا توجد اختبارات بعد.</div>}<div className="exam-catalog">{catalog.map(exam => <article className="panel exam-card" key={exam.id}><div className="exam-card-icon"><BookOpen size={24}/></div><span className="exam-level">{exam.level}{exam.practice ? ' · تدريب' : ''}</span><h2>{exam.title}</h2><p>{exam.subject}</p><div className="exam-card-meta"><span><Clock3 size={14}/>{exam.duration}</span><span><ClipboardList size={14}/>{exam.questions.length} أسئلة</span></div><button onClick={() => startExam(exam)}>ابدأ الاختبار <ChevronLeft size={16}/></button></article>)}</div><section className="panel exam-history"><div className="panel-title"><div><ClipboardCheck size={21}/><h2>سجل محاولاتي</h2></div><span className="exam-history-count">{results.length} محاولة محفوظة</span></div>{results.length ? <div className="exam-history-list">{results.map(item => <div className="exam-history-row" key={item.id}><div><b>{item.title}</b><small>{item.date}</small></div><strong>{item.score} / {item.total}</strong></div>)}</div> : <div className="exam-history-empty">لم تسجل أي محاولة بعد. ابدأ أول اختبار لتظهر نتيجتك هنا.</div>}<div className="achievement-demo-note"><ShieldCheck size={15}/> تُصحَّح الاختبارات في القاعدة، ويُحفظ سجل محاولاتك الأخيرة على هذا الجهاز.</div></section></div>;
}
