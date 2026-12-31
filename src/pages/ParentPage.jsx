import React, { useEffect, useState } from 'react';
import { Users, GraduationCap, CalendarCheck, Trophy } from 'lucide-react';
import { supabase } from '../supabase';
import { WeekSummary } from '../components/WeekSummary';

const ST = { present: 'حاضر', late: 'متأخر', absent: 'غائب', excused: 'بعذر' };

export function ParentPage({ user }) {
  const [kids, setKids] = useState(null);
  const [sel, setSel] = useState('');
  const [data, setData] = useState({ grades: [], att: [], ach: [] });
  useEffect(() => { supabase.rpc('my_children').then(({ data: d }) => { setKids(d || []); if (d?.[0]) setSel(d[0].id); }); }, []);
  useEffect(() => {
    if (!sel) return;
    (async () => {
      const [g, a, r] = await Promise.all([
        supabase.from('grades').select('subject,term,score,max_score,created_at').eq('student_id', sel).order('created_at', { ascending: false }).limit(200),
        supabase.from('attendance').select('day,status,note').eq('student_id', sel).order('day', { ascending: false }).limit(90),
        supabase.from('achievement_requests').select('title,category,status,created_at').eq('student_id', sel).order('created_at', { ascending: false }).limit(8)]);
      setData({ grades: g.data || [], att: a.data || [], ach: r.data || [] });
    })();
  }, [sel]);
  if (kids === null) return <div className="empty">جارٍ التحميل…</div>;
  if (!kids.length) return <div className="exams-page section-page"><div className="achievements-heading"><div><span className="eyebrow"><Users size={13}/> PARENT</span><h1>مرحبًا {user.name}</h1><p>لم يُربط حسابك بأي طالب بعد.</p></div></div>
    <div className="achievement-demo-note">اطلب من ابنك/ابنتك فتح «الإعدادات» ثم «دعوة ولي الأمر» وكتابة بريدك الإلكتروني، ثم سجّل الدخول بنفس هذا البريد.</div></div>;
  const bySubject = Object.values(data.grades.reduce((m, g) => { const e = m[g.subject] || (m[g.subject] = { s: g.subject, sum: 0, n: 0 }); e.sum += (g.score / g.max_score) * 100; e.n += 1; return m; }, {})).sort((a, b) => b.sum / b.n - a.sum / a.n);
  const avg = data.grades.length ? data.grades.reduce((a, g) => a + (g.score / g.max_score) * 100, 0) / data.grades.length : null;
  const attended = data.att.filter(x => x.status !== 'absent').length;
  const pct = data.att.length ? Math.round((attended / data.att.length) * 100) : null;
  const approved = data.ach.filter(x => x.status === 'approved').length;
  const kid = kids.find(k => k.id === sel);
  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><Users size={13}/> PARENT</span><h1>متابعة {kid?.name}</h1><p>{kid?.class ? `الفصل: ${kid.class}` : 'نظرة سريعة على أداء ابنك/ابنتك.'}</p></div><div className="achievements-heading-icon"><Users size={36}/></div></div>
    {kids.length > 1 && <div className="shop-tabs">{kids.map(k => <button key={k.id} className={k.id === sel ? 'on' : ''} onClick={() => setSel(k.id)}>{k.name}</button>)}</div>}
    <div className="an-stats"><div><GraduationCap size={20}/><b>{avg === null ? '—' : `${avg.toFixed(1)}%`}</b><span>متوسط الدرجات</span></div><div><CalendarCheck size={20}/><b>{pct === null ? '—' : `${pct}%`}</b><span>نسبة الحضور</span></div><div><Trophy size={20}/><b>{approved}</b><span>إنجازات معتمدة</span></div></div>
    <WeekSummary studentId={sel}/>
    <section className="panel"><div className="panel-title"><div><GraduationCap size={20}/><h2>الدرجات حسب المادة</h2></div></div>
      {bySubject.map(x => <div className="an-bar" key={x.s}><span>{x.s}</span><div><i style={{ width: `${Math.min(100, x.sum / x.n)}%` }}/></div><b>{(x.sum / x.n).toFixed(0)}%</b></div>)}{!bySubject.length && <div className="empty">لا توجد درجات مسجلة بعد.</div>}</section>
    <section className="panel"><div className="panel-title"><div><CalendarCheck size={20}/><h2>آخر أيام الحضور</h2></div></div>
      <div className="section-list">{data.att.slice(0, 10).map(r => <div className="audit-row" key={r.day}><span>{new Date(r.day).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })}{r.note ? ` — ${r.note}` : ''}</span><b>{ST[r.status]}</b></div>)}{!data.att.length && <div className="empty">لا يوجد حضور مسجل.</div>}</div></section>
    <section className="panel"><div className="panel-title"><div><Trophy size={20}/><h2>آخر الإنجازات</h2></div></div>
      <div className="section-list">{data.ach.map((r, i) => <div className="audit-row" key={i}><span>{r.title} <small>({r.category})</small></span><b>{{ approved: 'معتمد', pending: 'قيد المراجعة', rejected: 'مرفوض' }[r.status]}</b></div>)}{!data.ach.length && <div className="empty">لا توجد إنجازات.</div>}</div></section>
    <div className="achievement-demo-note">تجد الإعلانات والمواعيد الخاصة بفصل ابنك في صفحتي «الإعلانات» و«التقويم».</div>
  </div>;
}
