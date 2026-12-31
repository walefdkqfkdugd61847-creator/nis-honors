import React, { useEffect, useState } from 'react';
import { Archive } from 'lucide-react';
import { supabase } from '../supabase';

export function ArchivePanel({ studentId }) {
  const [years, setYears] = useState([]);
  const [rows, setRows] = useState([]);
  useEffect(() => { (async () => {
    const [y, g] = await Promise.all([supabase.from('academic_years').select('id,label').order('archived_at', { ascending: false }), supabase.from('grades_archive').select('year_id,subject,score,max_score').eq('student_id', studentId)]);
    setYears(y.data || []); setRows(g.data || []);
  })(); }, [studentId]);
  const mine = years.filter(y => rows.some(r => r.year_id === y.id));
  if (!mine.length) return null;
  return <section className="panel"><div className="panel-title"><div><Archive size={20}/><h2>سجل الأعوام السابقة</h2></div></div>
    {mine.map(y => { const by = {}; rows.filter(r => r.year_id === y.id).forEach(r => { (by[r.subject] ||= []).push((r.score / r.max_score) * 100); });
      return <div key={y.id} style={{ marginBottom: 10 }}><b>{y.label}</b>{Object.entries(by).map(([sub, v]) => <div className="an-bar" key={sub}><span>{sub}</span><div><i style={{ width: `${v.reduce((a, b) => a + b, 0) / v.length}%` }}/></div><b>{(v.reduce((a, b) => a + b, 0) / v.length).toFixed(0)}%</b></div>)}</div>; })}
  </section>;
}
