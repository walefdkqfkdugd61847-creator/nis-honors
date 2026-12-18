import React, { useEffect, useState } from 'react';
import { CalendarCheck, Check } from 'lucide-react';
import { supabase } from '../supabase';

const ST = { present: ['حاضر', '#34d399'], late: ['متأخر', '#fbbf24'], absent: ['غائب', '#f87171'], excused: ['بعذر', '#60a5fa'] };
const todayCairo = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });

function StaffView({ user }) {
  const [classes, setClasses] = useState([]);
  const [cls, setCls] = useState('');
  const [day, setDay] = useState(todayCairo());
  const [students, setStudents] = useState([]);
  const [rec, setRec] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const q = user.role === 'teacher' ? supabase.from('teacher_classes').select('classes(id,name)').then(({ data }) => (data || []).map(r => r.classes).filter(Boolean)) : supabase.from('classes').select('id,name').order('name').then(({ data }) => data || []);
    q.then(list => { setClasses(list); if (list[0]) setCls(String(list[0].id)); });
  }, []);
  useEffect(() => {
    if (!cls) return;
    (async () => {
      const [st, at] = await Promise.all([
        supabase.from('profiles').select('id, full_name').eq('class_id', Number(cls)).eq('role', 'student').order('full_name'),
        supabase.from('attendance').select('student_id,status,note').eq('day', day)]);
      setStudents(st.data || []);
      setRec(Object.fromEntries((at.data || []).map(r => [r.student_id, { status: r.status, note: r.note || '' }])));
    })();
  }, [cls, day]);
  const set = (id, patch) => setRec(r => ({ ...r, [id]: { status: 'present', note: '', ...r[id], ...patch } }));
  const allPresent = () => setRec(Object.fromEntries(students.map(s => [s.id, { status: 'present', note: '' }])));
  const save = async () => {
    setBusy(true);
    const rows = students.filter(s => rec[s.id]).map(s => ({ student_id: s.id, status: rec[s.id].status, note: rec[s.id].note }));
    const { data, error } = await supabase.rpc('mark_attendance', { p_class: Number(cls), p_day: day, p_rows: rows });
    setBusy(false);
    setMsg(error ? (error.message.includes('future_date') ? 'لا يمكن تسجيل حضور ليوم قادم.' : 'تعذر الحفظ. تأكد من تشغيل supabase/v14.sql.') : `تم حفظ حضور ${data} طالب.`);
  };
  return <>
    <section className="panel exam-admin"><div className="exam-admin-grid">
      <label>الفصل<select value={cls} onChange={e => setCls(e.target.value)}>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label>اليوم<input type="date" max={todayCairo()} value={day} onChange={e => setDay(e.target.value)}/></label></div>
      {!classes.length && <div className="achievement-demo-note">لا توجد فصول. أنشئ فصلًا من لوحة التحكم وعيّن الطلاب له.</div>}
      <div className="exam-admin-actions"><button type="button" className="exam-secondary" onClick={allPresent}><Check size={14}/> الكل حاضر</button><button type="button" onClick={save} disabled={busy || !students.length}>{busy ? 'جارٍ الحفظ…' : 'حفظ الحضور'}</button></div>
      {msg && <div className="achievement-demo-note" role="status">{msg}</div>}</section>
    <div className="section-list">{students.map(s => <article className="section-card" key={s.id}><div><b>{s.full_name}</b>
      <div className="att-chips">{Object.entries(ST).map(([k, [l, c]]) => <button type="button" key={k} className={rec[s.id]?.status === k ? 'on' : ''} style={{ '--c': c }} onClick={() => set(s.id, { status: k })}>{l}</button>)}</div>
      {rec[s.id] && rec[s.id].status !== 'present' && <input className="att-note" value={rec[s.id].note} maxLength={200} onChange={e => set(s.id, { note: e.target.value })} placeholder="ملاحظة (اختياري)"/>}</div></article>)}
      {cls && !students.length && <div className="empty">لا يوجد طلاب في هذا الفصل.</div>}</div></>;
}

function StudentView({ user }) {
  const [rows, setRows] = useState([]);
  useEffect(() => { supabase.from('attendance').select('day,status,note').eq('student_id', user.id).order('day', { ascending: false }).limit(120).then(({ data }) => setRows(data || [])); }, [user.id]);
  const count = k => rows.filter(r => r.status === k).length;
  const attended = count('present') + count('late') + count('excused');
  const pct = rows.length ? Math.round((attended / rows.length) * 100) : null;
  return <>
    <div className="an-stats">{[['حاضر', count('present')], ['متأخر', count('late')], ['غائب', count('absent')], ['بعذر', count('excused')]].map(([l, v]) => <div key={l}><b>{v}</b><span>{l}</span></div>)}<div><b>{pct === null ? '—' : `${pct}%`}</b><span>نسبة الحضور</span></div></div>
    <section className="panel"><div className="panel-title"><div><CalendarCheck size={20}/><h2>آخر الأيام</h2></div></div>
      <div className="section-list">{rows.slice(0, 30).map(r => <div className="audit-row" key={r.day}><span>{new Date(r.day).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })}{r.note ? ` — ${r.note}` : ''}</span><b style={{ color: ST[r.status][1] }}>{ST[r.status][0]}</b></div>)}{!rows.length && <div className="empty">لم يُسجَّل لك حضور بعد.</div>}</div></section></>;
}

export function AttendancePage({ user }) {
  const staff = ['admin', 'moderator', 'teacher'].includes(user.role);
  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><CalendarCheck size={13}/> ATTENDANCE</span><h1>الحضور والغياب</h1><p>{staff ? 'سجّل حضور الفصل اليومي.' : 'سجل حضورك ونسبة انتظامك.'}</p></div><div className="achievements-heading-icon"><CalendarCheck size={36}/></div></div>
    {staff ? <StaffView user={user}/> : <StudentView user={user}/>}
  </div>;
}
