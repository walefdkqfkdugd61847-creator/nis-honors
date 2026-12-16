import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { supabase } from '../supabase';

export function ResetPasswordScreen({ onDone }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault();
    if (pw.length < 6) return setMsg('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
    if (pw !== pw2) return setMsg('كلمتا المرور غير متطابقتين.');
    setBusy(true); const { error } = await supabase.auth.updateUser({ password: pw }); setBusy(false);
    if (error) return setMsg('انتهت صلاحية الرابط. اطلب رابطًا جديدًا من شاشة الدخول.');
    onDone();
  };
  return <div className="auth-screen"><div className="auth-glow auth-glow-one"/><div className="auth-glow auth-glow-two"/>
    <div className="auth-card"><div className="auth-emblem"><KeyRound size={34}/></div><h1>كلمة مرور جديدة</h1><p className="auth-intro">اختر كلمة مرور جديدة لحسابك.</p>
      <form className="auth-form" onSubmit={submit}>
        <label>كلمة المرور الجديدة<input type="password" value={pw} onChange={e => setPw(e.target.value)} autoComplete="new-password" required/></label>
        <label>تأكيد كلمة المرور<input type="password" value={pw2} onChange={e => setPw2(e.target.value)} autoComplete="new-password" required/></label>
        {msg && <div className="auth-error">{msg}</div>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ كلمة المرور'}</button>
      </form></div></div>;
}
