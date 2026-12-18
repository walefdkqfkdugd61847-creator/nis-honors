import { certificatesFrom } from '../derive';
import React, { useState } from 'react';
import { CertQR } from '../components/CertQR';
import { Award, ChevronLeft, FileBadge, Search, ShieldCheck, X, FileText } from 'lucide-react';

export function CertificatesPage({ user, approved = [] }) {
  const certificateData = certificatesFrom(approved);
  const [term, setTerm] = useState('');
  const [selected, setSelected] = useState(null);
  const mine = certificateData.filter(item => ['admin', 'moderator', 'teacher'].includes(user.role) || item.recipient.toLowerCase() === (user.name || '').toLowerCase());
  const visible = mine.filter(item => `${item.id} ${item.title} ${item.course} ${item.recipient}`.toLowerCase().includes(term.toLowerCase()));
  const [pdfBusy, setPdfBusy] = useState(false);
  const printCertificate = () => window.print();
  const downloadPdf = async () => {
    const node = document.querySelector('.printable-certificate'); if (!node) return;
    setPdfBusy(true);
    try {
      const [{ toPng }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')]);
      const img = await toPng(node, { pixelRatio: 2, backgroundColor: '#ffffff', cacheBust: true });
      const w = node.offsetWidth, h = node.offsetHeight;
      const pdf = new jsPDF({ orientation: w >= h ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
      const pw = pdf.internal.pageSize.getWidth() - 48, ph = pdf.internal.pageSize.getHeight() - 48;
      const k = Math.min(pw / w, ph / h); const dw = w * k, dh = h * k;
      pdf.addImage(img, 'PNG', (pdf.internal.pageSize.getWidth() - dw) / 2, (pdf.internal.pageSize.getHeight() - dh) / 2, dw, dh);
      pdf.save(`NIS-certificate-${selected?.id || 'cert'}.pdf`);
    } catch { window.alert('تعذر إنشاء ملف PDF. جرّب زر الطباعة ثم «حفظ كـ PDF».'); }
    setPdfBusy(false);
  };
  return <div className="certificates-page">
    <div className="achievements-heading"><div><span className="eyebrow"><FileBadge size={13}/> CERTIFICATE CENTER</span><h1>الشهادات الأكاديمية</h1><p>استعرض شهادات التقدير الصادرة عن إنجازاتك المعتمدة.</p></div><div className="achievements-heading-icon"><Award size={36}/></div></div>
    <div className="certificate-page-tools"><label className="achievement-search"><Search size={16}/><input value={term} onChange={e => setTerm(e.target.value)} placeholder="ابحث برقم الشهادة أو المادة أو الاسم"/></label><span>{visible.length} شهادة</span></div>
    {visible.length ? <div className="certificate-gallery">{visible.map(item => <article className="certificate-tile" key={item.id}><div className="certificate-tile-art"><div className="certificate-tile-inner"><span>NIS HONORS</span><Award size={34}/><b>شهادة تقدير</b><small>{item.title}</small><i>✦</i></div></div><div className="certificate-tile-info"><span className="certificate-number">{item.id}</span><h3>{item.title}</h3><p>{item.course}</p><small>{item.date}</small><button onClick={() => setSelected(item)}>معاينة الشهادة <ChevronLeft size={15}/></button></div></article>)}</div> : <div className="achievement-no-results">لا توجد شهادات مطابقة لحسابك أو لعبارة البحث.</div>}
    <div className="achievement-demo-note"><ShieldCheck size={15}/> تُصدر شهادة تقدير تلقائيًا لكل إنجاز معتمد. يمكن لأي شخص التحقق من صحة الشهادة عبر رمز QR المطبوع عليها. هذه الشهادات ليست مستندات رسمية من الكلية.</div>
    {selected && <div className="certificate-modal-backdrop" role="presentation" onClick={() => setSelected(null)}><section className="certificate-modal" role="dialog" aria-modal="true" aria-labelledby="certificate-modal-title" onClick={e => e.stopPropagation()}><button className="certificate-modal-close" onClick={() => setSelected(null)} aria-label="إغلاق"><X size={19}/></button><div className="printable-certificate"><span className="print-cert-brand">NIS HONORS</span><Award size={43}/><h2 id="certificate-modal-title">{selected.title}</h2><p>تُمنح هذه الشهادة إلى</p><h3>{selected.recipient}</h3><p>تقديرًا لـ {selected.distinction} في</p><strong>{selected.course}</strong><span className="print-cert-date">{selected.date}</span><span className="print-cert-id">Certificate ID: {selected.id}</span>{selected.verifiable && <div className="cert-verify"><CertQR value={`${window.location.origin}/#verify=${selected.id}`} size={92}/><small>امسح الرمز أو افتح الرابط للتحقق<br/>{window.location.host}/#verify={selected.id}</small></div>}</div><div className="certificate-modal-actions"><button onClick={downloadPdf} disabled={pdfBusy} className="pdf-btn"><FileText size={16}/> {pdfBusy ? 'جارٍ التجهيز…' : 'تنزيل PDF'}</button><button className="secondary" onClick={printCertificate}><FileText size={16}/> طباعة</button><button className="secondary" onClick={() => setSelected(null)}>إغلاق</button></div></section></div>}
  </div>;
}


