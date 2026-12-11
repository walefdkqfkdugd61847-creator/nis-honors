import React, { useState } from 'react';
import { Award, ChevronLeft, FileBadge, Search, ShieldCheck, X, FileText } from 'lucide-react';

export function CertificatesPage({ user }) {
  const [term, setTerm] = useState('');
  const [selected, setSelected] = useState(null);
  const mine = certificateData.filter(item => user.role === 'admin' || item.recipient.toLowerCase() === (user.name || '').toLowerCase());
  const visible = mine.filter(item => `${item.id} ${item.title} ${item.course} ${item.recipient}`.toLowerCase().includes(term.toLowerCase()));
  const printCertificate = () => window.print();
  return <div className="certificates-page">
    <div className="achievements-heading"><div><span className="eyebrow"><FileBadge size={13}/> CERTIFICATE CENTER</span><h1>الشهادات الأكاديمية</h1><p>استعرض شهادات التقدير والتميز الصادرة ضمن النسخة التجريبية.</p></div><div className="achievements-heading-icon"><Award size={36}/></div></div>
    <div className="certificate-page-tools"><label className="achievement-search"><Search size={16}/><input value={term} onChange={e => setTerm(e.target.value)} placeholder="ابحث برقم الشهادة أو المادة أو الاسم"/></label><span>{visible.length} شهادة</span></div>
    {visible.length ? <div className="certificate-gallery">{visible.map(item => <article className="certificate-tile" key={item.id}><div className="certificate-tile-art"><div className="certificate-tile-inner"><span>NIS HONORS</span><Award size={34}/><b>شهادة تقدير</b><small>{item.title}</small><i>✦</i></div></div><div className="certificate-tile-info"><span className="certificate-number">{item.id}</span><h3>{item.title}</h3><p>{item.course}</p><small>{item.date}</small><button onClick={() => setSelected(item)}>معاينة الشهادة <ChevronLeft size={15}/></button></div></article>)}</div> : <div className="achievement-no-results">لا توجد شهادات مطابقة لحسابك أو لعبارة البحث.</div>}
    <div className="achievement-demo-note"><ShieldCheck size={15}/> هذه شهادات تجريبية للعرض فقط، وليست مستندات رسمية أو موثقة من الكلية.</div>
    {selected && <div className="certificate-modal-backdrop" role="presentation" onClick={() => setSelected(null)}><section className="certificate-modal" role="dialog" aria-modal="true" aria-labelledby="certificate-modal-title" onClick={e => e.stopPropagation()}><button className="certificate-modal-close" onClick={() => setSelected(null)} aria-label="إغلاق"><X size={19}/></button><div className="printable-certificate"><span className="print-cert-brand">NIS HONORS</span><Award size={43}/><h2 id="certificate-modal-title">{selected.title}</h2><p>تُمنح هذه الشهادة إلى</p><h3>{selected.recipient}</h3><p>تقديرًا لـ {selected.distinction} في</p><strong>{selected.course}</strong><span className="print-cert-date">{selected.date}</span><span className="print-cert-id">Certificate ID: {selected.id}</span></div><div className="certificate-modal-actions"><button onClick={printCertificate}><FileText size={16}/> طباعة / حفظ PDF</button><button className="secondary" onClick={() => setSelected(null)}>إغلاق</button></div></section></div>}
  </div>;
}

export const certificateData = [
  { id: 'NIS-2026-001', title: 'شهادة تفوق أكاديمي', course: 'Data Structures', recipient: 'Mohamed', date: '10 ديسمبر 2026', distinction: 'الدرجة النهائية' },
  { id: 'NIS-2026-002', title: 'شهادة أداء متميز', course: 'Object-Oriented Programming', recipient: 'Mohamed', date: '9 ديسمبر 2026', distinction: 'أداء متميز في الاختبار' },
  { id: 'NIS-2026-003', title: 'شهادة إتمام مشروع', course: 'Database Systems', recipient: 'Ahmed Hassan', date: '8 ديسمبر 2026', distinction: 'إتمام المشروع الدراسي' },
];
