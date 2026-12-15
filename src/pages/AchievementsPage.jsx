import { CommentsModal } from '../components/CommentsModal';
import { achievementsFrom } from '../derive';
import React, { useState } from 'react';
import { Award, BookOpen, GraduationCap, Medal, Search, ShieldCheck, Star, Trophy, Clock3, UserRound, Gem, CheckCircle2, MessageCircle } from 'lucide-react';



export function AchievementsPage({ approved = [], user }) {
  const [openC, setOpenC] = useState(null);
  const achievementData = achievementsFrom(approved);
  const [term, setTerm] = useState('');
  const [category, setCategory] = useState('الكل');
  const categories = ['الكل', 'تفوق أكاديمي', 'نتائج اختبارات', 'مشروعات'];
  const shown = achievementData.filter(item => (category === 'الكل' || item.category === category) && `${item.student} ${item.title} ${item.detail}`.toLowerCase().includes(term.toLowerCase()));
  return <div className="achievements-page">
    <div className="achievements-heading"><div><span className="eyebrow"><Trophy size={13}/> HALL OF ACHIEVEMENT</span><h1>إنجازات طلاب NIS</h1><p>مساحة للاحتفاء بالجهد والتميز والنجاحات الأكاديمية.</p></div><div className="achievements-heading-icon"><Award size={36}/></div></div>
    <div className="achievement-toolbar"><label className="achievement-search"><Search size={16}/><input value={term} onChange={e => setTerm(e.target.value)} placeholder="ابحث باسم الطالب أو الإنجاز أو المادة"/></label><div className="achievement-filters">{categories.map(item => <button key={item} className={category === item ? 'chosen' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div></div>
    <div className="achievement-results"><span>الإنجازات المعروضة</span><b>{shown.length}</b></div>
    {shown.length ? <div className="achievement-cards">{shown.map(item => { const Icon = item.icon; return <article className="achievement-record" key={item.id}><div className={`achievement-record-icon ${item.tone}`}><Icon size={25}/></div><div className="achievement-record-body"><span className="achievement-record-category">{item.category}</span><h3>{item.title}</h3><p>{item.detail}</p><div className="achievement-record-meta"><span><UserRound size={13}/>{item.student}</span><span><Clock3 size={13}/>{item.date}</span></div></div><div className="achievement-approved"><CheckCircle2 size={16}/> معتمد{user && <button type="button" className="comment-btn" onClick={() => setOpenC(item)}><MessageCircle size={13}/> تعليقات</button>}</div></article>})}</div> : <div className="achievement-no-results">لا توجد إنجازات تطابق بحثك.</div>}
    {openC && <CommentsModal requestId={openC.id} title={openC.title} user={user} onClose={() => setOpenC(null)}/>}
    <div className="achievement-demo-note"><ShieldCheck size={15}/> تُعرض في هذه الصفحة الإنجازات المعتمدة من المراجعين فقط.</div>
  </div>;
}
