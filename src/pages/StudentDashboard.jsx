import React, { useState } from 'react';
import { Award, BookOpen, ChevronLeft, GraduationCap, Sparkles, Trophy, Clock3, ClipboardCheck, Target, CheckCircle2, ClipboardList } from 'lucide-react';
import { starterGradeRecords } from './GradesPage';

export function StudentDashboard({ user, pending, reviewed, onNavigate }) {
  const goalStorageKey = `nis-honors-academic-goal-${(user.email || user.name || 'student').toLowerCase()}`;
  const [goalDraft, setGoalDraft] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(goalStorageKey));
      return Number.isFinite(saved) && saved >= 1 && saved <= 100 ? String(saved) : '90';
    } catch { return '90'; }
  });
  const [academicGoal, setAcademicGoal] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(goalStorageKey));
      return Number.isFinite(saved) && saved >= 1 && saved <= 100 ? saved : 90;
    } catch { return 90; }
  });
  const [goalMessage, setGoalMessage] = useState('');
  const saveAcademicGoal = () => {
    const nextGoal = Number(goalDraft);
    if (!Number.isFinite(nextGoal) || nextGoal < 1 || nextGoal > 100) {
      setGoalMessage('اكتب هدفًا من 1 إلى 100%.');
      return;
    }
    setAcademicGoal(nextGoal);
    try {
      localStorage.setItem(goalStorageKey, String(nextGoal));
      setGoalMessage('تم حفظ هدفك على هذا الجهاز.');
    } catch {
      setGoalMessage('تعذر الحفظ على هذا الجهاز؛ سيظل الهدف ظاهرًا مؤقتًا.');
    }
  };
  const [grades] = useState(() => {
    try {
      const saved = localStorage.getItem('nis-honors-grade-records-v1');
      if (saved) { const parsed = JSON.parse(saved); if (Array.isArray(parsed)) return parsed; }
    } catch (error) { console.warn('تعذر قراءة الدرجات للوحة الطالب:', error); }
    return starterGradeRecords;
  });
  const matchesStudent = item => item.studentEmail
    ? item.studentEmail.toLowerCase() === (user.email || '').toLowerCase()
    : (item.student || '').toLowerCase() === (user.name || '').toLowerCase();
  const myGrades = grades.filter(matchesStudent);
  const myPending = pending.filter(matchesStudent);
  const myReviewed = reviewed.filter(matchesStudent);
  const approved = myReviewed.filter(item => item.status === 'approved');
  const average = myGrades.length ? myGrades.reduce((sum, item) => sum + (Number(item.score) / Number(item.maxScore || 100)) * 100, 0) / myGrades.length : 0;
  const best = myGrades.length ? Math.max(...myGrades.map(item => Number(item.score) / Number(item.maxScore || 100) * 100)) : 0;
  const subjectCount = new Set(myGrades.map(item => (item.subject || '').trim()).filter(Boolean)).size;
  const latestGrades = [...myGrades].sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 4);
  const latestApproved = [...approved].sort((a, b) => String(b.reviewedAt || '').localeCompare(String(a.reviewedAt || ''))).slice(0, 3);
  return <div className="student-dashboard">
    <section className="student-welcome panel"><div><span className="eyebrow"><Sparkles size={13}/> YOUR ACADEMIC JOURNEY</span><h1>أهلاً بيك، <em>{user.name || 'طالب NIS'}</em></h1><p>دي نظرة سريعة على تقدمك الأكاديمي وإنجازاتك داخل NIS HONORS.</p></div><div className="student-welcome-mark"><GraduationCap size={48}/></div></section>
    <section className="student-dashboard-stats">
      <article className="student-dash-stat"><span className="dash-stat-icon gold"><GraduationCap size={19}/></span><div><small>متوسط الدرجات</small><strong>{myGrades.length ? `${average.toFixed(1)}%` : '—'}</strong><span>{myGrades.length} سجل درجات</span></div></article>
      <article className="student-dash-stat"><span className="dash-stat-icon purple"><BookOpen size={19}/></span><div><small>عدد المواد</small><strong>{subjectCount}</strong><span>مواد لها سجلات درجات</span></div></article>
      <article className="student-dash-stat"><span className="dash-stat-icon blue"><Trophy size={19}/></span><div><small>أعلى نتيجة</small><strong>{myGrades.length ? `${best.toFixed(1)}%` : '—'}</strong><span>من سجلاتك الحالية</span></div></article>
      <article className="student-dash-stat"><span className="dash-stat-icon teal"><ClipboardList size={19}/></span><div><small>طلبات الإنجاز</small><strong>{myPending.length + myReviewed.length}</strong><span>{myPending.length} قيد المراجعة</span></div></article>
    </section>
    <section className="student-dashboard-grid">
      <article className="panel student-progress-panel"><div className="panel-title"><div><Target size={21}/><h2>مؤشر تقدمك الأكاديمي</h2></div><span className="progress-label">{myGrades.length ? `${average.toFixed(1)}%` : 'بانتظار الدرجات'}</span></div><p>يعرض المؤشر متوسط النسب المسجلة في مركز الدرجات، وليس تقييمًا رسميًا.</p><div className="student-progress-track"><i style={{width: `${Math.min(100, Math.max(0, average))}%`}}/></div><div className="progress-scale"><span>0%</span><b>{myGrades.length ? (average >= 90 ? 'أداء متميز — استمر!' : average >= 75 ? 'تقدم جيد — واصل!' : 'كل نتيجة فرصة للتحسن') : 'أضف سجلاتك لمتابعة تقدمك'}</b><span>100%</span></div><div className="progress-actions"><button onClick={() => onNavigate('التقارير الأكاديمية')}>عرض تقريري الأكاديمي <ChevronLeft size={15}/></button><button className="student-quiet-btn" onClick={() => onNavigate('الدرجات')}>مركز الدرجات</button></div></article>
      <article className="panel student-request-overview"><div className="panel-title"><div><ClipboardCheck size={21}/><h2>متابعة الإنجازات</h2></div><button onClick={() => onNavigate('طلباتي')}>كل الطلبات <ChevronLeft size={14}/></button></div><div className="request-overview-numbers"><div><b>{myPending.length}</b><span>قيد المراجعة</span></div><div><b>{approved.length}</b><span>تم اعتمادها</span></div><div><b>{myReviewed.filter(item => item.status === 'rejected').length}</b><span>مرفوضة</span></div></div><div className="request-next-step"><Clock3 size={16}/><span>{myPending.length ? `لديك ${myPending.length} طلب بانتظار مراجعة الفريق.` : 'لا توجد طلبات معلقة حاليًا.'}</span></div><button className="student-submit-shortcut" onClick={() => onNavigate('تقديم إنجاز')}><Award size={16}/> قدّم إنجازًا جديدًا</button></article>
      <article className="panel student-recent-grades"><div className="panel-title"><div><BookOpen size={21}/><h2>أحدث سجلات الدرجات</h2></div><button onClick={() => onNavigate('الدرجات')}>عرض الكل <ChevronLeft size={14}/></button></div>{latestGrades.length ? <div className="student-mini-list">{latestGrades.map((item, index) => { const percent = Number(item.score) / Number(item.maxScore || 100) * 100; return <div className="student-mini-row" key={item.id || `${item.subject}-${index}`}><span className="mini-grade-icon"><GraduationCap size={17}/></span><div><b>{item.subject}</b><small>{item.term || 'الفصل غير محدد'}</small></div><strong>{percent.toFixed(1)}%</strong></div>; })}</div> : <div className="student-dashboard-empty">لا توجد سجلات درجات حتى الآن.</div>}</article>
      <article className="panel student-approved-achievements"><div className="panel-title"><div><Trophy size={21}/><h2>إنجازات تم اعتمادها</h2></div><button onClick={() => onNavigate('طلباتي')}>سجل الطلبات <ChevronLeft size={14}/></button></div>{latestApproved.length ? <div className="student-mini-list">{latestApproved.map((item, index) => <div className="student-mini-row" key={item.id || index}><span className="mini-achievement-icon"><Award size={17}/></span><div><b>{item.achievement || 'إنجاز طلابي'}</b><small>{item.reviewedAt || 'تم الاعتماد'}</small></div><span className="approved-mark"><CheckCircle2 size={17}/></span></div>)}</div> : <div className="student-dashboard-empty">الإنجازات التي يتم اعتمادها ستظهر هنا.</div>}</article>
    </section>
    <section className="panel student-goal-panel">
      <div className="student-goal-copy">
        <div className="panel-title"><div><Target size={21}/><h2>هدفي الأكاديمي</h2></div><span className="goal-chip">هدف شخصي</span></div>
        <p>حدد متوسطًا تطمح للوصول إليه. الهدف محفوظ على هذا الجهاز لهذا الحساب فقط، ويمكنك تغييره في أي وقت.</p>
        <div className="student-goal-progress"><div><span>متوسطك الحالي</span><b>{myGrades.length ? `${average.toFixed(1)}%` : 'لا توجد درجات بعد'}</b></div><div><span>الهدف المحدد</span><b>{academicGoal}%</b></div></div>
        <div className="student-goal-track"><i style={{width: `${Math.min(100, Math.max(0, academicGoal ? (average / academicGoal) * 100 : 0))}%`}}/></div>
        <small className="goal-progress-caption">{myGrades.length ? (average >= academicGoal ? 'وصلت إلى هدفك الحالي — أحسنت!' : `أنجزت ${Math.min(100, Math.max(0, average / academicGoal * 100)).toFixed(0)}% من الطريق نحو هدفك.`) : 'سجّل درجاتك لتتابع تقدمك نحو هدفك.'}</small>
      </div>
      <div className="student-goal-controls">
        <label htmlFor="academic-goal-input">الهدف المستهدف (%)</label>
        <div className="goal-input-row"><input id="academic-goal-input" type="number" min="1" max="100" step="1" value={goalDraft} onChange={event => { setGoalDraft(event.target.value); setGoalMessage(''); }}/><button onClick={saveAcademicGoal}>حفظ الهدف</button></div>
        {goalMessage && <small role="status">{goalMessage}</small>}
      </div>
    </section>
    <div className="student-dashboard-footer"><span>تابع تقدمك خطوة بخطوة</span><button onClick={() => onNavigate('الاختبارات')}>اذهب إلى مركز الاختبارات <ChevronLeft size={15}/></button></div>
  </div>;
}
