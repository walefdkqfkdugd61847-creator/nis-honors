import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, X } from 'lucide-react';
import { supabase } from '../supabase';

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const cairoNow = () => {
  const d = new Date();
  const wd = d.toLocaleDateString('en-US', { timeZone: 'Africa/Cairo', weekday: 'short' });
  const hm = d.toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' });
  return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(wd), hm };
};
const t5 = v => (v ? String(v).slice(0, 5) : '');

function CellEditor({ cell, onSave, onDelete, onClose }) {
  const [f, setF] = useState({ subject: cell.row?.subject || '', teacher_name: cell.row?.teacher_name || '', room: cell.row?.room || '', start_time: t5(cell.row?.start_time), end_time: t5(cell.row?.end_time) });
  return <div className="frame-overlay" onClick={onClose} role="dialog" aria-modal="true"><div className="frame-modal comments-modal" onClick={e => e.stopPropagation()} style={{ gap: 8 }}>
    <button className="certificate-modal-close" onClick={onClose} aria-label="إغلاق"><X size={18}/></button>
    <h2>{DAYS[cell.weekday]} — الحصة {cell.period}</h2>
    <div className="exam-admin" style={{ width: '100%', textAlign: 'right' }}>
      <label>المادة<input value={f.subject} maxLength={60} onChange={e => setF({ ...f, subject: e.target.value })}/></label>
      <label>المعلم<input value={f.teacher_name} maxLength={60} onChange={e => setF({ ...f, teacher_name: e.target.value })}/></label>
      <label>القاعة<input value={f.room} maxLength={30} onChange={e => setF({ ...f, room: e.target.value })}/></label>
      <div className="exam-admin-grid"><label>من<input type="time" value={f.start_time} onChange={e => setF({ ...f, start_time: e.target.value })}/></label><label>إلى<input type="time" value={f.end_time} onChange={e => setF({ ...f, end_time: e.target.value })}/></label></div>
      <div className="exam-admin-actions"><button type="button" onClick={() => f.subject.trim() && onSave(f)}>حفظ</button>{cell.row && <button type="button" className="exam-secondary" onClick={onDelete}>حذف الحصة</button>}</div>
    </div></div></div>;
}

export function TimetablePage({ user }) {
  const staff = ['admin', 'moderator', 'teacher'].includes(user.role);
  const canEdit = user.role === 'admin' || user.role === 'teacher';
  const [classes, setClasses] = useState([]);
  const [cls, setCls] = useState('');
  const [rows, setRows] = useState([]);
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState('');
  const now = useMemo(cairoNow, []);

  useEffect(() => {
    (async () => {
      let list = [];
      if (user.role === 'student') { const { data } = await supabase.from('profiles').select('class_id').eq('id', user.id).maybeSingle(); if (data?.class_id) { const c = await supabase.from('classes').select('id,name').eq('id', data.class_id); list = c.data || []; } }
      else if (user.role === 'parent') { const { data } = await supabase.rpc('my_children'); const ids = [...new Set((data || []).map(k => k.class_id).filter(Boolean))]; if (ids.length) { const c = await supabase.from('classes').select('id,name').in('id', ids); list = c.data || []; } }
      else if (user.role === 'teacher') { const { data } = await supabase.from('teacher_classes').select('classes(id,name)'); list = (data || []).map(r => r.classes).filter(Boolean); }
      else { const { data } = await supabase.from('classes').select('id,name').order('name'); list = data || []; }
      setClasses(list); if (list[0]) setCls(String(list[0].id));
    })();
  }, [user.id, user.role]);

  const load = async () => { if (!cls) return setRows([]); const { data } = await supabase.from('timetable').select('*').eq('class_id', Number(cls)); setRows(data || []); };
  useEffect(() => { load(); const on = () => load(); window.addEventListener('nis-live', on); return () => window.removeEventListener('nis-live', on); }, [cls]);

  const byKey = Object.fromEntries(rows.map(r => [`${r.weekday}-${r.period}`, r]));
  const maxPeriod = Math.max(7, ...rows.map(r => r.period));
  const days = rows.some(r => r.weekday === 5 || r.weekday === 6) ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4];
  const todayRows = rows.filter(r => r.weekday === now.day).sort((a, b) => a.period - b.period);
  const current = todayRows.find(r => r.start_time && r.end_time && t5(r.start_time) <= now.hm && now.hm < t5(r.end_time));
  const next = todayRows.find(r => r.start_time && t5(r.start_time) > now.hm);

  const save = async f => {
    const row = { class_id: Number(cls), weekday: edit.weekday, period: edit.period, subject: f.subject.trim(), teacher_name: f.teacher_name.trim() || null, room: f.room.trim() || null, start_time: f.start_time || null, end_time: f.end_time || null };
    const { error } = await supabase.from('timetable').upsert(row, { onConflict: 'class_id,weekday,period' });
    setMsg(error ? 'تعذر الحفظ. تأكد من تشغيل supabase/v17.sql وأن الفصل من فصولك.' : 'تم الحفظ.'); setEdit(null); load();
  };
  const del = async () => { await supabase.from('timetable').delete().eq('id', edit.row.id); setEdit(null); load(); };

  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><CalendarClock size={13}/> TIMETABLE</span><h1>جدول الحصص</h1><p>{canEdit ? 'اضغط على أي خانة لإضافة الحصة أو تعديلها.' : 'جدولك الأسبوعي.'}</p></div><div className="achievements-heading-icon"><CalendarClock size={36}/></div></div>
    {classes.length > 1 || staff ? <label className="exam-admin" style={{ display: 'block' }}>الفصل<select value={cls} onChange={e => setCls(e.target.value)}>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label> : null}
    {!classes.length && <div className="achievement-demo-note">{user.role === 'student' ? 'لم يُعيَّن لك فصل بعد. تواصل مع الإدارة.' : 'لا توجد فصول متاحة.'}</div>}
    {(current || next) && <div className="deal-banner" style={{ borderColor: '#34d39988' }}><b>{current ? '📍 الحصة الآن' : '⏭ الحصة التالية'}</b><span>{(current || next).subject}{(current || next).room ? ` — قاعة ${(current || next).room}` : ''} · {t5((current || next).start_time)}–{t5((current || next).end_time)}</span></div>}
    {msg && <div className="achievement-demo-note" role="status">{msg}</div>}
    <div className="tt-wrap"><table className="tt"><thead><tr><th>#</th>{days.map(d => <th key={d} className={d === now.day ? 'today' : ''}>{DAYS[d]}</th>)}</tr></thead>
      <tbody>{Array.from({ length: maxPeriod }, (_, i) => i + 1).map(p => <tr key={p}><th>{p}</th>{days.map(d => { const r = byKey[`${d}-${p}`]; const live = current && r && current.id === r.id;
        return <td key={d} className={`${d === now.day ? 'today' : ''} ${live ? 'live' : ''} ${canEdit ? 'editable' : ''}`} onClick={canEdit ? () => setEdit({ weekday: d, period: p, row: r }) : undefined}>
          {r ? <><b>{r.subject}</b>{r.room && <small>قاعة {r.room}</small>}{r.start_time && <small>{t5(r.start_time)}–{t5(r.end_time)}</small>}</> : canEdit ? <span className="tt-add">＋</span> : null}</td>; })}</tr>)}</tbody></table></div>
    {edit && <CellEditor cell={edit} onSave={save} onDelete={del} onClose={() => setEdit(null)}/>}
  </div>;
}
