import React, { useEffect, useState } from 'react';
import { Vote, Trash2, Clock } from 'lucide-react';
import { supabase } from '../supabase';
import { AdminForm } from '../components/AdminForm';
import { useClasses } from '../hooks';

const AUD = { students: 'الطلاب', parents: 'أولياء الأمور', teachers: 'المعلمون', all: 'الجميع' };

function Poll({ poll, user, onDelete }) {
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const closed = new Date(poll.closes_at) <= new Date();
  const load = async () => { const { data } = await supabase.rpc('poll_results', { p_id: poll.id }); setRes(data); };
  useEffect(() => { load(); }, [poll.id]);
  const vote = async i => { setBusy(true); await supabase.rpc('vote_poll', { p_id: poll.id, p_opt: i }); setBusy(false); load(); };
  const showResults = res && !res.hidden;
  const total = res?.total || 0;
  return <article className="section-card" style={{ display: 'block' }}>
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}><div style={{ flex: 1 }}><b>{poll.title}</b><small><Clock size={11}/> {closed ? 'أُغلق' : `يُغلق ${new Date(poll.closes_at).toLocaleDateString('ar-EG', { dateStyle: 'medium' })}`} · {AUD[poll.audience]}</small></div>
      {(user.role === 'admin' || poll.created_by === user.id) && <button className="section-del" aria-label="حذف" onClick={onDelete}><Trash2 size={15}/></button>}</div>
    <div className="poll-options">{poll.options.map((o, i) => showResults
      ? <div className={`poll-bar ${res.my_vote === i ? 'mine' : ''}`} key={i}><i style={{ width: `${total ? (res.counts[i] / total) * 100 : 0}%` }}/><span>{o}{res.my_vote === i ? ' ✓' : ''}</span><b>{res.counts[i]} ({total ? Math.round((res.counts[i] / total) * 100) : 0}%)</b></div>
      : <button key={i} disabled={busy || closed || ['admin', 'moderator'].includes(user.role) && false} className="poll-opt" onClick={() => vote(i)}>{o}</button>)}</div>
    {showResults && <small>{total} صوت</small>}{res?.hidden && !closed && <small>ستظهر النتائج بعد تصويتك.</small>}
  </article>;
}

export function PollsPage({ user }) {
  const classes = useClasses(user);
  const [list, setList] = useState([]);
  const isAdmin = user.role === 'admin', isTeacher = user.role === 'teacher';
  const load = async () => { const { data } = await supabase.from('polls').select('*').order('created_at', { ascending: false }).limit(60); setList(data || []); };
  useEffect(() => { load(); const on = () => load(); window.addEventListener('nis-live', on); return () => window.removeEventListener('nis-live', on); }, []);
  const audOpts = (isAdmin ? ['students', 'parents', 'teachers', 'all'] : ['students', 'parents']).map(v => ({ value: v, label: AUD[v] }));
  const clsOpts = isTeacher ? classes.options : classes.options;
  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><Vote size={13}/> POLLS</span><h1>الاستطلاعات</h1><p>شارك برأيك. التصويت سرّي ولا يُعرف من صوّت لماذا.</p></div><div className="achievements-heading-icon"><Vote size={36}/></div></div>
    {(isAdmin || isTeacher) && <AdminForm title="استطلاع جديد" submitLabel="نشر" fields={[
      { name: 'title', label: 'السؤال', required: true, wide: true }, { name: 'options', label: 'الخيارات (كل خيار في سطر، من 2 إلى 8)', type: 'textarea', required: true, wide: true },
      { name: 'audience', label: 'الجمهور', options: audOpts }, { name: 'class_id', label: 'الفصل', options: clsOpts, required: isTeacher }, { name: 'closes_at', label: 'آخر موعد للتصويت', type: 'datetime-local', required: true }]}
      onSubmit={async v => {
        const options = v.options.split('\n').map(x => x.trim()).filter(Boolean);
        if (options.length < 2 || options.length > 8) return { error: 'اكتب من 2 إلى 8 خيارات.' };
        if (new Date(v.closes_at) <= new Date()) return { error: 'اختر موعدًا في المستقبل.' };
        const { error } = await supabase.from('polls').insert({ title: v.title.trim(), options, audience: v.audience, class_id: v.class_id ? Number(v.class_id) : null, closes_at: new Date(v.closes_at).toISOString(), created_by: user.id });
        if (error) return { error: 'تعذر النشر. تأكد من تشغيل supabase/v17.sql (المعلم ينشر لفصله فقط).' };
        load(); return {}; }}/>}
    <div className="section-list">{list.map(p => <Poll key={p.id} poll={p} user={user} onDelete={async () => { if (window.confirm('حذف الاستطلاع ونتائجه؟')) { await supabase.from('polls').delete().eq('id', p.id); load(); } }}/>)}{!list.length && <div className="empty">لا توجد استطلاعات حاليًا.</div>}</div>
  </div>;
}
