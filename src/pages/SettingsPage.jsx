import React, { useState } from 'react';
import { Settings, ShieldCheck, UserRound, LogOut } from 'lucide-react';
import { supabase } from '../supabase';

const roleLabel = { admin: 'مدير المنصة', moderator: 'مشرف مراجعة', student: 'طالب' };

export function SettingsPage({ user, onNameChange, onSignOut }) {
  const [name, setName] = useState(user.name || '');
  const [nameMsg, setNameMsg] = useState({ type: '', text: '' });
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState('');

  const saveName = async e => {
    e.preventDefault();
    const clean = name.trim();
    if (clean.length < 2) return setNameMsg({ type: 'error', text: 'الاسم يجب أن يكون حرفين على الأقل.' });
    setBusy('name');
    const { error } = await supabase.rpc('update_my_name', { new_name: clean });
    if (!error) await supabase.auth.updateUser({ data: { full_name: clean } });
    setBusy('');
    if (error) return setNameMsg({ type: 'error', text: 'تعذر الحفظ. تأكد من تشغيل supabase/settings.sql.' });
    onNameChange(clean); setNameMsg({ type: 'ok', text: 'تم تحديث الاسم.' });
  };
  const savePassword = async e => {
    e.preventDefault();
    if (pw.length < 6) return setPwMsg({ type: 'error', text: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.' });
    if (pw !== pw2) return setPwMsg({ type: 'error', text: 'كلمتا المرور غير متطابقتين.' });
    setBusy('pw');
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy('');
    if (error) return setPwMsg({ type: 'error', text: 'تعذر تغيير كلمة المرور. سجّل الدخول من جديد وحاول مرة أخرى.' });
    setPw(''); setPw2(''); setPwMsg({ type: 'ok', text: 'تم تغيير كلمة المرور.' });
  };
  const note = m => m.text && <div className={m.type === 'error' ? 'auth-error' : 'achievement-demo-note'} role="status">{m.text}</div>;

  return <div className="exams-page settings-page">
    <div className="achievements-heading"><div><span className="eyebrow"><Settings size={13}/> ACCOUNT SETTINGS</span><h1>الإعدادات</h1><p>إدارة بيانات حسابك وكلمة المرور.</p></div><div className="achievements-heading-icon"><Settings size={36}/></div></div>

    <section className="panel exam-admin">
      <div className="panel-title"><div><UserRound size={21}/><h2>بيانات الحساب</h2></div></div>
      <label>البريد الإلكتروني<input value={user.email || ''} readOnly/></label>
      <label>الصلاحية<input value={roleLabel[user.role] || 'طالب'} readOnly/></label>
      <form className="exam-admin-row" onSubmit={saveName}>
        <label>الاسم<input value={name} onChange={e => setName(e.target.value)} maxLength={80} autoComplete="name"/></label>
        <button type="submit" disabled={busy === 'name'}>{busy === 'name' ? 'جارٍ الحفظ…' : 'حفظ الاسم'}</button>
      </form>
      {note(nameMsg)}
    </section>

    <section className="panel exam-admin">
      <div className="panel-title"><div><ShieldCheck size={21}/><h2>تغيير كلمة المرور</h2></div></div>
      <form className="exam-admin-form" onSubmit={savePassword}>
        <label>كلمة المرور الجديدة<input type="password" value={pw} onChange={e => setPw(e.target.value)} autoComplete="new-password"/></label>
        <label>تأكيد كلمة المرور<input type="password" value={pw2} onChange={e => setPw2(e.target.value)} autoComplete="new-password"/></label>
        <div className="exam-admin-actions"><button type="submit" disabled={busy === 'pw'}>{busy === 'pw' ? 'جارٍ الحفظ…' : 'تغيير كلمة المرور'}</button></div>
      </form>
      {note(pwMsg)}
    </section>

    <section className="panel exam-admin">
      <div className="exam-admin-actions"><button type="button" className="exam-secondary" onClick={onSignOut}><LogOut size={15}/> تسجيل الخروج</button></div>
    </section>
  </div>;
}
