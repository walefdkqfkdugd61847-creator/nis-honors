import React from 'react';
import { CalendarDays, Trash2, ClipboardCheck, FileText, PartyPopper } from 'lucide-react';
import { AdminForm } from '../components/AdminForm';
import { useClasses, useRows, insertRow, deleteRow, dayFmt } from '../hooks';

const kindIcon = { 'امتحان': ClipboardCheck, 'تسليم': FileText, 'فعالية': PartyPopper };

export function CalendarPage({ user }) {
  const classes = useClasses(user);
  const { rows, loading, failed, reload } = useRows('events', 'starts_at', true);
  const isAdmin = user.role === 'admin';
  const isTeacher = user.role === 'teacher';
  const now = Date.now() - 24 * 3600 * 1000;
  const upcoming = rows.filter(e => new Date(e.starts_at).getTime() >= now);
  const past = rows.filter(e => new Date(e.starts_at).getTime() < now).reverse().slice(0, 5);
  const card = (e, dim) => { const Icon = kindIcon[e.kind] || CalendarDays; return <article className={`section-card ${dim ? 'dim' : ''}`} key={e.id}>
    <span className="section-card-icon"><Icon size={22}/></span>
    <div><b>{e.title}{e.class_id && <i className="class-tag">{classes.nameOf(e.class_id)}</i>}</b><small>{dayFmt(e.starts_at)} · {new Date(e.starts_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</small>
      <div className="section-tags"><i>{e.kind}</i>{e.subject && <i>{e.subject}</i>}</div>{e.details && <p>{e.details}</p>}</div>
    {(isAdmin || (isTeacher && e.created_by === user.id)) && <button className="section-del" aria-label="حذف" onClick={async () => { if (await deleteRow('events', e.id)) reload(); }}><Trash2 size={15}/></button>}
  </article>; };
  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><CalendarDays size={13}/> ACADEMIC CALENDAR</span><h1>التقويم والمواعيد</h1><p>الامتحانات والتسليمات والفعاليات القادمة.</p></div><div className="achievements-heading-icon"><CalendarDays size={36}/></div></div>
    {failed && <div className="auth-error">تعذر تحميل البيانات. شغّل supabase/sections.sql.</div>}
    {(isAdmin || isTeacher) && <AdminForm title="إضافة موعد" fields={[
      { name: 'title', label: 'العنوان', required: true }, { name: 'kind', label: 'النوع', options: ['امتحان', 'تسليم', 'فعالية'] },
      { name: 'subject', label: 'المادة (اختياري)' }, { name: 'starts_at', label: 'التاريخ والوقت', type: 'datetime-local', required: true },
      { name: 'details', label: 'تفاصيل (اختياري)', type: 'textarea', wide: true }, { name: 'class_id', label: 'موجّه لـ', options: classes.options, required: user.role === 'teacher' }]}
      onSubmit={async v => { const r = await insertRow('events', { title: v.title.trim(), kind: v.kind, subject: v.subject.trim() || null, details: v.details.trim() || null, starts_at: new Date(v.starts_at).toISOString(), created_by: user.id, class_id: v.class_id ? Number(v.class_id) : null }); if (!r.error) reload(); return r; }}/>}
    <section className="panel"><div className="panel-title"><div><CalendarDays size={20}/><h2>القادم</h2></div></div>
      <div className="section-list">{upcoming.map(e => card(e))}{!loading && !upcoming.length && <div className="empty">لا توجد مواعيد قادمة.</div>}</div></section>
    {past.length > 0 && <section className="panel"><div className="panel-title"><div><h2>مضى مؤخرًا</h2></div></div><div className="section-list">{past.map(e => card(e, true))}</div></section>}
  </div>;
}
