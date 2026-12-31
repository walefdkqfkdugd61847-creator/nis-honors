import React, { useState } from 'react';
import { Settings, ShieldCheck, UserRound, LogOut } from 'lucide-react';
import { supabase } from '../supabase';
import { getTheme, setTheme } from '../theme';
import { getFxQuality, setFxQuality } from '../components/frameFx';
import { ParentInvites } from '../components/ParentInvites';
import { NotificationPrefs } from '../components/NotificationPrefs';

const roleLabel = { admin: 'مدير المنصة', moderator: 'مشرف مراجعة', student: 'طالب' };

export function SettingsPage({ user, onNameChange, onSignOut }) {
  const [name, setName] = useState(user.name || '');
  const [nameMsg, setNameMsg] = useState({ type: '', text: '' });
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [pwMsg, setPwMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState('');
  const [theme, setThemeState] = useState(getTheme());
  const [canInstall, setCanInstall] = useState(!!window.__nisInstall);
  React.useEffect(() => { const on = () => setCanInstall(true); window.addEventListener('nis-install-ready', on); return () => window.removeEventListener('nis-install-ready', on); }, []);
  const pickTheme = t => { setTheme(t); setThemeState(t); };
  const install = async () => { const e = window.__nisInstall; if (!e) return; e.prompt(); await e.userChoice; window.__nisInstall = null; setCanInstall(false); };
  const [fxq, setFxq] = useState(getFxQuality());
  const [delMsg, setDelMsg] = useState({ type: '', text: '' });
  const exportData = async () => {
    setBusy('exp'); const { data, error } = await supabase.rpc('export_my_data'); setBusy('');
    if (error || !data) return setDelMsg({ type: 'error', text: 'تعذر تجهيز البيانات. تأكد من تشغيل supabase/v13.sql.' });
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'nis-honors-my-data.json'; a.click(); URL.revokeObjectURL(url);
  };
  const deleteAccount = async () => {
    const word = window.prompt('سيُحذف حسابك وكل بياناتك نهائيًا ولا يمكن التراجع. اكتب كلمة «حذف» للتأكيد:');
    if (word?.trim() !== 'حذف') return;
    setBusy('del'); const { data, error } = await supabase.rpc('delete_my_account'); setBusy('');
    if (error) return setDelMsg({ type: 'error', text: error.message.includes('last_admin') ? 'لا يمكن حذف آخر مدير للمنصة. رقِّ مديرًا آخر أولًا.' : 'تعذر حذف الحساب.' });
    if (data) { await supabase.auth.signOut(); window.location.assign('/'); }
  };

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

    <NotificationPrefs/>
    {user.role === 'student' && <ParentInvites/>}

    <section className="panel exam-admin">
      <div className="panel-title"><div><Settings size={21}/><h2>المظهر والتطبيق</h2></div></div>
      <div className="shop-tabs"><button className={theme === 'dark' ? 'on' : ''} onClick={() => pickTheme('dark')}>داكن</button><button className={theme === 'light' ? 'on' : ''} onClick={() => pickTheme('light')}>فاتح (تجريبي)</button></div>
      <div><small style={{ color: '#9c98b0' }}>تأثيرات البراويز المتحركة (تلقائي يخفّفها لو جهازك بطيء):</small><div className="shop-tabs" style={{ marginTop: 6 }}>{[['auto', 'تلقائي'], ['high', 'عالٍ'], ['low', 'منخفض'], ['off', 'إيقاف']].map(([k, l]) => <button key={k} className={fxq === k ? 'on' : ''} onClick={() => { setFxQuality(k); setFxq(k); }}>{l}</button>)}</div></div>
      {canInstall && <div className="exam-admin-actions"><button type="button" onClick={install}>تثبيت التطبيق على جهازك</button></div>}
    </section>

    <section className="panel exam-admin">
      <div className="panel-title"><div><ShieldCheck size={21}/><h2>بياناتي وخصوصيتي</h2></div></div>
      <p className="auth-legal" style={{ textAlign: 'right' }}>يمكنك تنزيل نسخة من بياناتك، أو حذف حسابك نهائيًا مع كل بياناته. <a href="/#privacy">سياسة الخصوصية</a></p>
      <div className="exam-admin-actions"><button type="button" className="exam-secondary" onClick={exportData} disabled={busy === 'exp'}>{busy === 'exp' ? 'جارٍ التجهيز…' : 'تنزيل بياناتي (JSON)'}</button><button type="button" className="danger-btn" onClick={deleteAccount} disabled={busy === 'del'}>حذف حسابي نهائيًا</button></div>
      {note(delMsg)}
    </section>

    <section className="panel exam-admin">
      <div className="exam-admin-actions"><button type="button" className="exam-secondary" onClick={onSignOut}><LogOut size={15}/> تسجيل الخروج</button></div>
    </section>
  </div>;
}
