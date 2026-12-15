import { uploadFile, safeName } from '../api';
import React, { useState } from 'react';
import { Award, ChevronLeft, ShieldCheck, Trophy, CheckCircle2 } from 'lucide-react';

export function AchievementSubmission({ user, onSubmit }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('تفوق أكاديمي');
  const [details, setDetails] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const submit = async (event) => {
    event.preventDefault(); setError(''); setMessage('');
    if (title.trim().length < 4 || details.trim().length < 12) { setError('اكتب عنوانًا واضحًا ووصفًا لا يقل عن 12 حرفًا.'); return; }
    let attachmentPath = '', attachmentName = '';
    if (file) {
      if (file.size > 5 * 1024 * 1024) { setError('حجم المرفق أكبر من 5MB.'); return; }
      setBusy(true); attachmentPath = `${user.id}/${Date.now()}-${safeName(file.name)}`; attachmentName = file.name;
      const up = await uploadFile('attachments', attachmentPath, file);
      if (up.error) { setBusy(false); setError('تعذر رفع المرفق (PDF أو صورة حتى 5MB). تأكد من تشغيل supabase/storage.sql.'); return; }
    }
    const item = { attachmentPath, attachmentName, id: `student-${Date.now()}`, student: user.name, studentEmail: user.email, achievement: title.trim(), category, details: details.trim(), submitted: new Date().toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }), status: 'pending' };
    await onSubmit(item); setBusy(false); setFile(null); setTitle(''); setDetails(''); setCategory('تفوق أكاديمي');
    setMessage('تم إرسال إنجازك بنجاح، وهو الآن في انتظار مراجعة الإدارة.');
  };
  return <div className="achievement-submit-page">
    <div className="achievements-heading"><div><span className="eyebrow"><Award size={13}/> SHARE YOUR SUCCESS</span><h1>تقديم إنجاز جديد</h1><p>وثّق نجاحك وأرسله للمراجعة قبل ظهوره في سجل إنجازات NIS.</p></div><div className="achievements-heading-icon"><Trophy size={36}/></div></div>
    <section className="panel achievement-submit-panel"><div className="panel-title"><div><Award size={21}/><h2>بيانات الإنجاز</h2></div><span className="review-category">طلب جديد</span></div>
      <form className="achievement-submit-form" onSubmit={submit}>
        <label>عنوان الإنجاز<input value={title} onChange={e => setTitle(e.target.value)} maxLength={90} placeholder="مثال: الحصول على المركز الأول في..." required/></label>
        <label>تصنيف الإنجاز<select value={category} onChange={e => setCategory(e.target.value)}><option>تفوق أكاديمي</option><option>نتيجة اختبار</option><option>مشروع دراسي</option><option>نشاط طلابي</option><option>مسابقة أو فعالية</option><option>شهادة أو دورة</option></select></label>
        <label className="achievement-details-field">تفاصيل الإنجاز<textarea value={details} onChange={e => setDetails(e.target.value)} rows={5} maxLength={700} placeholder="اكتب تفاصيل الإنجاز، وما الذي حققته، وأي معلومات تساعد فريق المراجعة..." required/></label>
        <label className="achievement-details-field">مرفق اختياري (صورة أو PDF حتى 5MB)<input type="file" key={file ? 'f' : 'n'} accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={e => setFile(e.target.files?.[0] || null)}/></label>
        <div className="achievement-submit-footer"><span>{details.length}/700 حرف</span><button type="submit" disabled={busy}>{busy ? 'جارٍ الإرسال…' : 'إرسال للمراجعة'} <ChevronLeft size={16}/></button></div>
        {error && <p className="achievement-form-error" role="alert">{error}</p>}{message && <p className="achievement-form-success" role="status"><CheckCircle2 size={16}/>{message}</p>}
      </form></section>
    <div className="achievement-demo-note"><ShieldCheck size={15}/> لن يظهر الإنجاز للعامة بمجرد إرساله. يجب أن يراجعه المدير أو المشرف أولًا. تُحفظ طلباتك في القاعدة، وتصلك إشعارات بقرار المراجعة.</div>
  </div>;
}
