import React, { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { BookOpen, GraduationCap, Search, ShieldCheck, ClipboardCheck, CheckCircle2, FileText } from 'lucide-react';

export const starterGradeRecords = [
  { id: 'gr-001', student: 'Mohamed', subject: 'Data Structures', term: 'الفصل الدراسي الأول', score: 96, maxScore: 100, date: '10 ديسمبر 2026' },
  { id: 'gr-002', student: 'Mohamed', subject: 'Object-Oriented Programming', term: 'الفصل الدراسي الأول', score: 92, maxScore: 100, date: '10 ديسمبر 2026' },
  { id: 'gr-003', student: 'Mohamed', subject: 'Database Systems', term: 'الفصل الدراسي الأول', score: 88, maxScore: 100, date: '10 ديسمبر 2026' },
  { id: 'gr-004', student: 'Ahmed', subject: 'Data Structures', term: 'الفصل الدراسي الأول', score: 89, maxScore: 100, date: '10 ديسمبر 2026' },
  { id: 'gr-005', student: 'Ahmed', subject: 'Object-Oriented Programming', term: 'الفصل الدراسي الأول', score: 94, maxScore: 100, date: '10 ديسمبر 2026' },
  { id: 'gr-006', student: 'Ahmed', subject: 'Database Systems', term: 'الفصل الدراسي الأول', score: 91, maxScore: 100, date: '10 ديسمبر 2026' },
];

export function GradesPage({ user }) {
  const [subjectOptions, setSubjectOptions] = useState([]);
  useEffect(() => { supabase.from('subjects').select('name').order('name').then(({ data }) => setSubjectOptions((data || []).map(r => r.name))); }, []);
  const isAdmin = user.role === 'admin';
  const [records, setRecords] = useState(() => {
    try {
      const saved = localStorage.getItem('nis-honors-grade-records-v1');
      if (saved) { const parsed = JSON.parse(saved); if (Array.isArray(parsed)) return parsed; }
    } catch (error) { console.warn('تعذر قراءة سجل الدرجات:', error); }
    return starterGradeRecords;
  });
  const [student, setStudent] = useState('Mohamed');
  const [subject, setSubject] = useState('');
  const [term, setTerm] = useState('الفصل الدراسي الأول');
  const [score, setScore] = useState('');
  const [maxScore, setMaxScore] = useState('100');
  const [message, setMessage] = useState('');
  const [editingGrade, setEditingGrade] = useState(null);
  const [gradeQuery, setGradeQuery] = useState('');
  useEffect(() => {
    try { localStorage.setItem('nis-honors-grade-records-v1', JSON.stringify(records)); }
    catch (error) { console.warn('تعذر حفظ سجل الدرجات:', error); }
  }, [records]);
  const mine = isAdmin ? records : records.filter(item => item.student.toLowerCase() === (user.name || '').toLowerCase());
  const normalizedGradeQuery = gradeQuery.trim().toLocaleLowerCase();
  const visibleGrades = mine.filter(item => [item.student, item.subject, item.term].some(value => String(value || '').toLocaleLowerCase().includes(normalizedGradeQuery)));
  const totalScore = mine.reduce((sum, item) => sum + (Number(item.score) / Number(item.maxScore || 100)) * 100, 0);
  const average = mine.length ? (totalScore / mine.length).toFixed(1) : '—';
  const addGrade = event => {
    event.preventDefault();
    const numericScore = Number(score), numericMax = Number(maxScore);
    if (!subject.trim() || !student.trim() || !Number.isFinite(numericScore) || !Number.isFinite(numericMax) || numericMax <= 0 || numericScore < 0 || numericScore > numericMax) {
      setMessage('راجع البيانات: الدرجة يجب أن تكون بين صفر والدرجة النهائية.'); return;
    }
    setRecords(current => [{ id: `gr-${Date.now()}`, student: student.trim(), subject: subject.trim(), term, score: numericScore, maxScore: numericMax, date: new Date().toLocaleDateString('ar-EG') }, ...current]);
    setSubject(''); setScore(''); setMessage('تمت إضافة الدرجة وحفظها على هذا الجهاز.');
  };
  const startGradeEdit = item => setEditingGrade({ ...item });
  const saveGradeEdit = event => {
    event.preventDefault();
    if (!editingGrade) return;
    const numericScore = Number(editingGrade.score), numericMax = Number(editingGrade.maxScore);
    if (!editingGrade.student.trim() || !editingGrade.subject.trim() || !editingGrade.term.trim() || !Number.isFinite(numericScore) || !Number.isFinite(numericMax) || numericMax <= 0 || numericScore < 0 || numericScore > numericMax) {
      setMessage('راجع بيانات التعديل: الدرجة يجب أن تكون بين صفر والدرجة النهائية.'); return;
    }
    setRecords(current => current.map(item => item.id === editingGrade.id ? { ...editingGrade, student: editingGrade.student.trim(), subject: editingGrade.subject.trim(), term: editingGrade.term.trim(), score: numericScore, maxScore: numericMax, updatedAt: new Date().toLocaleDateString('ar-EG') } : item));
    setEditingGrade(null);
    setMessage('تم تحديث الدرجة وحفظ التعديل على هذا الجهاز.');
  };
  const exportGradesCsv = () => {
    const headers = isAdmin
      ? ['اسم الطالب', 'المادة', 'الفصل الدراسي', 'الدرجة', 'الدرجة النهائية', 'النسبة', 'التاريخ']
      : ['المادة', 'الفصل الدراسي', 'الدرجة', 'الدرجة النهائية', 'النسبة', 'التاريخ'];
    const rows = visibleGrades.map(item => {
      const percent = ((Number(item.score) / Number(item.maxScore || 100)) * 100).toFixed(1);
      const values = isAdmin
        ? [item.student, item.subject, item.term, item.score, item.maxScore, `${percent}%`, item.updatedAt ? `تعديل ${item.updatedAt}` : item.date]
        : [item.subject, item.term, item.score, item.maxScore, `${percent}%`, item.updatedAt ? `تعديل ${item.updatedAt}` : item.date];
      return values;
    });
    const csv = '\\uFEFF' + [headers, ...rows].map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\\r\\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `NIS-HONORS-grades-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setMessage('تم تجهيز كشف الدرجات بصيغة CSV.');
  };
  const deleteGrade = id => {
    if (!window.confirm('هل أنت متأكد من حذف سجل الدرجة؟ لا يمكن التراجع عن الحذف.')) return;
    setRecords(current => current.filter(item => item.id !== id));
    if (editingGrade?.id === id) setEditingGrade(null);
    setMessage('تم حذف سجل الدرجة.');
  };
  return <div className="grades-page">
    <div className="achievements-heading"><div><span className="eyebrow"><GraduationCap size={13}/> ACADEMIC TRANSCRIPT</span><h1>السجل الأكاديمي والدرجات</h1><p>{isAdmin ? 'إدارة درجات الطلاب ومتابعة أدائهم الأكاديمي.' : 'تابع درجاتك ونتائجك في المواد الدراسية.'}</p></div><div className="achievements-heading-icon"><GraduationCap size={36}/></div></div>
    <section className="grades-summary">
      <div><span>عدد المواد المعروضة</span><b>{mine.length}</b></div>
      <div><span>{isAdmin ? 'متوسط الدرجات المعروضة' : 'متوسط درجاتك'}</span><b>{average}{average !== '—' ? '%' : ''}</b></div>
      <div><span>حالة السجل</span><b className="grades-status">{mine.length ? 'متاح' : 'لا توجد درجات'}</b></div>
    </section>
    {isAdmin && <form className="panel grades-entry" onSubmit={addGrade}>
      <div className="panel-title"><div><ClipboardCheck size={21}/><h2>إضافة درجة لطالب</h2></div><span className="grades-admin-tag">صلاحية الإدارة</span></div>
      <div className="grades-form-grid">
        <label>اسم الطالب<input value={student} onChange={e => setStudent(e.target.value)} placeholder="مثال: Mohamed" required/></label>
        <label>اسم المادة<input list="nis-subjects" value={subject} onChange={e => setSubject(e.target.value)} placeholder="اسم المادة" required/><datalist id="nis-subjects">{subjectOptions.map(n => <option key={n} value={n}/>)}</datalist></label>
        <label>الفصل الدراسي<input value={term} onChange={e => setTerm(e.target.value)} required/></label>
        <label>الدرجة الحاصل عليها<input type="number" min="0" step="0.5" value={score} onChange={e => setScore(e.target.value)} placeholder="مثال: 85" required/></label>
        <label>الدرجة النهائية<input type="number" min="1" step="0.5" value={maxScore} onChange={e => setMaxScore(e.target.value)} required/></label>
      </div>
      <div className="grades-form-foot"><span role="status">{message || 'تُحفظ التغييرات محليًا على هذا الجهاز.'}</span><button type="submit">حفظ الدرجة <CheckCircle2 size={15}/></button></div>
    </form>}
    <section className="panel grades-table-panel"><div className="panel-title"><div><BookOpen size={21}/><h2>{isAdmin ? 'سجل درجات الطلاب' : 'درجاتي'}</h2></div><div className="grades-table-tools"><label className="grades-search"><Search size={15}/><input value={gradeQuery} onChange={event => setGradeQuery(event.target.value)} placeholder={isAdmin ? 'ابحث باسم الطالب أو المادة أو الفصل' : 'ابحث باسم المادة أو الفصل'} aria-label="البحث في سجل الدرجات"/><button type="button" onClick={() => setGradeQuery('')} disabled={!gradeQuery} aria-label="مسح البحث">×</button></label><span className="grades-count">{visibleGrades.length} من {mine.length} سجل</span><button type="button" className="grades-export" onClick={exportGradesCsv} disabled={!visibleGrades.length}><FileText size={15}/> تصدير CSV</button></div></div>
      {visibleGrades.length ? <div className="grades-table-wrap"><table className="grades-table"><thead><tr>{isAdmin && <th>الطالب</th>}<th>المادة</th><th>الفصل</th><th>الدرجة</th><th>النسبة</th><th>التاريخ</th>{isAdmin && <th>إجراءات</th>}</tr></thead><tbody>{visibleGrades.map(item => { const percent = Math.round((Number(item.score) / Number(item.maxScore || 100)) * 100); return <React.Fragment key={item.id}><tr>{isAdmin && <td>{item.student}</td>}<td>{item.subject}</td><td>{item.term}</td><td><b>{item.score} / {item.maxScore}</b></td><td><span className={`grade-pill ${percent >= 85 ? 'excellent' : percent >= 65 ? 'good' : 'normal'}`}>{percent}%</span></td><td>{item.updatedAt ? `تعديل ${item.updatedAt}` : item.date}</td>{isAdmin && <td><div className="grade-row-actions"><button type="button" onClick={() => startGradeEdit(item)}>تعديل</button><button type="button" className="danger" onClick={() => deleteGrade(item.id)}>حذف</button></div></td>}</tr>{isAdmin && editingGrade?.id === item.id && <tr className="grade-editor-row"><td colSpan={7}><form className="grade-edit-form" onSubmit={saveGradeEdit}><div className="grade-edit-grid"><label>اسم الطالب<input value={editingGrade.student} onChange={e => setEditingGrade(current => ({ ...current, student: e.target.value }))} required/></label><label>المادة<input value={editingGrade.subject} onChange={e => setEditingGrade(current => ({ ...current, subject: e.target.value }))} required/></label><label>الفصل الدراسي<input value={editingGrade.term} onChange={e => setEditingGrade(current => ({ ...current, term: e.target.value }))} required/></label><label>الدرجة<input type="number" min="0" step="0.5" value={editingGrade.score} onChange={e => setEditingGrade(current => ({ ...current, score: e.target.value }))} required/></label><label>الدرجة النهائية<input type="number" min="1" step="0.5" value={editingGrade.maxScore} onChange={e => setEditingGrade(current => ({ ...current, maxScore: e.target.value }))} required/></label></div><div className="grade-edit-actions"><button type="submit">حفظ التعديل</button><button type="button" className="cancel" onClick={() => setEditingGrade(null)}>إلغاء</button></div></form></td></tr>}</React.Fragment>; })}</tbody></table></div> : <div className="grades-empty">{mine.length ? 'لا توجد نتائج مطابقة لبحثك.' : 'لا توجد درجات مسجلة لهذا الحساب حتى الآن.'}</div>}
    </section>
    <div className="achievement-demo-note"><ShieldCheck size={15}/> بيانات الدرجات الحالية تجريبية، والإضافات تُحفظ محليًا في المتصفح على هذا الجهاز فقط. لا تُعد سجلًا رسميًا صادرًا عن الكلية.</div>
  </div>;
}
