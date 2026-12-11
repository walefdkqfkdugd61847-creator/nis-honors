import React, { useEffect, useState } from 'react';
import { Search, ShieldCheck, Users } from 'lucide-react';
import { students } from '../data/students';

export function StudentManagement() {
  const starter = [
    { id: 'st-001', name: 'Mohamed', email: 'mohamed@nis.local', code: 'NIS-001', active: true },
    { id: 'st-002', name: 'Ahmed', email: 'student@nis.local', code: 'NIS-002', active: true },
    { id: 'st-003', name: 'Sara Mohamed', email: 'sara@nis.local', code: 'NIS-003', active: true },
    { id: 'st-004', name: 'Omar Ali', email: 'omar@nis.local', code: 'NIS-004', active: false },
  ];
  const [students, setStudents] = useState(() => {
    try { const saved = localStorage.getItem('nis-honors-student-directory-v1'); if (saved) { const parsed = JSON.parse(saved); if (Array.isArray(parsed)) return parsed; } }
    catch (error) { console.warn('تعذر قراءة دليل الطلاب:', error); }
    return starter;
  });
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [term, setTerm] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => { try { localStorage.setItem('nis-honors-student-directory-v1', JSON.stringify(students)); } catch (error) { console.warn('تعذر حفظ دليل الطلاب:', error); } }, [students]);
  const addStudent = event => {
    event.preventDefault();
    if (name.trim().length < 2 || !/^\S+@\S+\.\S+$/.test(email.trim()) || code.trim().length < 3) { setMessage('راجع الاسم والبريد الإلكتروني وكود الطالب.'); return; }
    if (students.some(item => item.email.toLowerCase() === email.trim().toLowerCase() || item.code.toLowerCase() === code.trim().toLowerCase())) { setMessage('البريد الإلكتروني أو كود الطالب مسجل بالفعل.'); return; }
    setStudents(current => [{ id: `st-${Date.now()}`, name: name.trim(), email: email.trim(), code: code.trim(), active: true }, ...current]);
    setName(''); setEmail(''); setCode(''); setMessage('تمت إضافة الطالب إلى الدليل المحلي.');
  };
  const shown = students.filter(item => `${item.name} ${item.email} ${item.code}`.toLowerCase().includes(term.toLowerCase()));
  const toggleStatus = id => setStudents(current => current.map(item => item.id === id ? { ...item, active: !item.active } : item));
  return <section className="panel student-management-panel">
    <div className="panel-title"><div><Users size={21}/><h2>إدارة دليل الطلاب</h2></div><span className="grades-count">{students.length} طالب</span></div>
    <form className="student-add-form" onSubmit={addStudent}>
      <label>اسم الطالب<input value={name} onChange={e => setName(e.target.value)} placeholder="الاسم بالكامل" required/></label>
      <label>البريد الإلكتروني<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="student@nis.local" required/></label>
      <label>كود الطالب<input value={code} onChange={e => setCode(e.target.value)} placeholder="NIS-005" required/></label>
      <button type="submit">إضافة طالب <Users size={15}/></button>
    </form>
    {message && <p className="student-management-message" role="status">{message}</p>}
    <label className="student-directory-search"><Search size={15}/><input value={term} onChange={e => setTerm(e.target.value)} placeholder="ابحث بالاسم أو البريد أو الكود"/></label>
    <div className="student-directory-list">{shown.map(item => <article className="student-directory-row" key={item.id}><div className="student-directory-avatar">{item.name.slice(0,1).toUpperCase()}</div><div className="student-directory-info"><b>{item.name}</b><span>{item.email} · {item.code}</span></div><span className={`student-directory-status ${item.active ? 'active' : 'inactive'}`}>{item.active ? 'نشط' : 'موقوف'}</span><button type="button" onClick={() => toggleStatus(item.id)}>{item.active ? 'إيقاف' : 'تفعيل'}</button></article>)}{!shown.length && <div className="grades-empty">لا توجد نتائج مطابقة.</div>}</div>
    <div className="achievement-demo-note"><ShieldCheck size={15}/> دليل الطلاب تجريبي ومحلي. تغيير الحالة لا يعطّل تسجيل الدخول الفعلي؛ إدارة الحسابات الحقيقية تتطلب نظام مصادقة وقاعدة بيانات.</div>
  </section>;
}
