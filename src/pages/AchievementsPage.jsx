import React, { useState } from 'react';
import { Award, BookOpen, GraduationCap, Medal, Search, ShieldCheck, Star, Trophy, Clock3, UserRound, Gem, CheckCircle2 } from 'lucide-react';

export const achievementData = [
  { id: 1, student: 'Mohamed', title: 'تحقيق الدرجة النهائية', detail: 'Data Structures', category: 'تفوق أكاديمي', date: '10 ديسمبر 2026', icon: Trophy, tone: 'gold' },
  { id: 2, student: 'Sara Mohamed', title: 'أداء متميز في الاختبار', detail: 'Object-Oriented Programming', category: 'نتائج اختبارات', date: '9 ديسمبر 2026', icon: Star, tone: 'purple' },
  { id: 3, student: 'Ahmed Hassan', title: 'إتمام مشروع قواعد البيانات', detail: 'Database Systems', category: 'مشروعات', date: '8 ديسمبر 2026', icon: BookOpen, tone: 'blue' },
  { id: 4, student: 'Omar Ali', title: 'الحصول على تقدير امتياز', detail: 'Computer Fundamentals', category: 'تفوق أكاديمي', date: '7 ديسمبر 2026', icon: GraduationCap, tone: 'gold' },
  { id: 5, student: 'Mariam Adel', title: 'أفضل مشروع جماعي', detail: 'Information Systems', category: 'مشروعات', date: '5 ديسمبر 2026', icon: Gem, tone: 'purple' },
  { id: 6, student: 'Ali Mostafa', title: 'التفوق في التقييم العملي', detail: 'Programming Lab', category: 'نتائج اختبارات', date: '3 ديسمبر 2026', icon: Medal, tone: 'blue' },
];

export function AchievementsPage() {
  const [term, setTerm] = useState('');
  const [category, setCategory] = useState('الكل');
  const categories = ['الكل', 'تفوق أكاديمي', 'نتائج اختبارات', 'مشروعات'];
  const shown = achievementData.filter(item => (category === 'الكل' || item.category === category) && `${item.student} ${item.title} ${item.detail}`.toLowerCase().includes(term.toLowerCase()));
  return <div className="achievements-page">
    <div className="achievements-heading"><div><span className="eyebrow"><Trophy size={13}/> HALL OF ACHIEVEMENT</span><h1>إنجازات طلاب NIS</h1><p>مساحة للاحتفاء بالجهد والتميز والنجاحات الأكاديمية.</p></div><div className="achievements-heading-icon"><Award size={36}/></div></div>
    <div className="achievement-toolbar"><label className="achievement-search"><Search size={16}/><input value={term} onChange={e => setTerm(e.target.value)} placeholder="ابحث باسم الطالب أو الإنجاز أو المادة"/></label><div className="achievement-filters">{categories.map(item => <button key={item} className={category === item ? 'chosen' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div></div>
    <div className="achievement-results"><span>الإنجازات المعروضة</span><b>{shown.length}</b></div>
    {shown.length ? <div className="achievement-cards">{shown.map(item => { const Icon = item.icon; return <article className="achievement-record" key={item.id}><div className={`achievement-record-icon ${item.tone}`}><Icon size={25}/></div><div className="achievement-record-body"><span className="achievement-record-category">{item.category}</span><h3>{item.title}</h3><p>{item.detail}</p><div className="achievement-record-meta"><span><UserRound size={13}/>{item.student}</span><span><Clock3 size={13}/>{item.date}</span></div></div><div className="achievement-approved"><CheckCircle2 size={16}/> معتمد</div></article>})}</div> : <div className="achievement-no-results">لا توجد إنجازات تطابق بحثك.</div>}
    <div className="achievement-demo-note"><ShieldCheck size={15}/> هذه بيانات عرض تجريبية، وتُعرض الإنجازات المعتمدة فقط في هذه الصفحة.</div>
  </div>;
}
