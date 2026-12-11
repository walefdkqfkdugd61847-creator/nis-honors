import React, { useState } from 'react';
import { Library, ExternalLink, Search, Trash2 } from 'lucide-react';
import { AdminForm } from '../components/AdminForm';
import { useRows, insertRow, deleteRow } from '../hooks';

export function LibraryPage({ user }) {
  const { rows, loading, failed, reload } = useRows('library_items');
  const [term, setTerm] = useState('');
  const isAdmin = user.role === 'admin';
  const shown = rows.filter(r => `${r.title} ${r.subject || ''} ${r.description || ''}`.toLowerCase().includes(term.trim().toLowerCase()));
  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><Library size={13}/> STUDY LIBRARY</span><h1>المكتبة</h1><p>ملخصات وملفات المواد في مكان واحد.</p></div><div className="achievements-heading-icon"><Library size={36}/></div></div>
    {failed && <div className="auth-error">تعذر تحميل البيانات. شغّل supabase/sections.sql.</div>}
    {isAdmin && <AdminForm title="إضافة مرجع" fields={[{ name: 'title', label: 'العنوان', required: true }, { name: 'subject', label: 'المادة' },
      { name: 'url', label: 'رابط الملف (Google Drive أو غيره)', type: 'url', required: true, placeholder: 'https://', wide: true }, { name: 'description', label: 'وصف مختصر', type: 'textarea', wide: true }]}
      onSubmit={async v => { if (!/^https?:\/\//i.test(v.url.trim())) return { error: 'الرابط يجب أن يبدأ بـ https://' };
        const r = await insertRow('library_items', { title: v.title.trim(), subject: v.subject.trim() || null, description: v.description.trim() || null, url: v.url.trim(), created_by: user.id }); if (!r.error) reload(); return r; }}/>}
    <label className="achievement-search"><Search size={15}/><input value={term} onChange={e => setTerm(e.target.value)} placeholder="ابحث في المكتبة"/></label>
    <div className="section-list">{shown.map(r => <article className="section-card" key={r.id}>
      <span className="section-card-icon"><Library size={21}/></span>
      <div><b>{r.title}</b>{r.subject && <div className="section-tags"><i>{r.subject}</i></div>}{r.description && <p>{r.description}</p>}
        <a className="section-link" href={r.url} target="_blank" rel="noopener noreferrer">فتح الملف <ExternalLink size={13}/></a></div>
      {isAdmin && <button className="section-del" aria-label="حذف" onClick={async () => { if (await deleteRow('library_items', r.id)) reload(); }}><Trash2 size={15}/></button>}
    </article>)}{!loading && !shown.length && <div className="empty">لا توجد مراجع مطابقة.</div>}</div>
  </div>;
}
