import React, { useState } from 'react';
import { Library, ExternalLink, Search, Trash2 } from 'lucide-react';
import { AdminForm } from '../components/AdminForm';
import { useClasses, useRows, insertRow, deleteRow } from '../hooks';
import { uploadFile, removeFile, safeName } from '../api';
import { FileLink } from '../components/FileLink';

export function LibraryPage({ user }) {
  const classes = useClasses(user);
  const { rows, loading, failed, reload } = useRows('library_items');
  const [term, setTerm] = useState('');
  const isAdmin = user.role === 'admin';
  const isTeacher = user.role === 'teacher';
  const shown = rows.filter(r => `${r.title} ${r.subject || ''} ${r.description || ''}`.toLowerCase().includes(term.trim().toLowerCase()));
  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><Library size={13}/> STUDY LIBRARY</span><h1>المكتبة</h1><p>ملخصات وملفات المواد في مكان واحد.</p></div><div className="achievements-heading-icon"><Library size={36}/></div></div>
    {failed && <div className="auth-error">تعذر تحميل البيانات. شغّل supabase/sections.sql.</div>}
    {(isAdmin || isTeacher) && <AdminForm title="إضافة مرجع" fields={[{ name: 'title', label: 'العنوان', required: true }, { name: 'subject', label: 'المادة' },
      ...(isAdmin ? [{ name: 'file', label: 'رفع ملف (PDF أو صورة أو Word/PowerPoint، حتى 10MB)', type: 'file', accept: '.pdf,.png,.jpg,.jpeg,.webp,.txt,.docx,.pptx', wide: true }] : []),
      { name: 'url', label: 'أو رابط خارجي (Google Drive مثلًا)', type: 'url', placeholder: 'https://', wide: true }, { name: 'description', label: 'وصف مختصر', type: 'textarea', wide: true }, { name: 'class_id', label: 'موجّه لـ', options: classes.options, required: user.role === 'teacher' }]}
      onSubmit={async v => {
        const url = v.url.trim();
        if (!v.file && !url) return { error: 'ارفع ملفًا أو ضع رابطًا.' };
        if (url && !/^https?:\/\//i.test(url)) return { error: 'الرابط يجب أن يبدأ بـ https://' };
        let file_path = null, file_name = null;
        if (v.file) {
          if (v.file.size > 10 * 1024 * 1024) return { error: 'حجم الملف أكبر من 10MB.' };
          file_path = `${Date.now()}-${safeName(v.file.name)}`; file_name = v.file.name;
          const up = await uploadFile('library', file_path, v.file);
          if (up.error) return { error: 'تعذر رفع الملف. تأكد من تشغيل supabase/storage.sql ونوع الملف.' };
        }
        const r = await insertRow('library_items', { title: v.title.trim(), subject: v.subject.trim() || null, description: v.description.trim() || null, url: url || null, file_path, file_name, created_by: user.id, class_id: v.class_id ? Number(v.class_id) : null });
        if (r.error && file_path) await removeFile('library', file_path);
        if (!r.error) reload(); return r; }}/>}
    <label className="achievement-search"><Search size={15}/><input value={term} onChange={e => setTerm(e.target.value)} placeholder="ابحث في المكتبة"/></label>
    <div className="section-list">{shown.map(r => <article className="section-card" key={r.id}>
      <span className="section-card-icon"><Library size={21}/></span>
      <div><b>{r.title}{r.class_id && <i className="class-tag">{classes.nameOf(r.class_id)}</i>}</b>{r.subject && <div className="section-tags"><i>{r.subject}</i></div>}{r.description && <p>{r.description}</p>}
        <div className="section-actions-row">{r.file_path && <FileLink bucket="library" path={r.file_path} name={`تنزيل: ${r.file_name || 'الملف'}`} icon="down"/>}{r.url && <a className="section-link" href={r.url} target="_blank" rel="noopener noreferrer">فتح الرابط <ExternalLink size={13}/></a>}</div></div>
      {(isAdmin || (isTeacher && r.created_by === user.id)) && <button className="section-del" aria-label="حذف" onClick={async () => { if (await deleteRow('library_items', r.id)) { if (r.file_path) removeFile('library', r.file_path); reload(); } }}><Trash2 size={15}/></button>}
    </article>)}{!loading && !shown.length && <div className="empty">لا توجد مراجع مطابقة.</div>}</div>
  </div>;
}
