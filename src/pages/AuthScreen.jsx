import { Captcha, CAPTCHA_ENABLED } from '../components/Captcha';
import { registerAccount, loginAccount, signInWithGoogle, sendPasswordReset } from '../auth';
import React, { useEffect, useState } from 'react';
import { ChevronLeft, GraduationCap, ShieldCheck, Sparkles, Trophy } from 'lucide-react';

export function AuthScreen({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [captcha, setCaptcha] = useState('');
  const [suspended] = useState(() => { try { const v = sessionStorage.getItem('nis-suspended') === '1'; sessionStorage.removeItem('nis-suspended'); return v; } catch { return false; } });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search + '&' + window.location.hash.replace(/^#/, ''));
    const d = (q.get('error_description') || '').toLowerCase();
    if (d) { setError(d.includes('database error') || d.includes('domain') ? 'هذا البريد غير مسموح بالتسجيل. استخدم بريد المدرسة الرسمي.' : 'تعذر تسجيل الدخول. حاول مرة أخرى.'); window.history.replaceState({}, '', window.location.pathname); }
  }, []);
  const google = async () => { setError(''); const r = await signInWithGoogle(); if (r.error) setError(r.error); };
  const submit = async (e) => {
    e.preventDefault(); setError(''); setNotice('');
    if (mode === 'register' && (name.trim().length < 2 || !email.includes('@') || password.length < 6)) {
      setError('اكتب اسمًا صحيحًا وبريدًا صالحًا وكلمة مرور من 6 أحرف على الأقل.'); return;
    }
    if (mode === 'forgot') {
      if (!email.includes('@')) { setError('اكتب بريدك الإلكتروني.'); return; }
      setBusy(true); const r = await sendPasswordReset(email, captcha); setBusy(false);
      if (r.error) setError(r.error); else setNotice('إن كان البريد مسجلًا فستصلك رسالة لإعادة تعيين كلمة المرور. افحص بريدك.');
      return;
    }
    if (CAPTCHA_ENABLED && !captcha) { setError('أكمل التحقق من أنك لست روبوتًا.'); return; }
    setBusy(true);
    const res = mode === 'register' ? await registerAccount({ name, email, password, captchaToken: captcha }) : await loginAccount(email, password, captcha);
    setBusy(false);
    if (res.error) { setError(res.error); return; }
    if (res.notice) { setNotice(res.notice); setMode('login'); return; }
    onLogin(res.user);
  };
  return <div className="auth-screen"><div className="auth-glow auth-glow-one"/><div className="auth-glow auth-glow-two"/>
    <div className="auth-brand"><div className="brand-mark"><GraduationCap/><span>✦</span></div><div><div className="brand-name">NIS <b>HONORS</b></div><div className="brand-sub">STUDENT ACHIEVEMENT PLATFORM</div></div></div>
    <div className="auth-card"><div className="auth-emblem"><Trophy size={34}/></div><span className="eyebrow auth-eyebrow"><Sparkles size={13}/> YOUR JOURNEY STARTS HERE</span>
      <h1>{mode === 'login' ? 'مرحبًا بعودتك' : mode === 'forgot' ? 'استرجاع كلمة المرور' : 'انضم إلى مجتمع المتفوقين'}</h1><p className="auth-intro">{mode === 'login' ? 'سجّل دخولك لمتابعة إنجازاتك ومنافسات دفعتك.' : 'أنشئ حساب طالب وابدأ في توثيق إنجازاتك.'}</p>
      <div className="auth-tabs"><button className={mode==='login'?'chosen':''} onClick={()=>{setMode('login');setError('')}}>تسجيل الدخول</button><button className={mode==='register'?'chosen':''} onClick={()=>{setMode('register');setError('')}}>حساب جديد</button></div>
      <form onSubmit={submit} className="auth-form">{mode==='register' && <label>الاسم بالكامل<input value={name} onChange={e=>setName(e.target.value)} placeholder="اكتب اسمك" autoComplete="name"/></label>}
        <label>البريد الإلكتروني<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email" required/></label>
        {mode !== 'forgot' && <label>كلمة المرور<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••" autoComplete={mode==='login'?'current-password':'new-password'} required/></label>}
        <Captcha onToken={setCaptcha}/>
        {mode === 'login' && <button type="button" className="auth-link" onClick={() => { setMode('forgot'); setError(''); setNotice(''); }}>نسيت كلمة المرور؟</button>}
        {suspended && <div className="auth-error">تم إيقاف حسابك من الإدارة. تواصل مع مدير المنصة.</div>}
        {error && <div className="auth-error">{error}</div>}
        {notice && <div className="auth-error" style={{color:"#6ee7b7",borderColor:"rgba(110,231,183,.4)"}}>{notice}</div>}
        <button className="auth-submit" type="submit" disabled={busy}>{mode==='login'?'دخول إلى المنصة':mode==='forgot'?'إرسال رابط الاسترجاع':'إنشاء حساب طالب'} <ChevronLeft size={17}/></button>
        {mode === 'forgot' && <button type="button" className="auth-link" onClick={() => { setMode('login'); setError(''); setNotice(''); }}>العودة لتسجيل الدخول</button>}
      </form>
      {mode !== 'forgot' && <><div className="auth-or"><span>أو</span></div><button type="button" className="google-btn" onClick={google}><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg> المتابعة بحساب Google</button></>}
      <div className="auth-foot"><ShieldCheck size={14}/> حسابات الطلاب لا تحصل على صلاحيات الإدارة</div>
      <div className="auth-legal">بالمتابعة فأنت توافق على <a href="/#terms">شروط الاستخدام</a> و<a href="/#privacy">سياسة الخصوصية</a></div>
    </div><div className="auth-bottom">© 2026 NIS HONORS <span>ACHIEVE · COMPETE · EXCEL</span></div>
  </div>;
}
