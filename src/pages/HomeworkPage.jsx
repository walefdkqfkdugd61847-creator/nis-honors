import React, { useEffect, useState } from 'react';
import { NotebookPen, Clock, Upload, Check, Trash2 } from 'lucide-react';
import { supabase } from '../supabase';
import { AdminForm } from '../components/AdminForm';
import { FileLink } from '../components/FileLink';
import { uploadFile, removeFile, safeName } from '../api';
import { useClasses } from '../hooks';

const fmt = d => new Date(d).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });

function StudentView({ user }) {
  const [list, setList] = useState([]);
  const [subs, setSubs] = useState({});
  const [open, setOpen] = useState(null);
  const [body, setBody] = useState('');
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const [a, s] = await Promise.all([supabase.from('assignments').select('*').order('due_at', { ascending: false }).limit(100), supabase.from('submissions').select('*').eq('student_id', user.id)]);
    setList(a.data || []); setSubs(Object.fromEntries((s.data || []).map(x => [x.assignment_id, x])));
  };
  useEffect(() => { load(); const on = () => load(); window.addEventListener('nis-live', on); return () => window.removeEventListener('nis-live', on); }, []);
  const start = a => { setOpen(a.id); setBody(subs[a.id]?.body || ''); setFile(null); setMsg(''); };
  const submit = async a => {
    if (!body.trim() && !file && !subs[a.id]?.file_path) return setMsg('اكتب إجابتك أو أرفق ملفًا.');
    if (file && file.size > 8 * 1024 * 1024) return setMsg('الملف أكبر من 8MB.');
    setBusy(true);
    const prev = subs[a.id];
    let file_path = prev?.file_path || null, file_name = prev?.file_name || null;
    if (file) {
      const path = `${user.id}/${a.id}-${Date.now()}-${safeName(file.name)}`;
      const up = await uploadFile('submissions', path, file);
      if (up.error) { setBusy(false); return setMsg('تعذر رفع الملف (PDF أو صورة أو Word حتى 8MB). تأكد من تشغيل supabase/storage3.sql.'); }
      if (prev?.file_path) removeFile('submissions', prev.file_path);
      file_path = path; file_name = file.name;
    }
    const row = { assignment_id: a.id, student_id: user.id, student_name: user.name, body: body.trim() || null, file_path, file_name, submitted_at: new Date().toISOString() };
    const { error } = prev ? await supabase.from('submissions').update(row).eq('id', prev.id) : await supabase.from('submissions').insert(row);
    setBusy(false);
    if (error) return setMsg('تعذر التسليم. ربما صُحِّح واجبك بالفعل أو لم تُشغَّل ملفات SQL.');
    setMsg('تم التسليم ✓'); setOpen(null); load();
  };
  return <div className="section-list">{list.map(a => { const s = subs[a.id]; const late = new Date() > new Date(a.due_at); const graded = s && s.score !== null;
    return <article className="section-card" key={a.id} style={{ display: 'block' }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}><span className="section-card-icon"><NotebookPen size={20}/></span>
        <div style={{ flex: 1 }}><b>{a.title}</b><small><Clock size={11}/> آخر موعد: {fmt(a.due_at)} · الدرجة العظمى {a.max_score}</small>{a.description && <p>{a.description}</p>}
          <div className="section-tags">{graded ? <i style={{ color: '#6ee7b7' }}>صُحِّح: {s.score} / {a.max_score}</i> : s ? <i style={{ color: '#fcd34d' }}>سُلِّم{new Date(s.submitted_at) > new Date(a.due_at) ? ' (متأخر)' : ''}</i> : <i style={{ color: late ? '#fca5a5' : undefined }}>{late ? 'فات الموعد' : 'لم يُسلَّم'}</i>}</div>
          {graded && s.feedback && <p>ملاحظة المعلم: {s.feedback}</p>}</div>
        {!graded && <button className="exam-secondary" onClick={() => (open === a.id ? setOpen(null) : start(a))}>{s ? 'تعديل التسليم' : 'تسليم'}</button>}</div>
      {open === a.id && <div className="exam-admin" style={{ marginTop: 12 }}><label>إجابتك<textarea rows={4} value={body} maxLength={5000} onChange={e => setBody(e.target.value)} placeholder="اكتب حلّك هنا…"/></label>
        <label>أو أرفق ملفًا (PDF/صورة/Word حتى 8MB){s?.file_name && <small> · الحالي: {s.file_name}</small>}<input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.docx" onChange={e => setFile(e.target.files?.[0] || null)}/></label>
        {msg && <div className="achievement-demo-note">{msg}</div>}<div className="exam-admin-actions"><button type="button" onClick={() => submit(a)} disabled={busy}><Upload size={14}/> {busy ? 'جارٍ الإرسال…' : 'إرسال'}</button></div></div>}
    </article>; })}{!list.length && <div className="empty">لا توجد واجبات لفصلك حاليًا.</div>}{msg && !open && <div className="achievement-demo-note">{msg}</div>}</div>;
}

function Submissions({ a }) {
  const [rows, setRows] = useState([]);
  const [missing, setMissing] = useState([]);
  const [edit, setEdit] = useState({});
  const [msg, setMsg] = useState('');
  const load = async () => {
    const [s, st] = await Promise.all([supabase.from('submissions').select('*').eq('assignment_id', a.id).order('submitted_at'), supabase.from('profiles').select('id,full_name').eq('class_id', a.class_id).eq('role', 'student')]);
    setRows(s.data || []); const done = new Set((s.data || []).map(x => x.student_id)); setMissing((st.data || []).filter(p => !done.has(p.id)));
  };
  useEffect(() => { load(); }, [a.id]);
  const grade = async s => {
    const e = edit[s.id] || {}; const score = Number(e.score ?? s.score);
    const { error } = await supabase.rpc('grade_submission', { p_id: s.id, p_score: score, p_feedback: e.feedback ?? s.feedback ?? '' });
    setMsg(error ? (error.message.includes('bad_score') ? `الدرجة يجب أن تكون بين 0 و${a.max_score}.` : 'تعذر الحفظ.') : 'تم حفظ الدرجة.'); load();
  };
  return <div className="bank-panel">
    {rows.map(s => <div key={s.id} className="audit-row" style={{ display: 'block' }}><b>{s.student_name}</b><small> · {fmt(s.submitted_at)}{new Date(s.submitted_at) > new Date(a.due_at) ? ' (متأخر)' : ''}</small>
      {s.body && <p style={{ margin: '6px 0', whiteSpace: 'pre-wrap' }}>{s.body}</p>}{s.file_path && <FileLink bucket="submissions" path={s.file_path} name={s.file_name}/>}
      <div className="exam-admin-actions" style={{ marginTop: 8 }}><input type="number" min="0" max={a.max_score} step="0.5" className="role-select" style={{ width: 90 }} placeholder={`/${a.max_score}`} defaultValue={s.score ?? ''} onChange={e => setEdit(x => ({ ...x, [s.id]: { ...x[s.id], score: e.target.value } }))}/>
        <input className="role-select" style={{ flex: 1, minWidth: 140 }} placeholder="ملاحظة للطالب" defaultValue={s.feedback ?? ''} onChange={e => setEdit(x => ({ ...x, [s.id]: { ...x[s.id], feedback: e.target.value } }))}/>
        <button type="button" onClick={() => grade(s)}><Check size={14}/> {s.score === null ? 'تصحيح' : 'تحديث'}</button></div></div>)}
    {!rows.length && <div className="empty">لا توجد تسليمات بعد.</div>}
    {missing.length > 0 && <small style={{ color: '#fca5a5' }}>لم يسلّم ({missing.length}): {missing.map(m => m.full_name).join('، ')}</small>}
    {msg && <div className="achievement-demo-note">{msg}</div>}
  </div>;
}

function StaffView({ user }) {
  const classes = useClasses(user);
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(null);
  const load = async () => { const { data } = await supabase.from('assignments').select('*').order('created_at', { ascending: false }).limit(100); setList(data || []); };
  useEffect(() => { load(); const on = () => load(); window.addEventListener('nis-live', on); return () => window.removeEventListener('nis-live', on); }, []);
  const canCreate = user.role === 'admin' || user.role === 'teacher';
  const opts = classes.classes.map(c => ({ value: String(c.id), label: c.name }));
  return <>
    {canCreate && <AdminForm title="واجب جديد" submitLabel="نشر" fields={[
      { name: 'class_id', label: 'الفصل', options: opts.length ? opts : [{ value: '', label: 'لا توجد فصول' }], required: true }, { name: 'title', label: 'عنوان الواجب', required: true },
      { name: 'due_at', label: 'آخر موعد', type: 'datetime-local', required: true }, { name: 'max_score', label: 'الدرجة العظمى', type: 'number', required: true },
      { name: 'description', label: 'التعليمات', type: 'textarea', wide: true }]}
      onSubmit={async v => { const mx = Number(v.max_score); if (!(mx > 0 && mx <= 1000)) return { error: 'الدرجة العظمى بين 1 و1000.' };
        const { error } = await supabase.from('assignments').insert({ class_id: Number(v.class_id), title: v.title.trim(), description: v.description.trim() || null, due_at: new Date(v.due_at).toISOString(), max_score: mx, created_by: user.id });
        if (error) return { error: 'تعذر النشر. تأكد من تشغيل supabase/v16.sql وأن الفصل من فصولك.' }; load(); return {}; }}/>}
    <div className="section-list">{list.map(a => <article className="section-card" key={a.id} style={{ display: 'block' }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}><span className="section-card-icon"><NotebookPen size={20}/></span>
        <div style={{ flex: 1 }}><b>{a.title}<i className="class-tag">{classes.nameOf(a.class_id) || `فصل ${a.class_id}`}</i></b><small>آخر موعد: {fmt(a.due_at)} · من {a.max_score}</small>{a.description && <p>{a.description}</p>}</div>
        <button className="exam-secondary" onClick={() => setOpen(open === a.id ? null : a.id)}>{open === a.id ? 'إخفاء' : 'التسليمات'}</button>
        {(user.role === 'admin' || a.created_by === user.id) && <button className="section-del" aria-label="حذف" onClick={async () => { if (window.confirm('حذف الواجب وكل تسليماته؟')) { await supabase.from('assignments').delete().eq('id', a.id); load(); } }}><Trash2 size={15}/></button>}</div>
      {open === a.id && <Submissions a={a}/>}</article>)}{!list.length && <div className="empty">لا توجد واجبات بعد.</div>}</div></>;
}

export function HomeworkPage({ user }) {
  const staff = ['admin', 'moderator', 'teacher'].includes(user.role);
  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><NotebookPen size={13}/> HOMEWORK</span><h1>الواجبات</h1><p>{staff ? 'انشر واجبات لفصولك وصحّح التسليمات.' : 'واجبات فصلك: سلّم حلّك قبل الموعد واطّلع على درجتك.'}</p></div><div className="achievements-heading-icon"><NotebookPen size={36}/></div></div>
    {staff ? <StaffView user={user}/> : <StudentView user={user}/>}
  </div>;
}
