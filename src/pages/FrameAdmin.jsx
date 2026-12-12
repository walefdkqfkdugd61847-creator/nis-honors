import React, { useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import { supabase } from '../supabase';
import { fetchStudentList } from '../db';
import { GRANTABLE, frameName } from '../frames';

export function FrameAdmin() {
  const [students, setStudents] = useState([]);
  const [results, setResults] = useState([]);
  const [pick, setPick] = useState({});
  const [student, setStudent] = useState('');
  const [frame, setFrame] = useState(GRANTABLE[0].id);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    fetchStudentList().then(setStudents);
    supabase.from('exam_results').select('id, student_id, student_name, score, total, created_at, exams(title)').order('created_at', { ascending: false }).limit(60)
      .then(({ data }) => setResults((data || []).sort((a, b) => b.score / b.total - a.score / a.total)));
  }, []);
  const grant = async (userId, frameId, name) => {
    if (!userId) { setMsg('اختر الطالب أولًا.'); return; }
    const { error } = await supabase.from('user_frames').upsert({ user_id: userId, frame_id: frameId, source: 'admin' }, { onConflict: 'user_id,frame_id', ignoreDuplicates: true });
    setMsg(error ? 'تعذر المنح. تأكد من تشغيل supabase/frames.sql.' : `تم منح برواز «${frameName(frameId)}» إلى ${name || 'الطالب'}.`);
  };
  return <section className="panel exam-admin">
    <div className="panel-title"><div><Award size={21}/><h2>منح البراويز</h2></div><span className="exam-history-count">للمدير فقط</span></div>
    {msg && <div className="achievement-demo-note" role="status">{msg}</div>}
    <div className="exam-admin-row"><label>الطالب<select value={student} onChange={e => setStudent(e.target.value)}><option value="">اختر الطالب</option>{students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label>البرواز<select value={frame} onChange={e => setFrame(e.target.value)}>{GRANTABLE.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
      <button type="button" onClick={() => grant(student, frame, students.find(s => s.id === student)?.name)}>منح</button></div>
    {results.length > 0 && <div className="exam-admin-list"><h3>أعلى نتائج الاختبارات</h3>{results.slice(0, 12).map(r => <div key={r.id}>
      <span><b>{r.student_name}</b><small>{r.exams?.title} · {Math.round(r.score / r.total * 100)}% ({r.score}/{r.total})</small></span>
      <span className="frame-grant"><select value={pick[r.id] || GRANTABLE[0].id} onChange={e => setPick(p => ({ ...p, [r.id]: e.target.value }))}>{GRANTABLE.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
        <button type="button" onClick={() => grant(r.student_id, pick[r.id] || GRANTABLE[0].id, r.student_name)}>منح</button></span></div>)}</div>}
  </section>;
}
