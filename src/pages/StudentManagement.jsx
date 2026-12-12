import React, { useEffect, useState } from 'react';
import { Search, ShieldCheck, Users, Wand2 } from 'lucide-react';
import { supabase } from '../supabase';

const ERR = 'تعذر تنفيذ العملية. تأكد من تشغيل supabase/v10.sql وأن حسابك مدير.';

export function StudentManagement() {
  const [rows, setRows] = useState([]);
  const [term, setTerm] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const load = async () => {
    const { data, error } = await supabase.from('profiles').select('id, full_name, email, student_code, active').eq('role', 'student').order('created_at');
    if (error) setMessage(ERR); else setRows(data);
    setLoading(false);
  };
  useEffect(() => { load(); const on = () => load(); window.addEventListener('nis-live', on); return () => window.removeEventListener('nis-live', on); }, []);
  const saveCode = async (row, value) => {
    const code = value.trim().toUpperCase() || null;
    if (code === (row.student_code || null)) return;
    const { error } = await supabase.from('profiles').update({ student_code: code }).eq('id', row.id);
    setMessage(error ? (error.code === '23505' ? 'هذا الكود مستخدم لطالب آخر.' : ERR) : 'تم حفظ الكود.'); load();
  };
  const toggle = async row => {
    if (row.active && !window.confirm(`إيقاف حساب «${row.full_name}»؟ لن يستطيع الدخول للمنصة حتى تعيد تفعيله.`)) return;
    const { error } = await supabase.from('profiles').update({ active: !row.active }).eq('id', row.id);
    setMessage(error ? ERR : (row.active ? 'تم إيقاف الحساب.' : 'تم تفعيل الحساب.')); load();
  };
  const assign = async () => {
    const { data, error } = await supabase.rpc('assign_student_codes');
    setMessage(error ? ERR : `تم توليد ${data} كود جديد.`); load();
  };
  const shown = rows.filter(r => `${r.full_name} ${r.email || ''} ${r.student_code || ''}`.toLowerCase().includes(term.toLowerCase()));
  return <section className="panel student-management-panel">
    <div className="panel-title"><div><Users size={21}/><h2>دليل الطلاب</h2></div><span className="grades-count">{rows.length} طالب</span></div>
    <div className="exam-admin-actions"><button type="button" onClick={assign}><Wand2 size={15}/> توليد أكواد للطلاب بدون كود</button></div>
    {message && <p className="student-management-message" role="status">{message}</p>}
    <label className="student-directory-search"><Search size={15}/><input value={term} onChange={e => setTerm(e.target.value)} placeholder="ابحث بالاسم أو البريد أو الكود"/></label>
    <div className="student-directory-list">{shown.map(item => <article className="student-directory-row" key={item.id}>
      <div className="student-directory-avatar">{(item.full_name || '?').slice(0, 1).toUpperCase()}</div>
      <div className="student-directory-info"><b>{item.full_name}</b><span>{item.email || '—'}</span></div>
      <input className="student-code-input" defaultValue={item.student_code || ''} placeholder="الكود" aria-label={`كود ${item.full_name}`} onBlur={e => saveCode(item, e.target.value)} dir="ltr"/>
      <span className={`student-directory-status ${item.active ? 'active' : 'inactive'}`}>{item.active ? 'نشط' : 'موقوف'}</span>
      <button type="button" onClick={() => toggle(item)}>{item.active ? 'إيقاف' : 'تفعيل'}</button></article>)}
      {!loading && !shown.length && <div className="grades-empty">لا يوجد طلاب مسجلون بعد. يسجّل الطلاب حساباتهم بأنفسهم من شاشة الدخول.</div>}</div>
    <div className="achievement-demo-note"><ShieldCheck size={15}/> الطالب الموقوف لا يستطيع قراءة أو إضافة بياناته (الإنجازات والدرجات والتحديات)، ويُسجَّل خروجه عند فتح الموقع.</div>
  </section>;
}
