import { registerAccount, loginAccount } from '../auth';
import React, { useState } from 'react';
import { ChevronLeft, GraduationCap, ShieldCheck, Sparkles, Trophy } from 'lucide-react';

export function AuthScreen({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [suspended] = useState(() => { try { const v = sessionStorage.getItem('nis-suspended') === '1'; sessionStorage.removeItem('nis-suspended'); return v; } catch { return false; } });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setError(''); setNotice('');
    if (mode === 'register' && (name.trim().length < 2 || !email.includes('@') || password.length < 6)) {
      setError('اكتب اسمًا صحيحًا وبريدًا صالحًا وكلمة مرور من 6 أحرف على الأقل.'); return;
    }
    setBusy(true);
    const res = mode === 'register' ? await registerAccount({ name, email, password }) : await loginAccount(email, password);
    setBusy(false);
    if (res.error) { setError(res.error); return; }
    if (res.notice) { setNotice(res.notice); setMode('login'); return; }
    onLogin(res.user);
  };
  return <div className="auth-screen"><div className="auth-glow auth-glow-one"/><div className="auth-glow auth-glow-two"/>
    <div className="auth-brand"><div className="brand-mark"><GraduationCap/><span>✦</span></div><div><div className="brand-name">NIS <b>HONORS</b></div><div className="brand-sub">STUDENT ACHIEVEMENT PLATFORM</div></div></div>
    <div className="auth-card"><div className="auth-emblem"><Trophy size={34}/></div><span className="eyebrow auth-eyebrow"><Sparkles size={13}/> YOUR JOURNEY STARTS HERE</span>
      <h1>{mode === 'login' ? 'مرحبًا بعودتك' : 'انضم إلى مجتمع المتفوقين'}</h1><p className="auth-intro">{mode === 'login' ? 'سجّل دخولك لمتابعة إنجازاتك ومنافسات دفعتك.' : 'أنشئ حساب طالب وابدأ في توثيق إنجازاتك.'}</p>
      <div className="auth-tabs"><button className={mode==='login'?'chosen':''} onClick={()=>{setMode('login');setError('')}}>تسجيل الدخول</button><button className={mode==='register'?'chosen':''} onClick={()=>{setMode('register');setError('')}}>حساب جديد</button></div>
      <form onSubmit={submit} className="auth-form">{mode==='register' && <label>الاسم بالكامل<input value={name} onChange={e=>setName(e.target.value)} placeholder="اكتب اسمك" autoComplete="name"/></label>}
        <label>البريد الإلكتروني<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" required/></label>
        <label>كلمة المرور<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••" autoComplete={mode==='login'?'current-password':'new-password'} required/></label>
        {suspended && <div className="auth-error">تم إيقاف حسابك من الإدارة. تواصل مع مدير المنصة.</div>}
        {error && <div className="auth-error">{error}</div>}
        {notice && <div className="auth-error" style={{color:"#6ee7b7",borderColor:"rgba(110,231,183,.4)"}}>{notice}</div>}
        <button className="auth-submit" type="submit">{mode==='login'?'دخول إلى المنصة':'إنشاء حساب طالب'} <ChevronLeft size={17}/></button>
      </form>
      
      <div className="auth-foot"><ShieldCheck size={14}/> حسابات الطلاب لا تحصل على صلاحيات الإدارة</div>
    </div><div className="auth-bottom">© 2026 NIS HONORS <span>ACHIEVE · COMPETE · EXCEL</span></div>
  </div>;
}
