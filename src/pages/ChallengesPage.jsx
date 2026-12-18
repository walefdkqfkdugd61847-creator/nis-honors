import React, { useState } from 'react';
import { Target, Trash2, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { AdminForm } from '../components/AdminForm';
import { supabase } from '../supabase';
import { useClasses, useRows, insertRow, deleteRow, SETUP_ERROR } from '../hooks';

const statusView = { pending: ['بانتظار المراجعة', Clock], approved: ['معتمد', CheckCircle2], rejected: ['مرفوض', XCircle] };

export function ChallengesPage({ user, onXpChange }) {
  const classes = useClasses(user);
  const ch = useRows('challenges');
  const comp = useRows('challenge_completions');
  const [note, setNote] = useState({});
  const [msg, setMsg] = useState('');
  const isAdmin = user.role === 'admin', isStaff = isAdmin || ['moderator', 'teacher'].includes(user.role), isTeacher = user.role === 'teacher';
  const mine = Object.fromEntries(comp.rows.filter(c => c.student_id === user.id).map(c => [c.challenge_id, c]));
  const titleOf = id => ch.rows.find(c => c.id === id)?.title || '';
  const pending = comp.rows.filter(c => c.status === 'pending');
  const refresh = async () => { await Promise.all([ch.reload(), comp.reload()]); onXpChange?.(); };
  const complete = async c => {
    const { error } = await supabase.from('challenge_completions').insert({ challenge_id: c.id, student_id: user.id, student_name: user.name, note: (note[c.id] || '').trim() || null });
    setMsg(error ? SETUP_ERROR : 'تم إرسال إنجازك للمراجعة.'); await refresh();
  };
  const decide = async (c, status) => {
    const { error } = await supabase.from('challenge_completions').update({ status }).eq('id', c.id);
    setMsg(error ? SETUP_ERROR : ''); await refresh();
  };
  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><Target size={13}/> WEEKLY CHALLENGES</span><h1>التحديات</h1><p>أنجز التحديات واكسب نقاط XP تُضاف لمستواك.</p></div><div className="achievements-heading-icon"><Target size={36}/></div></div>
    {(ch.failed || comp.failed) && <div className="auth-error">تعذر تحميل البيانات. شغّل supabase/sections.sql.</div>}
    {msg && <div className="achievement-demo-note" role="status">{msg}</div>}
    {(isAdmin || isTeacher) && <AdminForm title="إضافة تحدٍّ" fields={[{ name: 'title', label: 'عنوان التحدي', required: true }, { name: 'xp', label: 'نقاط XP (1–1000)', type: 'number', required: true },
      { name: 'due_at', label: 'آخر موعد (اختياري)', type: 'date' }, { name: 'description', label: 'وصف التحدي', type: 'textarea', wide: true }, { name: 'class_id', label: 'موجّه لـ', options: classes.options, required: user.role === 'teacher' }]}
      onSubmit={async v => { const xp = Number(v.xp); if (!Number.isInteger(xp) || xp < 1 || xp > 1000) return { error: 'النقاط يجب أن تكون رقمًا بين 1 و1000.' };
        const r = await insertRow('challenges', { title: v.title.trim(), description: v.description.trim() || null, xp, due_at: v.due_at || null, created_by: user.id, class_id: v.class_id ? Number(v.class_id) : null }); if (!r.error) refresh(); return r; }}/>}
    {isStaff && pending.length > 0 && <section className="panel"><div className="panel-title"><div><Clock size={20}/><h2>إنجازات بانتظار المراجعة ({pending.length})</h2></div></div>
      <div className="section-list">{pending.map(c => <article className="section-card" key={c.id}><div><b>{c.student_name}</b><small>{titleOf(c.challenge_id)}</small>{c.note && <p>{c.note}</p>}</div>
        <div className="section-actions"><button onClick={() => decide(c, 'approved')}>اعتماد</button><button className="exam-secondary" onClick={() => decide(c, 'rejected')}>رفض</button></div></article>)}</div></section>}
    <div className="section-list">{ch.rows.map(c => { const m = mine[c.id]; const late = c.due_at && new Date(c.due_at) < new Date(new Date().toDateString()); const [label, Icon] = m ? statusView[m.status] : []; return <article className="section-card" key={c.id}>
      <span className="section-card-icon"><Target size={21}/></span>
      <div><b>{c.title}{c.class_id && <i className="class-tag">{classes.nameOf(c.class_id)}</i>}</b><small>{c.xp} XP{c.due_at ? ` · حتى ${new Date(c.due_at).toLocaleDateString('ar-EG')}` : ''}{late ? ' · انتهى الموعد' : ''}</small>{c.description && <p>{c.description}</p>}
        {!isStaff && (m ? <span className={`section-status ${m.status}`}><Icon size={14}/> {label}</span>
          : !late && <div className="section-complete"><input value={note[c.id] || ''} onChange={e => setNote(n => ({ ...n, [c.id]: e.target.value }))} placeholder="ملاحظة اختيارية عن إنجازك" maxLength={200}/><button onClick={() => complete(c)}>أنجزت التحدي</button></div>)}</div>
      {(isAdmin || (isTeacher && c.created_by === user.id)) && <button className="section-del" aria-label="حذف" onClick={async () => { if (await deleteRow('challenges', c.id)) refresh(); }}><Trash2 size={15}/></button>}
    </article>; })}{!ch.loading && !ch.rows.length && <div className="empty">لا توجد تحديات حاليًا.</div>}</div>
  </div>;
}
