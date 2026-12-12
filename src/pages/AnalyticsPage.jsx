import React from 'react';
import { Activity, Users, CheckCircle2, Clock, GraduationCap } from 'lucide-react';

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const Bar = ({ label, value, max, text }) => <div className="an-bar"><span>{label}</span><div><i style={{ width: `${pct(value, max)}%` }}/></div><b>{text ?? value}</b></div>;

export function AnalyticsPage({ user, grades = [], requests = [], ranking = [] }) {
  const isAdmin = user.role === 'admin';
  const approved = requests.filter(r => r.status === 'approved').length;
  const rejected = requests.filter(r => r.status === 'rejected').length;
  const pending = requests.filter(r => r.status === 'pending').length;
  const decided = approved + rejected;
  const percents = grades.filter(g => g.maxScore > 0).map(g => (g.score / g.maxScore) * 100);
  const avg = percents.length ? percents.reduce((a, b) => a + b, 0) / percents.length : 0;
  const bySubject = Object.values(grades.reduce((m, g) => { if (!g.maxScore) return m; const e = m[g.subject] || (m[g.subject] = { s: g.subject, sum: 0, n: 0 }); e.sum += (g.score / g.maxScore) * 100; e.n += 1; return m; }, {})).map(e => ({ s: e.s, v: e.sum / e.n, n: e.n })).sort((a, b) => b.v - a.v).slice(0, 8);
  const buckets = [['90% فأعلى', p => p >= 90], ['80–89%', p => p >= 80 && p < 90], ['70–79%', p => p >= 70 && p < 80], ['60–69%', p => p >= 60 && p < 70], ['أقل من 60%', p => p < 60]].map(([l, f]) => ({ l, n: percents.filter(f).length }));
  const byCategory = Object.entries(requests.reduce((m, r) => { m[r.category] = (m[r.category] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const stats = [[Users, ranking.length, 'طالب لديه درجات'], [CheckCircle2, `${pct(approved, decided)}%`, 'نسبة قبول الإنجازات'], [Clock, pending, 'طلب بانتظار المراجعة'], [GraduationCap, isAdmin ? `${avg.toFixed(1)}%` : '—', 'متوسط الدرجات العام']];
  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><Activity size={13}/> ANALYTICS</span><h1>التحليلات</h1><p>صورة سريعة عن أداء الطلاب وحركة الطلبات.</p></div><div className="achievements-heading-icon"><Activity size={36}/></div></div>
    <div className="an-stats">{stats.map(([Icon, v, l]) => <div key={l}><Icon size={20}/><b>{v}</b><span>{l}</span></div>)}</div>
    {!isAdmin && <div className="achievement-demo-note">تحليلات الدرجات متاحة للمدير فقط.</div>}
    {isAdmin && <section className="panel"><div className="panel-title"><div><GraduationCap size={20}/><h2>متوسط الدرجات حسب المادة</h2></div></div>
      {bySubject.length ? bySubject.map(x => <Bar key={x.s} label={x.s} value={x.v} max={100} text={`${x.v.toFixed(1)}% · ${x.n}`}/>) : <div className="empty">لا توجد درجات بعد.</div>}</section>}
    {isAdmin && <section className="panel"><div className="panel-title"><div><Activity size={20}/><h2>توزيع الدرجات</h2></div></div>
      {buckets.map(b => <Bar key={b.l} label={b.l} value={b.n} max={Math.max(1, ...buckets.map(x => x.n))}/>)}</section>}
    <section className="panel"><div className="panel-title"><div><CheckCircle2 size={20}/><h2>حالة طلبات الإنجاز</h2></div></div>
      <Bar label="معتمد" value={approved} max={Math.max(1, requests.length)}/><Bar label="مرفوض" value={rejected} max={Math.max(1, requests.length)}/><Bar label="بانتظار المراجعة" value={pending} max={Math.max(1, requests.length)}/></section>
    {byCategory.length > 0 && <section className="panel"><div className="panel-title"><div><h2>الطلبات حسب التصنيف</h2></div></div>{byCategory.map(([c, n]) => <Bar key={c} label={c} value={n} max={byCategory[0][1]}/>)}</section>}
  </div>;
}
