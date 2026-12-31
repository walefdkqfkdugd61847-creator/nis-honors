import React, { useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { supabase } from '../supabase';

export function WeekSummary({ studentId, title = 'ملخص الأسبوع' }) {
  const [s, setS] = useState(undefined);
  useEffect(() => { if (studentId) supabase.rpc('week_summary', { p_student: studentId }).then(({ data }) => setS(data || null)); }, [studentId]);
  if (!s) return null;
  const a = s.attendance || {};
  return <section className="panel"><div className="panel-title"><div><CalendarDays size={20}/><h2>{title}</h2></div><span className="exam-history-count">آخر 7 أيام</span></div>
    <div className="an-stats"><div><b>{a.present ?? 0}</b><span>حاضر</span></div><div><b>{a.late ?? 0}</b><span>متأخر</span></div><div><b>{a.absent ?? 0}</b><span>غائب</span></div><div><b>{s.approved ?? 0}</b><span>إنجاز معتمد</span></div><div><b>{s.homework_due ?? 0}</b><span>واجب مستحق</span></div></div>
    {s.grades?.length > 0 && <div className="section-list" style={{ marginTop: 10 }}>{s.grades.slice(0, 6).map((g, i) => <div className="audit-row" key={i}><span>{g.subject}</span><b>{g.score} / {g.max}</b></div>)}</div>}
    {s.homework_graded?.length > 0 && <div className="section-list" style={{ marginTop: 8 }}>{s.homework_graded.map((g, i) => <div className="audit-row" key={i}><span>واجب: {g.title}</span><b>{g.score} / {g.max}</b></div>)}</div>}
  </section>;
}
