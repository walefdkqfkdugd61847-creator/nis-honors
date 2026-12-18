import React from 'react';
import { Megaphone, Pin, Trash2 } from 'lucide-react';
import { AdminForm } from '../components/AdminForm';
import { useClasses, useRows, insertRow, deleteRow } from '../hooks';

export function AnnouncementsPage({ user }) {
  const classes = useClasses(user);
  const { rows, loading, failed, reload } = useRows('announcements');
  const isAdmin = user.role === 'admin';
  const isTeacher = user.role === 'teacher';
  const sorted = [...rows].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><Megaphone size={13}/> ANNOUNCEMENTS</span><h1>الإعلانات</h1><p>آخر الأخبار والتنبيهات من الإدارة.</p></div><div className="achievements-heading-icon"><Megaphone size={36}/></div></div>
    {failed && <div className="auth-error">تعذر تحميل البيانات. شغّل supabase/sections.sql.</div>}
    {(isAdmin || isTeacher) && <AdminForm title="نشر إعلان" fields={[{ name: 'title', label: 'العنوان', required: true }, { name: 'pinned', label: 'تثبيت في الأعلى', type: 'checkbox' }, { name: 'body', label: 'نص الإعلان', type: 'textarea', required: true, wide: true }, { name: 'class_id', label: 'موجّه لـ', options: classes.options, required: user.role === 'teacher' }]}
      submitLabel="نشر" onSubmit={async v => { const r = await insertRow('announcements', { title: v.title.trim(), body: v.body.trim(), pinned: v.pinned, created_by: user.id, class_id: v.class_id ? Number(v.class_id) : null }); if (!r.error) reload(); return r; }}/>}
    <div className="section-list">{sorted.map(a => <article className={`section-card ${a.pinned ? 'pinned' : ''}`} key={a.id}>
      <span className="section-card-icon">{a.pinned ? <Pin size={21}/> : <Megaphone size={21}/>}</span>
      <div><b>{a.title}{a.class_id && <i className="class-tag">{classes.nameOf(a.class_id)}</i>}</b><small>{new Date(a.created_at).toLocaleDateString('ar-EG', { dateStyle: 'medium' })}{a.pinned && ' · مثبّت'}</small><p>{a.body}</p></div>
      {(isAdmin || (isTeacher && a.created_by === user.id)) && <button className="section-del" aria-label="حذف" onClick={async () => { if (await deleteRow('announcements', a.id)) reload(); }}><Trash2 size={15}/></button>}
    </article>)}{!loading && !sorted.length && <div className="empty">لا توجد إعلانات بعد.</div>}</div>
  </div>;
}
