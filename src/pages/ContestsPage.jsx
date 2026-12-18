import React, { useEffect, useState } from 'react';
import { Swords, Play, SkipForward, Square, Trash2, Timer, Trophy, Users } from 'lucide-react';
import { SignedImage } from '../components/SignedImage';
import { supabase } from '../supabase';
import { listContests, listExamsLite, createContest, contestState, contestJoin, contestAnswer, contestScores, contestAdmin, deleteContest } from '../api';

const medal = ['🥇', '🥈', '🥉'];

function Room({ id, user, isAdmin, onBack }) {
  const [st, setSt] = useState(null);
  const [scores, setScores] = useState([]);
  const [picked, setPicked] = useState(null);
  const [msg, setMsg] = useState('');
  const refresh = async () => { const [s, sc] = await Promise.all([contestState(id), contestScores(id)]); setSt(s); setScores(sc); };
  useEffect(() => { refresh(); const t = setInterval(refresh, 1500); const on = () => refresh(); window.addEventListener('nis-live', on); return () => { clearInterval(t); window.removeEventListener('nis-live', on); }; }, [id]);
  useEffect(() => { setPicked(null); }, [st?.current_q]);
  useEffect(() => {
    if (!isAdmin || !st?.auto || st.status !== 'live' || st.seconds_left > 0) return undefined;
    const t = setTimeout(() => contestAdmin('next', id), 4000);
    return () => clearTimeout(t);
  }, [isAdmin, st?.auto, st?.status, st?.current_q, st?.seconds_left === 0]);
  if (!st) return <div className="empty">جارٍ التحميل…</div>;
  const join = async () => { await contestJoin(id); refresh(); };
  const answer = async i => { if (st.answered || picked !== null || st.seconds_left <= 0) return; setPicked(i); const r = await contestAnswer(id, i); if (!r.ok) setMsg(r.error === 'late' ? 'انتهى الوقت.' : 'تعذر تسجيل الإجابة.'); refresh(); };
  const act = async fn => { await contestAdmin(fn, id); refresh(); };
  const mine = st.my_choice ?? picked;
  const pct = st.q_seconds ? Math.max(0, st.seconds_left / st.q_seconds) * 100 : 0;
  return <div className="contest-room">
    <button className="exam-secondary" onClick={onBack}>← كل المسابقات</button>
    <section className="panel"><div className="panel-title"><div><Swords size={20}/><h2>{st.title}</h2></div><span className="exam-history-count"><Users size={13}/> {st.players} لاعب</span></div>
      {st.status === 'lobby' && <div className="contest-center"><p>المسابقة لم تبدأ بعد. {st.total} أسئلة · {st.q_seconds} ثانية لكل سؤال. الإجابة الأسرع تكسب نقاطًا أكثر.</p>
        {!isAdmin && (st.joined ? <b className="contest-joined">✓ انضممت. انتظر بدء المسابقة…</b> : <button onClick={join}>انضمام للمسابقة</button>)}
        {isAdmin && <button onClick={() => act('start')}><Play size={15}/> ابدأ المسابقة</button>}</div>}
      {st.status === 'live' && st.question && <div className="contest-q">
        <div className="contest-meta"><span>السؤال {st.current_q + 1} / {st.total}</span><span className="contest-timer"><Timer size={14}/> {st.seconds_left}ث</span></div>
        <div className="contest-bar"><i style={{ width: `${pct}%`, background: pct < 30 ? '#ef4444' : undefined }}/></div>
        <h3>{st.question.q}</h3>{st.question.image && <SignedImage path={st.question.image}/>}
        <div className="contest-options">{st.question.options.map((o, i) => { const reveal = st.correct_index !== null && st.correct_index !== undefined; const cls = reveal ? (i === st.correct_index ? 'right' : mine === i ? 'wrong' : '') : (mine === i ? 'picked' : '');
          return <button key={i} className={cls} disabled={isAdmin || !st.joined || mine !== null && mine !== undefined || st.seconds_left <= 0} onClick={() => answer(i)}>{o}</button>; })}</div>
        {!isAdmin && !st.joined && <button onClick={join}>انضمام للمشاركة</button>}
        {msg && <p className="achievement-demo-note">{msg}</p>}
        {st.answered && st.seconds_left > 0 && <p className="contest-joined">✓ تم تسجيل إجابتك. انتظر انتهاء الوقت…</p>}
        {st.correct_index !== null && st.correct_index !== undefined && st.answered && <p className="contest-points">{st.my_points > 0 ? `+${st.my_points} نقطة` : 'إجابة خاطئة'}</p>}
        {isAdmin && <div className="exam-admin-actions"><button onClick={() => act('next')}><SkipForward size={15}/> {st.current_q + 1 >= st.total ? 'إنهاء المسابقة' : 'السؤال التالي'}</button><button className="exam-secondary" onClick={() => act('end')}><Square size={14}/> إنهاء الآن</button></div>}</div>}
      {st.status === 'ended' && <div className="contest-center"><Trophy size={40} className="gold-icon"/><h3>انتهت المسابقة!</h3><p>الفائزون الثلاثة الأوائل حصلوا على 100 / 60 / 30 عملة.</p></div>}
    </section>
    <section className="panel"><div className="panel-title"><div><Trophy size={20}/><h2>الترتيب المباشر</h2></div></div>
      <div className="contest-scores">{scores.map((s, i) => <div key={s.user_id} className={s.user_id === user.id ? 'me' : ''}><span>{medal[i] || i + 1}</span><b>{s.name}</b><em>{s.points}</em></div>)}{!scores.length && <div className="empty">لا يوجد لاعبون بعد.</div>}</div></section>
  </div>;
}

export function ContestsPage({ user }) {
  const isAdmin = user.role === 'admin';
  const [list, setList] = useState([]);
  const [exams, setExams] = useState([]);
  const [open, setOpen] = useState(null);
  const [form, setForm] = useState({ title: '', examId: '', seconds: 20, auto: false });
  const [msg, setMsg] = useState('');
  const load = async () => setList(await listContests());
  useEffect(() => { load(); if (isAdmin) listExamsLite().then(setExams); const on = () => load(); window.addEventListener('nis-live', on); return () => window.removeEventListener('nis-live', on); }, []);
  const create = async e => {
    e.preventDefault();
    if (form.title.trim().length < 3 || !form.examId) { setMsg('اكتب عنوانًا واختر اختبارًا.'); return; }
    const ok = await createContest({ title: form.title.trim(), examId: form.examId, seconds: Number(form.seconds), userId: user.id, auto: form.auto });
    setMsg(ok ? 'تم إنشاء المسابقة.' : 'تعذر الإنشاء. شغّل supabase/v12.sql.'); if (ok) { setForm({ title: '', examId: '', seconds: 20, auto: false }); load(); }
  };
  if (open) return <div className="exams-page section-page"><Room id={open} user={user} isAdmin={isAdmin} onBack={() => { setOpen(null); load(); }}/></div>;
  const label = { lobby: 'بانتظار البدء', live: 'مباشر الآن 🔴', ended: 'منتهية' };
  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><Swords size={13}/> LIVE CONTESTS</span><h1>المسابقات المباشرة</h1><p>أسئلة بالوقت الحقيقي وترتيب لحظي. الأسرع والأدق يفوز بالعملات.</p></div><div className="achievements-heading-icon"><Swords size={36}/></div></div>
    {isAdmin && <form className="panel exam-admin" onSubmit={create}><div className="panel-title"><div><Swords size={20}/><h2>إنشاء مسابقة</h2></div></div>
      <div className="exam-admin-grid"><label>العنوان<input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}/></label>
        <label>الاختبار (مصدر الأسئلة)<select value={form.examId} onChange={e => setForm(f => ({ ...f, examId: e.target.value }))}><option value="">اختر</option>{exams.map(x => <option key={x.id} value={x.id}>{x.title} ({x.count})</option>)}</select></label>
        <label>ثواني لكل سؤال<input type="number" min="5" max="120" value={form.seconds} onChange={e => setForm(f => ({ ...f, seconds: e.target.value }))}/></label>
        <label>تقدّم تلقائي للأسئلة<input type="checkbox" checked={form.auto} onChange={e => setForm(f => ({ ...f, auto: e.target.checked }))} style={{ width: 22, minHeight: 22 }}/></label></div>
      {msg && <div className="achievement-demo-note">{msg}</div>}<div className="exam-admin-actions"><button type="submit">إنشاء</button></div></form>}
    <div className="section-list">{list.map(c => <article className="section-card" key={c.id}><span className="section-card-icon"><Swords size={21}/></span>
      <div><b>{c.title}</b><small>{label[c.status]} · {c.q_seconds}ث لكل سؤال</small></div>
      <div className="section-actions"><button onClick={() => setOpen(c.id)}>{c.status === 'ended' ? 'النتائج' : 'دخول'}</button>{isAdmin && <button className="section-del" aria-label="حذف" onClick={async () => { if (window.confirm('حذف المسابقة؟') && await deleteContest(c.id)) load(); }}><Trash2 size={15}/></button>}</div></article>)}
      {!list.length && <div className="empty">لا توجد مسابقات حاليًا.</div>}</div>
  </div>;
}
