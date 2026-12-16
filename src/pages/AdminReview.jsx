import { FileLink } from '../components/FileLink';
import { AdminTools } from './AdminTools';
import React from 'react';
import { ShieldCheck, Clock3, ClipboardCheck, CheckCircle2, XCircle, ClipboardList } from 'lucide-react';
import { StudentManagement } from './StudentManagement';

export function AdminReview({ items, reviewed, onReview, userRole }) {
  const isAdmin = userRole === 'admin';
  return <div className="admin-page">
    <div className="admin-heading"><div><span className="eyebrow"><ShieldCheck size={13}/> ADMIN CONTROL CENTER</span><h1>مراجعة الإنجازات</h1><p>راجع طلبات الطلاب قبل اعتمادها وظهورها في المنصة.</p></div><div className="admin-heading-icon"><ClipboardList size={34}/></div></div>
    <div className="admin-summary"><div><span>طلبات معلّقة</span><b>{items.length}</b></div><div><span>تمت مراجعتها</span><b>{reviewed.length}</b></div><div><span>حالة النظام</span><b className="system-ready">تجريبي</b></div></div>
    <section className="panel review-panel"><div className="panel-title"><div><ClipboardCheck size={22}/><h2>طلبات بانتظار المراجعة</h2></div><span className="pending-count">{items.length} طلب</span></div>
      {items.length ? <div className="review-list">{items.map(item => <article className="review-card" key={item.id}><div className="review-card-top"><span className="review-category">{item.category}</span><small><Clock3 size={12}/>{item.submitted}</small></div><h3>{item.achievement}</h3><p>مقدم الطلب: <b>{item.student}</b></p>{item.details && <p className="review-details">{item.details}</p>}{item.attachmentPath && <FileLink bucket="attachments" path={item.attachmentPath} name={item.attachmentName}/>}<div className="review-actions"><button className="approve-btn" onClick={() => onReview(item.id, 'approved')}><CheckCircle2 size={16}/> اعتماد الإنجاز</button><button className="reject-btn" onClick={() => { const note = window.prompt('اكتب ملاحظة للطالب توضح سبب الرفض (اختياري):'); if (note !== null) onReview(item.id, 'rejected', note.trim()); }}><XCircle size={16}/> رفض الطلب</button></div></article>)}</div> : <div className="review-empty"><CheckCircle2 size={27}/><b>لا توجد طلبات معلّقة</b><span>تمت مراجعة جميع الطلبات.</span></div>}
    </section>
    <section className="panel reviewed-panel"><div className="panel-title"><div><ClipboardCheck size={21}/><h2>سجل المراجعة الحالي</h2></div></div>
      {reviewed.length ? <div className="reviewed-list">{reviewed.map(item => <div className="reviewed-row" key={item.id}><span>{item.student} — {item.achievement}{item.decisionNote && <small className="reviewed-note-detail">ملاحظة: {item.decisionNote}</small>}</span><b className={item.status === 'approved' ? 'approved-label' : 'rejected-label'}>{item.status === 'approved' ? 'تم الاعتماد' : 'مرفوض'}</b></div>)}</div> : <p className="reviewed-note">لم يتم اتخاذ أي قرارات بعد. قرارات المراجعة تُحفظ في القاعدة وتصل الطلاب فورًا.</p>}
    </section>
    {isAdmin && <StudentManagement />}
    <AdminTools role={userRole}/>
    <div className="admin-disclaimer"><ShieldCheck size={15}/> لوحة الإدارة متصلة بقاعدة البيانات: الاعتماد والرفض وإدارة الطلاب تُحفظ فعليًا.</div>
  </div>;
}
