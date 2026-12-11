import React, { useEffect, useState } from 'react';
import { Award, GraduationCap, ShieldCheck, FileText } from 'lucide-react';
import { starterGradeRecords } from './GradesPage';

export function AcademicReportPage({ user }) {
  const isAdmin = user.role === 'admin';
  const [records, setRecords] = useState(() => {
    try {
      const saved = localStorage.getItem('nis-honors-grade-records-v1');
      if (saved) { const parsed = JSON.parse(saved); if (Array.isArray(parsed)) return parsed; }
    } catch (error) { console.warn('تعذر قراءة سجل الدرجات للتقرير:', error); }
    return starterGradeRecords;
  });
  const studentNames = [...new Set(records.map(item => item.student).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const [selectedStudent, setSelectedStudent] = useState(isAdmin ? (studentNames[0] || '') : (user.name || ''));
  const [selectedTerm, setSelectedTerm] = useState('all');
  useEffect(() => {
    const onStorage = event => {
      if (event.key === 'nis-honors-grade-records-v1' && event.newValue) {
        try { const parsed = JSON.parse(event.newValue); if (Array.isArray(parsed)) setRecords(parsed); }
        catch (error) { console.warn('تعذر تحديث بيانات التقرير:', error); }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const reportStudent = isAdmin ? selectedStudent : (user.name || '');
  const studentRows = records.filter(item => (item.student || '').toLocaleLowerCase() === reportStudent.toLocaleLowerCase());
  const reportTerms = [...new Set(studentRows.map(item => item.term).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const reportRows = studentRows.filter(item => selectedTerm === 'all' || item.term === selectedTerm);
  const subjectCount = new Set(reportRows.map(item => (item.subject || '').trim()).filter(Boolean)).size;
  const gradePercent = item => {
    const score = Number(item.score);
    const maxScore = Number(item.maxScore || 100);
    return Number.isFinite(score) && Number.isFinite(maxScore) && maxScore > 0 ? (score / maxScore) * 100 : 0;
  };
  const total = reportRows.reduce((sum, item) => sum + gradePercent(item), 0);
  const average = reportRows.length ? (total / reportRows.length) : 0;
  const best = reportRows.length ? Math.max(...reportRows.map(gradePercent)) : 0;
  const termSummaries = reportTerms.map(term => {
    const rows = studentRows.filter(item => item.term === term);
    const termAverage = rows.length ? rows.reduce((sum, item) => sum + gradePercent(item), 0) / rows.length : 0;
    const uniqueSubjects = new Set(rows.map(item => (item.subject || '').trim()).filter(Boolean)).size;
    return { term, count: uniqueSubjects, records: rows.length, average: termAverage, best: rows.length ? Math.max(...rows.map(gradePercent)) : 0 };
  });
  const subjectSummaries = [...new Set(reportRows.map(item => item.subject).filter(Boolean))].map(subject => {
    const rows = reportRows.filter(item => item.subject === subject);
    return { subject, count: rows.length, average: rows.reduce((sum, item) => sum + gradePercent(item), 0) / rows.length };
  }).sort((a, b) => b.average - a.average);
  const strongestSubject = subjectSummaries[0];
  const focusSubject = subjectSummaries.length > 1 ? subjectSummaries[subjectSummaries.length - 1] : null;
  const printReport = () => window.print();
  return <div className="academic-report-page">
    <div className="achievements-heading no-print"><div><span className="eyebrow"><FileText size={13}/> ACADEMIC REPORT CENTER</span><h1>مركز التقارير الأكاديمية</h1><p>أنشئ كشفًا منظمًا لنتائج الطالب واطبعه أو احفظه بصيغة PDF.</p></div><div className="achievements-heading-icon"><FileText size={36}/></div></div>
    <section className="panel academic-report-controls no-print">
      <div className="panel-title"><div><GraduationCap size={21}/><h2>إعداد التقرير</h2></div><span className="grades-admin-tag">{isAdmin ? 'صلاحية الإدارة' : 'تقريرك الشخصي'}</span></div>
      {isAdmin ? <label className="academic-report-select">اختر الطالب<select value={selectedStudent} onChange={event => { setSelectedStudent(event.target.value); setSelectedTerm('all'); }}><option value="">اختر طالبًا</option>{studentNames.map(name => <option key={name} value={name}>{name}</option>)}</select></label> : <div className="academic-report-student"><span>الطالب</span><b>{reportStudent}</b></div>}
      <label className="academic-report-select">تصفية حسب الفصل الدراسي<select value={selectedTerm} onChange={event => setSelectedTerm(event.target.value)}><option value="all">كل الفصول الدراسية</option>{reportTerms.map(term => <option key={term} value={term}>{term}</option>)}</select></label>
      <div className="academic-report-control-foot"><span>يعتمد التقرير على سجلات الدرجات المحفوظة محليًا في هذا المتصفح.</span><button type="button" onClick={printReport} disabled={!reportRows.length}><FileText size={16}/> طباعة / حفظ PDF</button></div>
    </section>
    <section className="academic-report-sheet printable-academic-report">
      <header className="academic-report-brand"><div className="academic-report-mark"><GraduationCap size={29}/></div><div><b>NIS <em>HONORS</em></b><span>STUDENT ACHIEVEMENT PLATFORM</span></div><div className="academic-report-seal"><Award size={25}/><small>ACADEMIC</small></div></header>
      <div className="academic-report-title"><span>OFFICIAL-STYLE DEMO DOCUMENT</span><h2>كشف الدرجات الأكاديمي</h2><p>Academic Performance Report</p></div>
      <div className="academic-report-meta"><div><span>اسم الطالب</span><b>{reportStudent || '—'}</b></div><div><span>تاريخ إصدار التقرير</span><b>{new Date().toLocaleDateString('ar-EG')}</b></div><div><span>عدد المواد المختلفة</span><b>{subjectCount}</b></div><div><span>سجلات الدرجات</span><b>{reportRows.length}</b></div><div><span>الفصل الدراسي</span><b>{selectedTerm === 'all' ? 'كل الفصول' : selectedTerm}</b></div></div>
      <div className="academic-report-stats"><div><span>متوسط الدرجات</span><b>{reportRows.length ? `${average.toFixed(1)}%` : '—'}</b></div><div><span>أعلى نسبة</span><b>{reportRows.length ? `${best.toFixed(1)}%` : '—'}</b></div><div><span>عدد المواد المختلفة</span><b>{subjectCount}</b></div></div>
      {subjectSummaries.length > 0 && <section className="academic-subject-insights"><div className="academic-subject-insights-heading"><div><b>بصمة الأداء في المواد</b><span>تحليل مبني على متوسط درجات كل مادة في نطاق التقرير الحالي</span></div><small>{subjectSummaries.length} مادة مختلفة</small></div><div className="academic-subject-insights-grid"><article className="academic-subject-insight strongest"><span>أعلى أداء</span><b>{strongestSubject.subject}</b><strong>{strongestSubject.average.toFixed(1)}%</strong><small>{strongestSubject.count} سجل درجات</small></article>{focusSubject && <article className="academic-subject-insight focus"><span>مادة تستحق تركيزًا إضافيًا</span><b>{focusSubject.subject}</b><strong>{focusSubject.average.toFixed(1)}%</strong><small>{focusSubject.count} سجل درجات</small></article>}</div></section>}
      {selectedTerm === 'all' && termSummaries.length > 0 && <section className="academic-term-summary"><div className="academic-term-summary-heading"><div><b>مقارنة الأداء بين الفصول</b><span>ملخص متوسط الدرجات في كل فصل دراسي</span></div><small>{termSummaries.length} فصل</small></div><div className="academic-term-summary-list">{termSummaries.map(item => <div className="academic-term-summary-row" key={item.term}><div className="academic-term-summary-name">{item.term}<small>{item.count} مادة · {item.records} سجل</small></div><div className="academic-term-summary-track"><i style={{ width: `${Math.max(0, Math.min(100, item.average))}%` }}/></div><b>{item.average.toFixed(1)}%</b><span>الأعلى {item.best.toFixed(1)}%</span></div>)}</div></section>}
      <div className="academic-report-table-wrap"><table className="academic-report-table"><thead><tr><th>#</th><th>المادة الدراسية</th><th>الفصل الدراسي</th><th>الدرجة</th><th>النسبة</th><th>التاريخ</th></tr></thead><tbody>{reportRows.map((item, index) => { const pct = gradePercent(item); return <tr key={item.id}><td>{index + 1}</td><td>{item.subject}</td><td>{item.term}</td><td>{item.score} / {item.maxScore}</td><td>{pct.toFixed(1)}%</td><td>{item.updatedAt || item.date || '—'}</td></tr>; })}{!reportRows.length && <tr><td colSpan="6" className="academic-report-empty">لا توجد درجات مسجلة لهذا الطالب.</td></tr>}</tbody></table></div>
      <footer className="academic-report-footer"><div><b>ملاحظة</b><p>هذا تقرير تجريبي مستخرج من بيانات المنصة المحلية، وليس مستندًا رسميًا صادرًا عن الكلية أو جهة تعليمية.</p></div><div className="academic-report-signature"><span>إدارة NIS HONORS</span><i/></div></footer>
    </section>
    <div className="achievement-demo-note no-print"><ShieldCheck size={15}/> لا يتم إرسال البيانات إلى أي خدمة خارجية. استخدم خيار «حفظ بتنسيق PDF» من نافذة الطباعة لحفظ نسخة على جهازك.</div>
  </div>;
}
