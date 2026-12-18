import React, { useEffect, useState } from 'react';
import { Search, ShieldCheck, Users, Wand2 } from 'lucide-react';
import { supabase } from '../supabase';

const ERR = 'تعذر تنفيذ العملية. تأكد من تشغيل supabase/v13.sql وأن حسابك مدير.';
const roleLabel = { student: 'طالب', teacher: 'معلم', parent: 'ولي أمر', moderator: 'مشرف', admin: 'مدير' };

export function StudentManagement() {
  const [rows, setRows] = useState([]);
  const [term, setTerm] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState('');
  const [classes, setClasses] = useState([]);
  const load = async () => {
    const { data, error } = await supabase.from('profiles').select('id, full_name, email, student_code, active, role, class_id').order('created_at');
    if (error) setMessage(ERR); else setRows(data);
    setLoading(false);
  };
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setMe(data.session?.user?.id || ''));
    supabase.from('classes').select('id,name').order('name').then(({ data }) => setClasses(data || []));
    load(); const on = () => load(); window.addEventListener('nis-live', on); return () => window.removeEventListener('nis-live', on);
  }, []);
  const saveCode = async (row, value) => {
    const code = value.trim().toUpperCase() || null;
    if (code === (row.student_code || null)) return;
    const { error } = await supabase.from('profiles').update({ student_code: code }).eq('id', row.id);
    setMessage(error ? (error.code === '23505' ? 'هذا الكود مستخدم لطالب آخر.' : ERR) : 'تم حفظ الكود.'); load();
  };
  const toggle = async row => {
    if (row.active && !window.confirm(`إيقاف حساب «${row.full_name}»؟ لن يستطيع استخدام المنصة حتى تعيد تفعيله.`)) return;
    const { error } = await supabase.rpc('set_user_active', { p_user: row.id, p_active: !row.active });
    setMessage(error ? ERR : (row.active ? 'تم إيقاف الحساب.' : 'تم تفعيل الحساب.')); load();
  };
  const setRole = async (row, role) => {
    if (!window.confirm(`تغيير دور «${row.full_name}» إلى ${roleLabel[role]}؟`)) return load();
    const { error } = await supabase.rpc('set_user_role', { p_user: row.id, p_role: role });
    setMessage(error ? ERR : 'تم تغيير الدور.'); load();
  };
  const setClass = async (row, v) => {
    const { error } = await supabase.from('profiles').update({ class_id: v ? Number(v) : null }).eq('id', row.id);
    setMessage(error ? ERR : 'تم تحديث الفصل.'); load();
  };
  const assign = async () => {
    const { data, error } = await supabase.rpc('assign_student_codes');
    setMessage(error ? ERR : `تم توليد ${data} كود جديد.`); load();
  };
  const shown = rows.filter(r => `${r.full_name} ${r.email || ''} ${r.student_code || ''}`.toLowerCase().includes(term.toLowerCase()));
  return <section className="panel student-management-panel">
    <div className="panel-title"><div><Users size={21}/><h2>دليل المستخدمين والصلاحيات</h2></div><span className="grades-count">{rows.length} مستخدم</span></div>
    <div className="exam-admin-actions"><button type="button" onClick={assign}><Wand2 size={15}/> توليد أكواد للطلاب بدون كود</button></div>
    {message && <p className="student-management-message" role="status">{message}</p>}
    <label className="student-directory-search"><Search size={15}/><input value={term} onChange={e => setTerm(e.target.value)} placeholder="ابحث بالاسم أو البريد أو الكود"/></label>
    <div className="student-directory-list">{shown.map(item => <article className="student-directory-row" key={item.id}>
      <div className="student-directory-avatar">{(item.full_name || '?').slice(0, 1).toUpperCase()}</div>
      <div className="student-directory-info"><b>{item.full_name}{item.id === me ? ' (أنت)' : ''}</b><span>{item.email || '—'}</span></div>
      <select className="role-select" value={item.role} disabled={item.id === me} onChange={e => setRole(item, e.target.value)} aria-label={`دور ${item.full_name}`}>{Object.entries(roleLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      {item.role === 'student' && <select className="role-select" value={item.class_id || ''} onChange={e => setClass(item, e.target.value)} aria-label={`فصل ${item.full_name}`}><option value="">بدون فصل</option>{classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
      {item.role === 'student' && <input className="student-code-input" defaultValue={item.student_code || ''} placeholder="الكود" aria-label={`كود ${item.full_name}`} onBlur={e => saveCode(item, e.target.value)} dir="ltr"/>}
      <span className={`student-directory-status ${item.active ? 'active' : 'inactive'}`}>{item.active ? 'نشط' : 'موقوف'}</span>
      {item.id !== me && <button type="button" onClick={() => toggle(item)}>{item.active ? 'إيقاف' : 'تفعيل'}</button>}</article>)}
      {!loading && !shown.length && <div className="grades-empty">لا يوجد مستخدمون مطابقون.</div>}</div>
    <div className="achievement-demo-note"><ShieldCheck size={15}/> تغيير الدور يسري عند أول دخول للمستخدم. الحساب الموقوف لا يستطيع استخدام المنصة، وكل العمليات الحساسة تُسجَّل في سجل العمليات.</div>
  </section>;
}
