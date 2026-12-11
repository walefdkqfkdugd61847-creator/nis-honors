import { supabase } from './supabase';
import { loadProfile, signOutAccount } from './auth';
import React, { useEffect, useState } from 'react';
import { Bell, ChevronDown, ChevronLeft, Crown, FileBadge, GraduationCap, Medal, Menu, Search, Settings, ShieldCheck, Sparkles, Star, Trophy, Users, X, ArrowUpRight, LogOut, UserRound, ClipboardCheck, Gem } from 'lucide-react';
import { students, nav } from './data/students';
import { Stat, PanelTitle, Achievement } from './components/common';
import { StudentDashboard } from './pages/StudentDashboard';
import { ExamsPage } from './pages/ExamsPage';
import { GradesPage } from './pages/GradesPage';
import { AcademicReportPage } from './pages/AcademicReportPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { HallOfFamePage } from './pages/HallOfFamePage';
import { AuthScreen } from './pages/AuthScreen';
import { AchievementSubmission } from './pages/AchievementSubmission';
import { StudentRequests } from './pages/StudentRequests';
import { AdminReview } from './pages/AdminReview';
import { AchievementsPage } from './pages/AchievementsPage';
import { CertificatesPage } from './pages/CertificatesPage';
import { StudentProfile } from './pages/StudentProfile';

export function App() {
  const [authUser, setAuthUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  useEffect(() => {
    let alive = true;
    const apply = async (session) => { const u = session?.user ? await loadProfile(session.user) : null; if (alive) { setAuthUser(u); setAuthReady(true); } };
    supabase.auth.getSession().then(({ data }) => apply(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => { setTimeout(() => apply(session), 0); });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);
  const [active, setActive] = useState('الرئيسية');
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState(false);
  const [notifications, setNotifications] = useState(() => {
    const starter = [
      { id: 1, type: 'success', title: 'تم اعتماد إنجازك', message: 'تم اعتماد إنجاز الدرجة النهائية في Data Structures.', time: 'منذ ساعة', read: false },
      { id: 2, type: 'award', title: 'تحديث لوحة الشرف', message: 'تم تحديث ترتيب الطلاب وإضافة أحدث النتائج.', time: 'منذ ساعتين', read: false },
      { id: 3, type: 'certificate', title: 'شهادة جديدة متاحة', message: 'يمكنك الآن استعراض شهادة الأداء المتميز.', time: 'أمس', read: true },
      { id: 4, type: 'info', title: 'مرحبًا بك في NIS HONORS', message: 'تابع إنجازاتك وشهاداتك من مكان واحد.', time: 'منذ يومين', read: true },
    ];
    try {
      const saved = localStorage.getItem('nis-honors-notifications-v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (error) { console.warn('تعذر قراءة الإشعارات المحفوظة:', error); }
    return starter;
  });
  useEffect(() => {
    try { localStorage.setItem('nis-honors-notifications-v1', JSON.stringify(notifications)); }
    catch (error) { console.warn('تعذر حفظ الإشعارات على هذا الجهاز:', error); }
  }, [notifications]);
  const [query, setQuery] = useState('');
  const [reviewItems, setReviewItems] = useState(() => {
    const starter = [
      { id: 1, student: 'Ahmed Hassan', achievement: 'الدرجة النهائية في Data Structures', category: 'تفوق أكاديمي', submitted: 'منذ 25 دقيقة' },
      { id: 2, student: 'Sara Mohamed', achievement: 'الحصول على 95% في اختبار OOP', category: 'نتيجة اختبار', submitted: 'منذ ساعة' },
      { id: 3, student: 'Omar Ali', achievement: 'إتمام مشروع قواعد البيانات', category: 'مشروع دراسي', submitted: 'منذ 3 ساعات' },
    ];
    try {
      const saved = localStorage.getItem('nis-honors-review-pending-v1');
      if (saved) { const parsed = JSON.parse(saved); if (Array.isArray(parsed)) return parsed; }
    } catch (error) { console.warn('تعذر قراءة الطلبات المحفوظة:', error); }
    return starter;
  });
  const [reviewedItems, setReviewedItems] = useState(() => {
    try {
      const saved = localStorage.getItem('nis-honors-review-history-v1');
      if (saved) { const parsed = JSON.parse(saved); if (Array.isArray(parsed)) return parsed; }
    } catch (error) { console.warn('تعذر قراءة سجل المراجعة المحفوظ:', error); }
    return [];
  });
  useEffect(() => {
    try {
      localStorage.setItem('nis-honors-review-pending-v1', JSON.stringify(reviewItems));
      localStorage.setItem('nis-honors-review-history-v1', JSON.stringify(reviewedItems));
    } catch (error) { console.warn('تعذر حفظ سجل المراجعة على هذا الجهاز:', error); }
  }, [reviewItems, reviewedItems]);
  const reviewItem = (id, status, decisionNote = '') => {
    const item = reviewItems.find(entry => entry.id === id);
    if (!item) return;
    setReviewItems(items => items.filter(entry => entry.id !== id));
    setReviewedItems(items => [{ ...item, status, decisionNote, reviewedAt: new Date().toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }) }, ...items]);
    const approved = status === 'approved';
    setNotifications(items => [{
      id: Date.now(),
      type: approved ? 'success' : 'info',
      title: approved ? 'تم اعتماد إنجاز' : 'تم رفض طلب إنجاز',
      message: `${item.achievement} — ${approved ? 'تم اعتماد الطلب' : 'لم تتم الموافقة على الطلب'} المقدم من ${item.student}.${decisionNote ? ` ملاحظة المراجع: ${decisionNote}` : ''}`,
      time: new Date().toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }),
      read: false,
    }, ...items]);
  };
  const filtered = students.filter(s => s.name.toLowerCase().includes(query.toLowerCase()));
  const select = label => { setActive(label); setMenuOpen(false); setNotice(false); };
  const unreadCount = notifications.filter(item => !item.read).length;
  const markNotificationRead = id => setNotifications(items => items.map(item => item.id === id ? { ...item, read: true } : item));
  const markAllNotificationsRead = () => setNotifications(items => items.map(item => ({ ...item, read: true })));
  const signOut = () => { signOutAccount(); setAuthUser(null); setActive('الرئيسية'); setMenuOpen(false); };
  if (!authReady) return <div style={{minHeight:'100vh',display:'grid',placeItems:'center',color:'#cbd5e1'}}>جارٍ التحميل…</div>;
  if (!authUser) return <AuthScreen onLogin={setAuthUser}/>;
  const canReview = authUser.role === 'admin' || authUser.role === 'moderator';
  const visibleNav = canReview ? nav.filter(item => item.label !== 'تقديم إنجاز' && item.label !== 'طلباتي') : nav.filter(item => item.label !== 'الإدارة');
  return <div className="app-shell">
    <header className="topbar">
      <button className="mobile-menu icon-btn" onClick={() => setMenuOpen(!menuOpen)} aria-label="القائمة">{menuOpen ? <X/> : <Menu/>}</button>
      <div className="brand"><div className="brand-mark"><GraduationCap/><span>✦</span></div><div><div className="brand-name">NIS <b>HONORS</b></div><div className="brand-sub">STUDENT ACHIEVEMENT PLATFORM</div></div></div>
      <nav className="top-nav">{visibleNav.map(({label,icon:Icon}) => <button key={label} className={`nav-pill ${active===label?'active':''}`} onClick={()=>select(label)}><Icon size={17}/><span>{label}</span></button>)}</nav>
      <div className="top-actions"><button className="icon-btn notification" onClick={()=>select('الإشعارات')} aria-label="الإشعارات"><Bell size={19}/>{unreadCount > 0 && <i>{unreadCount}</i>}</button><button className="user-mini" onClick={()=>select('ملفي الشخصي')}><span className="avatar avatar-violet">{(authUser.name || 'M').slice(0,1).toUpperCase()}</span><ChevronDown size={14}/></button></div>
    </header>
    <div className="layout">
      <aside className={`sidebar ${menuOpen?'show':''}`}>
        <div className="profile-card"><div className="profile-halo"><div className="profile-avatar">{(authUser.name||"N").trim()[0].toUpperCase()}</div><Crown className="profile-crown" size={22}/></div><span className="pro-tag"><Star size={11} fill="currentColor"/> PRO</span><h3>{authUser.name} {authUser.role === 'admin' && <Crown size={15} className="gold-icon"/>}</h3><p>{authUser.role === 'admin' ? 'مدير المنصة' : authUser.role === 'moderator' ? 'مشرف مراجعة' : 'NIS Student'}</p><div className="level-row"><div className="level-shield"><Gem size={21}/><b>12</b></div><div className="level-info"><span>المستوى الحالي</span><div className="xp-track"><i/></div><small><b>680</b> / 1000 XP</small></div></div></div>
        <div className="side-links">{visibleNav.map(({label,icon:Icon})=><button key={label} className={active===label?'selected':''} onClick={()=>select(label)}><Icon size={19}/><span>{label==='الإدارة'?'لوحة التحكم':label}</span>{active===label&&<ChevronLeft size={15}/>}</button>)}<button onClick={()=>select('ملفي الشخصي')}><UserRound size={19}/><span>ملفي الشخصي</span></button><button onClick={()=>select('الإعدادات')}><Settings size={19}/><span>الإعدادات</span></button></div>
        <button className="logout" onClick={signOut}><LogOut size={17}/> تسجيل الخروج</button><div className="side-footer"><GraduationCap size={25}/><span>ACHIEVE · COMPETE · EXCEL</span></div>
      </aside>
      <main className="main-content">
        {active === 'تقديم إنجاز' && !canReview ? <AchievementSubmission user={authUser} onSubmit={item => setReviewItems(items => [item, ...items])}/> : active === 'طلباتي' && !canReview ? <StudentRequests user={authUser} pending={reviewItems} reviewed={reviewedItems}/> : active === 'الإشعارات' ? <NotificationsPage items={notifications} onRead={markNotificationRead} onReadAll={markAllNotificationsRead}/> : active === 'الإدارة' && canReview ? <AdminReview items={reviewItems} reviewed={reviewedItems} onReview={reviewItem} userRole={authUser.role}/> : active === 'لوحة الشرف' ? <HallOfFamePage/> : active === 'الإنجازات' ? <AchievementsPage/> : active === 'ملفي الشخصي' ? <StudentProfile user={authUser}/> : active === 'الشهادات' ? <CertificatesPage user={authUser}/> : active === 'الاختبارات' ? <ExamsPage user={authUser}/> : active === 'الدرجات' ? <GradesPage user={authUser}/> : active === 'التقارير الأكاديمية' ? <AcademicReportPage user={authUser}/> : authUser.role === 'student' ? <StudentDashboard user={authUser} pending={reviewItems} reviewed={reviewedItems} onNavigate={select}/> : <>
        <section className="hero"><div className="hero-stars">✦　·　✧　　　✦　　·　✧</div><div className="hero-copy"><span className="eyebrow"><Sparkles size={13}/> YOUR JOURNEY TO EXCELLENCE</span><h1>NIS <em>HONORS</em></h1><div className="hero-motto">ACHIEVE <i>•</i> COMPETE <i>•</i> BE THE BEST</div><p>معًا نحو التميز والنجاح</p></div><div className="hero-trophy"><div className="trophy-glow"/><Trophy size={112} strokeWidth={1.2}/><div className="trophy-laurel">❧</div></div><div className="hero-bottom">A NEW CHAPTER OF ACHIEVEMENT <span>✦</span></div></section>
        <section className="stats-grid">
          <Stat icon={Users} number="120+" label="طالب في الدفعة" tone="gold"/><Stat icon={Trophy} number="35" label="إنجاز حتى الآن" tone="purple"/><Stat icon={ClipboardCheck} number="18" label="اختبار تم إجراؤه" tone="blue"/><div className="highlight-stat"><div className="big-star"><Star fill="currentColor" size={34}/></div><div><b>أنت من أفضل الطلاب!</b><span>مستواك الحالي: <strong>12</strong></span></div><ArrowUpRight className="trend"/></div>
        </section>
        <section className="content-grid">
          <div className="panel leaderboard"><PanelTitle icon={Crown} title="لوحة الشرف" action="عرض الكل" onClick={()=>select('لوحة الشرف')}/><div className="table-tools"><span>ترتيب الطلاب حسب الأداء</span><label className="searchbox"><Search size={14}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث عن طالب"/></label></div><div className="table-head"><span>#</span><span>الطالب</span><span>الدرجة</span><span>الإنجازات</span></div><div className="student-list">{filtered.map(s=><div className={`student-row ${s.you?'you':''}`} key={s.rank}><span className={`rank rank-${s.rank}`}>{s.rank<=3?<Medal size={21}/>:s.rank}</span><div className="student-name"><span className={`avatar avatar-${s.color}`}>{s.avatar}</span><b>{s.name}</b>{s.you&&<small>أنت هنا</small>}</div><strong className="score">{s.score}</strong><span className="points">{s.points} <Star size={13} fill="currentColor"/></span></div>)}{filtered.length===0&&<div className="empty">لا توجد نتائج مطابقة.</div>}</div></div>
          <div className="panel achievements"><PanelTitle icon={Medal} title="أحدث الإنجازات" action="عرض الكل" onClick={()=>select('الإنجازات')}/><Achievement icon={Trophy} tone="gold" title="تحقيق الدرجة النهائية" detail="في مادة Data Structures" time="منذ ساعة"/><Achievement icon={Star} tone="purple" title="مستوى جديد!" detail="تم الوصول إلى المستوى 12" time="منذ ساعتين"/><Achievement icon={ShieldCheck} tone="blue" title="إنجاز مميز" detail="تحقيق 95% في اختبار OOP" time="منذ 3 ساعات"/><button className="all-achievements" onClick={()=>select('الإنجازات')}>استكشف كل الإنجازات <ChevronLeft size={15}/></button></div>
          <div className="panel certificates"><PanelTitle icon={FileBadge} title="شهادات التقدير" action="عرض الكل" onClick={()=>select('الشهادات')}/><div className="certificate-preview"><div className="cert-frame"><div className="cert-logo">NIS HONORS</div><div className="cert-title">شهادة تقدير</div><p>تُمنح للطالب / <b>محمد</b></p><p>تقديرًا لتحقيقه أداءً متميزًا في اختبار</p><strong>Data Structures</strong><div className="cert-seal">✦</div><div className="cert-signatures"><span>Academic Team</span><span>HONORS ADMIN</span></div></div></div><button className="download-cert" onClick={()=>select('الشهادات')}>استعرض شهاداتي <ChevronLeft size={15}/></button></div>
        </section>
        <section className="challenge-banner"><div className="challenge-art"><GraduationCap size={58}/><Sparkles size={20}/></div><div><span className="eyebrow">YOUR NEXT MILESTONE</span><h2>اختبر نفسك .. وحقق المزيد من الإنجازات!</h2><p>كل اختبار هو فرصة جديدة للتميز والتفوق</p></div><button onClick={()=>select('الاختبارات')}>ابدأ الاختبارات الآن <ChevronLeft size={17}/></button></section>
        <footer className="footer"><span>© 2026 NIS HONORS</span><span>MADE FOR ACHIEVERS <Star size={12} fill="currentColor"/></span></footer>
        </>}
      </main>
    </div>
  </div>;
}
