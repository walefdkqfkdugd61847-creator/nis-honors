import { FramedAvatar } from '../components/FramedAvatar';
import { PublicProfileModal } from '../components/PublicProfileModal';
import React, { useEffect, useState } from 'react';
import { fetchWeekly, fetchClassBoard } from '../api';
import { Crown, Medal, Search, ShieldCheck, Star, Trophy } from 'lucide-react';

export function HallOfFamePage({ ranking = [] }) {
  const [term, setTerm] = useState('');
  const [tab, setTab] = useState('general');
  const [alt, setAlt] = useState([]);
  useEffect(() => { if (tab === 'weekly') fetchWeekly().then(setAlt); else if (tab === 'class') fetchClassBoard().then(setAlt); }, [tab]);
  const ranked = tab === 'general' ? ranking : alt;
  const shown = ranked.filter(student => `${student.name} ${student.score}`.toLowerCase().includes(term.toLowerCase()));
  const leaders = ranked.slice(0, 3);
  const [openId, setOpenId] = useState(null);
  return <div className="hall-page">
    <div className="shop-tabs" style={{ marginBottom: 10 }}>{[['general', 'العام'], ['weekly', 'هذا الأسبوع'], ['class', 'فصلي']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
    <div className="achievements-heading"><div><span className="eyebrow"><Crown size={13}/> HALL OF FAME</span><h1>لوحة شرف NIS</h1><p>نحتفي بالطلاب الأكثر تميزًا في الأداء والإنجاز.</p></div><div className="achievements-heading-icon"><Trophy size={36}/></div></div>
    {leaders.length === 0 && <div className="achievement-no-results">لا توجد درجات مسجلة بعد. سيظهر الترتيب عندما يضيف المدير درجات الطلاب.</div>}
    <section className="hall-podium" aria-label="أفضل ثلاثة طلاب">
      {leaders.map((student, index) => <article className={`hall-leader place-${student.rank} clickable`} key={student.rank} onClick={() => setOpenId(student.id)}>
        <span className="hall-medal">{student.rank === 1 ? <Crown size={23}/> : <Medal size={22}/>}</span>
        <FramedAvatar frame={student.rank === 1 ? 'champion' : student.frame} size={64} label={student.avatar}/>
        <b>{student.name}</b><strong>{student.score}</strong><small>{student.points} نقاط إنجاز</small>
        <div className="hall-podium-base"><span>{student.rank === 1 ? 'المركز الأول' : student.rank === 2 ? 'المركز الثاني' : 'المركز الثالث'}</span><b>{student.rank}</b></div>
      </article>)}
    </section>
    <section className="panel hall-ranking-panel">
      <div className="panel-title"><div><Trophy size={22}/><h2>ترتيب الطلاب</h2></div><span className="hall-demo-label">حسب متوسط الدرجات</span></div>
      <div className="hall-tools"><span>الترتيب حسب الدرجة والنقاط</span><label className="achievement-search"><Search size={15}/><input value={term} onChange={e => setTerm(e.target.value)} placeholder="ابحث عن طالب"/></label></div>
      <div className="hall-table-head"><span>المركز</span><span>الطالب</span><span>الدرجة</span><span>النقاط</span></div>
      {shown.length ? shown.map(student => <div className="hall-ranking-row clickable" key={student.rank} onClick={() => setOpenId(student.id)}><b className={`hall-rank-number rank-${student.rank}`}>{student.rank <= 3 ? <Medal size={19}/> : `#${student.rank}`}</b><div className="hall-student"><FramedAvatar frame={student.rank === 1 ? 'champion' : student.frame} size={34} label={student.avatar}/><b>{student.name}</b>{student.you && <small>أنت هنا</small>}</div><strong>{student.score}</strong><span className="hall-points">{student.points} <Star size={13} fill="currentColor"/></span></div>) : <div className="achievement-no-results">لا توجد نتائج مطابقة لبحثك.</div>}
    </section>
    {openId && <PublicProfileModal userId={openId} onClose={() => setOpenId(null)}/>}
    <div className="achievement-demo-note"><ShieldCheck size={15}/> الترتيب محسوب من متوسط درجات كل طالب في سجل الدرجات، والنقاط = عدد الإنجازات المعتمدة.</div>
  </div>;
}
