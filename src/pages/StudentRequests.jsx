import React from 'react';
import { ShieldCheck, Clock3, ClipboardCheck, CheckCircle2, XCircle, ClipboardList } from 'lucide-react';

export function StudentRequests({ user, pending, reviewed }) {
  const minePending = pending.filter(item => item.studentEmail
    ? item.studentEmail.toLowerCase() === (user.email || '').toLowerCase()
    : item.student.toLowerCase() === (user.name || '').toLowerCase());
  const mineReviewed = reviewed.filter(item => item.studentEmail
    ? item.studentEmail.toLowerCase() === (user.email || '').toLowerCase()
    : item.student.toLowerCase() === (user.name || '').toLowerCase());
  const all = [...minePending.map(item => ({ ...item, status: 'pending' })), ...mineReviewed]
    .sort((a, b) => String(b.id).localeCompare(String(a.id)));
  const statusText = status => status === 'approved' ? 'تم الاعتماد' : status === 'rejected' ? 'مرفوض' : 'قيد المراجعة';
  return <div className="student-requests-page">
    <div className="achievements-heading"><div><span className="eyebrow"><ClipboardList size={13}/> MY SUBMISSIONS</span><h1>طلباتي</h1><p>تابع حالة الإنجازات التي أرسلتها إلى فريق المراجعة.</p></div><div className="achievements-heading-icon"><ClipboardCheck size={36}/></div></div>
    <div className="student-requests-summary">
      <div><span>كل الطلبات</span><b>{all.length}</b></div>
      <div><span>قيد المراجعة</span><b>{minePending.length}</b></div>
      <div><span>تم اعتمادها</span><b>{mineReviewed.filter(item => item.status === 'approved').length}</b></div>
    </div>
    <section className="panel student-requests-panel">
      <div className="panel-title"><div><ClipboardList size={21}/><h2>سجل تقديماتي</h2></div><span className="grades-count">{all.length} طلب</span></div>
      {all.length ? <div className="student-request-list">{all.map(item => <article className="student-request-card" key={item.id}>
        <div className="student-request-top"><span className="review-category">{item.category || 'إنجاز طلابي'}</span><span className={`student-request-status ${item.status}`}>{item.status === 'approved' ? <CheckCircle2 size={14}/> : item.status === 'rejected' ? <XCircle size={14}/> : <Clock3 size={14}/>} {statusText(item.status)}</span></div>
        <h3>{item.achievement}</h3><p>{item.details || 'لا توجد تفاصيل إضافية.'}</p>{item.decisionNote && <div className="student-decision-note"><b>ملاحظة المراجع:</b> {item.decisionNote}</div>}<small>{item.reviewedAt ? `تاريخ المراجعة: ${item.reviewedAt}` : item.submitted || 'تاريخ الإرسال غير متاح'}</small>
      </article>)}</div> : <div className="student-requests-empty"><ClipboardList size={28}/><b>لسه مفيش طلبات</b><span>لما تقدم إنجاز جديد، هتقدر تتابع حالته من هنا.</span></div>}
    </section>
    <div className="achievement-demo-note"><ShieldCheck size={15}/> الحالات المعروضة مرتبطة بسجل المراجعة المحلي على هذا الجهاز، وليست تحديثات من خادم مركزي.</div>
  </div>;
}
