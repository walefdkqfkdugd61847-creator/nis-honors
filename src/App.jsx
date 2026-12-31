import { supabase } from './supabase';
import { loadProfile, signOutAccount } from './auth';
import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Bell, ChevronDown, ChevronLeft, Crown, FileBadge, GraduationCap, Medal, Menu, Search, Settings, ShieldCheck, Sparkles, Star, Trophy, Users, X, ArrowUpRight, LogOut, UserRound, ClipboardCheck, Gem, Coins } from 'lucide-react';
import { nav } from './data/students';
import { approvedOf, achievementsFrom, same, levelFor, tierOfLevel } from './derive';
import { FramedAvatar } from './components/FramedAvatar';
import { effectiveFrame } from './frames';
import { FrameUnlockModal } from './components/FrameUnlockModal';
import { fetchRequests, submitRequest, reviewRequest, fetchGrades, fetchRanking } from './db';
import { Stat, PanelTitle, Achievement } from './components/common';
import { StudentDashboard } from './pages/StudentDashboard';
import { CommandPalette } from './components/CommandPalette';
import { ResetPasswordScreen } from './pages/ResetPasswordScreen';
import { getWallet, unreadMessages } from './api';
import { AuthScreen } from './pages/AuthScreen';

const CalendarPage = lazy(() => import('./pages/CalendarPage').then(m => ({ default: m.CalendarPage })));
const AnnouncementsPage = lazy(() => import('./pages/AnnouncementsPage').then(m => ({ default: m.AnnouncementsPage })));
const LibraryPage = lazy(() => import('./pages/LibraryPage').then(m => ({ default: m.LibraryPage })));
const ChallengesPage = lazy(() => import('./pages/ChallengesPage').then(m => ({ default: m.ChallengesPage })));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage').then(m => ({ default: m.AnalyticsPage })));
const ParentPage = lazy(() => import('./pages/ParentPage').then(m => ({ default: m.ParentPage })));
const TimetablePage = lazy(() => import('./pages/TimetablePage').then(m => ({ default: m.TimetablePage })));
const PollsPage = lazy(() => import('./pages/PollsPage').then(m => ({ default: m.PollsPage })));
const AIPage = lazy(() => import('./pages/AIPage').then(m => ({ default: m.AIPage })));
const HomeworkPage = lazy(() => import('./pages/HomeworkPage').then(m => ({ default: m.HomeworkPage })));
const AttendancePage = lazy(() => import('./pages/AttendancePage').then(m => ({ default: m.AttendancePage })));
const HelpPage = lazy(() => import('./pages/HelpPage').then(m => ({ default: m.HelpPage })));
const ShopPage = lazy(() => import('./pages/ShopPage').then(m => ({ default: m.ShopPage })));
const MessagesPage = lazy(() => import('./pages/MessagesPage').then(m => ({ default: m.MessagesPage })));
const ContestsPage = lazy(() => import('./pages/ContestsPage').then(m => ({ default: m.ContestsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then(m => ({ default: m.SettingsPage })));
const ExamsPage = lazy(() => import('./pages/ExamsPage').then(m => ({ default: m.ExamsPage })));
const GradesPage = lazy(() => import('./pages/GradesPage').then(m => ({ default: m.GradesPage })));
const AcademicReportPage = lazy(() => import('./pages/AcademicReportPage').then(m => ({ default: m.AcademicReportPage })));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage').then(m => ({ default: m.NotificationsPage })));
const HallOfFamePage = lazy(() => import('./pages/HallOfFamePage').then(m => ({ default: m.HallOfFamePage })));
const AchievementSubmission = lazy(() => import('./pages/AchievementSubmission').then(m => ({ default: m.AchievementSubmission })));
const StudentRequests = lazy(() => import('./pages/StudentRequests').then(m => ({ default: m.StudentRequests })));
const AdminReview = lazy(() => import('./pages/AdminReview').then(m => ({ default: m.AdminReview })));
const AchievementsPage = lazy(() => import('./pages/AchievementsPage').then(m => ({ default: m.AchievementsPage })));
const CertificatesPage = lazy(() => import('./pages/CertificatesPage').then(m => ({ default: m.CertificatesPage })));
const StudentProfile = lazy(() => import('./pages/StudentProfile').then(m => ({ default: m.StudentProfile })));

export function App() {
  const [authUser, setAuthUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [adminStats, setAdminStats] = useState({ students: null, exams: null });
  useEffect(() => {
    if (!authUser || (authUser.role !== 'admin' && authUser.role !== 'moderator')) return;
    let alive = true;
    (async () => {
      const ex = await supabase.from('exams').select('id', { count: 'exact', head: true });
      const st = authUser.role === 'admin' ? await supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student') : null;
      if (alive) setAdminStats({ exams: ex.error ? null : ex.count, students: st && !st.error ? st.count : null });
    })();
    return () => { alive = false; };
  }, [authUser?.id, authUser?.role]);
  useEffect(() => {
    let alive = true;
    const apply = async (session) => {
      if (session?.user) { try { await supabase.rpc('claim_parent_invites'); } catch { /* ignore */ } } let u = session?.user ? await loadProfile(session.user) : null; if (u?.suspended) { try { sessionStorage.setItem('nis-suspended', '1'); } catch { /* ignore */ } await signOutAccount(); u = null; } if (alive) { setAuthUser(u); setAuthReady(true); } };
    supabase.auth.getSession().then(({ data }) => apply(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((evt, session) => { if (evt === 'PASSWORD_RECOVERY') setRecovery(true); setTimeout(() => apply(session), 0); });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);
  const [active, setActive] = useState('الرئيسية');
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState(false);
  const [query, setQuery] = useState('');
  const [requests, setRequests] = useState([]);
  const [grades, setGrades] = useState([]);
  const [rankingRaw, setRankingRaw] = useState([]);
  const [readIds, setReadIds] = useState([]);
  const [bonusXp, setBonusXp] = useState(0);
  const [challengeCount, setChallengeCount] = useState(0);
  const [ownedFrames, setOwnedFrames] = useState([]);
  const [newFrames, setNewFrames] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [dbNotifs, setDbNotifs] = useState([]);
  const [unreadMsgs, setUnreadMsgs] = useState(0);
  const isStaff = ['admin', 'moderator', 'teacher'].includes(authUser?.role);
  const readKey = `nis-honors-read-v1-${authUser?.id || 'x'}`;
  useEffect(() => {
    document.body.classList.toggle('menu-open', menuOpen);
    const onKey = e => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); document.body.classList.remove('menu-open'); };
  }, [menuOpen]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  useEffect(() => {
    if (!authUser || authUser.role !== 'student') return;
    let raw = '';
    try { raw = sessionStorage.getItem('nis-pending-checkin') || ''; } catch { /* ignore */ }
    const m = (window.location.hash || raw).match(/^#?checkin=(\d+)\.([0-9a-f]{10})$/);
    if (!m) return;
    try { sessionStorage.removeItem('nis-pending-checkin'); } catch { /* ignore */ }
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    const msgs = { expired: 'انتهت جلسة الحضور أو أُغلقت.', wrong_class: 'هذه الجلسة ليست لفصلك.', bad_token: 'الرمز انتهت صلاحيته. امسح الرمز الحالي من شاشة المعلم.', forbidden: 'لا يمكن تسجيل الحضور بهذا الحساب.' };
    supabase.rpc('qr_checkin', { p_id: Number(m[1]), p_token: m[2] }).then(({ data, error }) => {
      window.alert(!error && data?.ok ? `تم تسجيل حضورك ✓ (${data.status === 'late' ? 'متأخر' : 'حاضر'})` : (msgs[data?.error] || 'تعذر تسجيل الحضور. حاول مرة أخرى.'));
      reloadRef.current?.();
    });
  }, [authUser?.id, authUser?.role]);
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && navigator.onLine === false);
  useEffect(() => { const on = () => setOffline(false), off = () => setOffline(true); window.addEventListener('online', on); window.addEventListener('offline', off); return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); }; }, []);
  const reloadRef = useRef(null);
  useEffect(() => {
    const onKey = e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen(o => !o); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (!authUser) return;
    let timer;
    const channel = supabase.channel('nis-live').on('postgres_changes', { event: '*', schema: 'public' }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => { reloadRef.current?.(); window.dispatchEvent(new Event('nis-live')); }, 700);
    }).subscribe();
    return () => { clearTimeout(timer); supabase.removeChannel(channel); };
  }, [authUser?.id]);
  const reloadAll = async () => {
    if (!authUser) return;
    const [reqs, grs, rk] = await Promise.all([fetchRequests(), fetchGrades(authUser), fetchRanking()]);
    setRequests(reqs); setGrades(grs); setRankingRaw(rk);
    const { data: cc } = await supabase.from('challenge_completions').select('challenges(xp)').eq('student_id', authUser.id).eq('status', 'approved');
    setBonusXp((cc || []).reduce((sum, r) => sum + (r.challenges?.xp || 0), 0));
    const [w, um] = await Promise.all([getWallet(), unreadMessages()]);
    setWallet(w); setUnreadMsgs(um);
    const { data: nrows } = await supabase.from('notifications').select('id,kind,title,body,page,created_at,read_at').order('created_at', { ascending: false }).limit(60);
    setDbNotifs(nrows || []);
    setChallengeCount((cc || []).length);
    await supabase.rpc('claim_mission_frames');
    const { data: fr } = await supabase.from('user_frames').select('frame_id').eq('user_id', authUser.id);
    const ids = (fr || []).map(r => r.frame_id);
    setOwnedFrames(ids);
    try {
      const key = `nis-seen-frames-${authUser.id}`; const raw = localStorage.getItem(key);
      if (raw === null) localStorage.setItem(key, JSON.stringify(ids));
      else { const seen = JSON.parse(raw); const fresh = ids.filter(i => i !== 'basic' && !seen.includes(i)); if (fresh.length) { setNewFrames(cur => [...new Set([...cur, ...fresh])]); localStorage.setItem(key, JSON.stringify([...seen, ...fresh])); } }
    } catch { /* ignore */ }
  };
  reloadRef.current = reloadAll;
  useEffect(() => { reloadAll(); }, [authUser?.id, active]);
  useEffect(() => {
    try { const v = JSON.parse(localStorage.getItem(readKey) || '[]'); setReadIds(Array.isArray(v) ? v : []); } catch { setReadIds([]); }
  }, [readKey]);
  const saveRead = ids => { setReadIds(ids); try { localStorage.setItem(readKey, JSON.stringify(ids)); } catch { /* ignore */ } };
  const reviewItems = requests.filter(r => r.status === 'pending');
  const reviewedItems = requests.filter(r => r.status !== 'pending');
  const submitRequestFromStudent = async item => {
    const res = await submitRequest(authUser, item);
    if (res.error) window.alert(res.error);
    await reloadAll();
  };
  const reviewItem = async (id, status, decisionNote = '') => {
    const res = await reviewRequest(id, status, decisionNote, authUser.id);
    if (res.error) window.alert(res.error);
    await reloadAll();
  };
  const approved = approvedOf(reviewedItems);
  const isTop = !!authUser && rankingRaw[0]?.id === authUser.id;
  const myFrame = effectiveFrame(authUser, isTop);
  const myLevel = authUser ? levelFor(approved.filter(i => (i.studentEmail && same(i.studentEmail, authUser.email)) || same(i.student, authUser.name)).length, bonusXp).level : 1;
  const myTier = authUser?.role === 'admin' || isTop ? 3 : tierOfLevel(myLevel);
  const equipFrame = async id => { const { error } = await supabase.rpc('equip_frame', { f: id }); if (error) { window.alert('تعذر تفعيل البرواز.'); return; } setAuthUser(u => ({ ...u, equippedFrame: id })); };
  const ranking = rankingRaw.map(r => ({ ...r, you: same(r.name, authUser?.name || '') }));
  const filtered = ranking.filter(s => s.name.toLowerCase().includes(query.toLowerCase()));
  const latest = achievementsFrom(approved).slice(0, 3);
  const select = label => { setActive(label); setMenuOpen(false); setNotice(false); };
  const kindType = { success: 'success', award: 'award', certificate: 'certificate' };
  const notifications = dbNotifs.map(n => ({ id: n.id, type: kindType[n.kind] || 'info', title: n.title, message: n.body || '', time: new Date(n.created_at).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }), read: !!n.read_at, page: n.page }));
  const unreadCount = notifications.filter(item => !item.read).length;
  const markNotificationRead = async id => { await supabase.rpc('mark_notifications_read', { p_ids: [id] }); reloadAll(); };
  const markAllNotificationsRead = async () => { await supabase.rpc('mark_notifications_read'); reloadAll(); };
  const signOut = () => { signOutAccount(); setAuthUser(null); setActive('الرئيسية'); setMenuOpen(false); };
  if (!authReady) return <div style={{minHeight:'100vh',display:'grid',placeItems:'center',color:'#cbd5e1'}}>جارٍ التحميل…</div>;
  if (recovery && authUser) return <ResetPasswordScreen onDone={() => setRecovery(false)}/>;
  if (!authUser) return <AuthScreen onLogin={setAuthUser}/>;
  const canReview = ['admin', 'moderator', 'teacher'].includes(authUser.role);
  const isParent = authUser.role === 'parent';
  const parentPages = ['الرئيسية', 'الإعلانات', 'التقويم', 'جدول الحصص', 'الاستطلاعات', 'المساعدة', 'الإشعارات', 'الإعدادات'];
  const teacherHidden = ['تقديم إنجاز', 'طلباتي', 'المسابقات', 'التحليلات', 'المتجر'];
  const visibleNav = isParent ? nav.filter(item => parentPages.includes(item.label))
    : authUser.role === 'teacher' ? nav.filter(item => !teacherHidden.includes(item.label))
    : canReview ? nav.filter(item => item.label !== 'تقديم إنجاز' && item.label !== 'طلباتي')
    : nav.filter(item => item.label !== 'الإدارة' && item.label !== 'التحليلات');
  return <div className="app-shell">
    <header className="topbar">
      <button className="mobile-menu icon-btn" onClick={() => setMenuOpen(!menuOpen)} aria-label="القائمة">{menuOpen ? <X/> : <Menu/>}</button>
      <div className="brand"><div className="brand-mark"><GraduationCap/><span>✦</span></div><div><div className="brand-name">NIS <b>HONORS</b></div><div className="brand-sub">STUDENT ACHIEVEMENT PLATFORM</div></div></div>
      <nav className="top-nav">{visibleNav.map(({label,icon:Icon}) => <button key={label} className={`nav-pill ${active===label?'active':''}`} onClick={()=>select(label)}><Icon size={17}/><span>{label}</span></button>)}</nav>
      <div className="top-actions"><button className="coin-chip" onClick={() => select('المتجر')} aria-label="المتجر والعملات"><Coins size={15}/> {authUser.role === 'admin' ? '∞' : (wallet?.balance ?? 0)}{wallet && !wallet.checked_today && <i className="dot"/>}</button><button className="icon-btn" onClick={() => setPaletteOpen(true)} aria-label="بحث سريع"><Search size={19}/></button><button className="icon-btn notification" onClick={()=>select('الإشعارات')} aria-label="الإشعارات"><Bell size={19}/>{unreadCount > 0 && <i>{unreadCount}</i>}</button><button className="user-mini" onClick={()=>select('ملفي الشخصي')}><span className="avatar avatar-violet">{(authUser.name || 'M').slice(0,1).toUpperCase()}</span><ChevronDown size={14}/></button></div>
    </header>
    <div className="layout">
      {menuOpen && <div className="sidebar-backdrop" onClick={() => setMenuOpen(false)} aria-hidden="true"/>}
      <aside className={`sidebar ${menuOpen?'show':''}`} aria-label="القائمة الرئيسية">
        <button type="button" className="sidebar-close" onClick={() => setMenuOpen(false)} aria-label="إغلاق القائمة"><X size={18}/></button>
        <div className="profile-card"><div className="profile-frame-wrap"><FramedAvatar frame={myFrame} size={84} tier={myTier} label={(authUser.name||"N").trim()[0].toUpperCase()}/></div><h3>{authUser.name} {authUser.role === 'admin' && <Crown size={15} className="gold-icon"/>}</h3><p>{({ admin: 'مدير المنصة', moderator: 'مشرف مراجعة', teacher: 'معلم', parent: 'ولي أمر' })[authUser.role] || 'NIS Student'}</p>{authUser.title && <span className="user-title">{authUser.title}</span>}</div>
        <div className="side-links">{visibleNav.map(({label,icon:Icon})=><button key={label} className={active===label?'selected':''} onClick={()=>select(label)}><Icon size={19}/><span>{label==='الإدارة'?'لوحة التحكم':label}</span>{label==='الرسائل'&&unreadMsgs>0&&<i className="nav-badge">{unreadMsgs}</i>}{active===label&&<ChevronLeft size={15}/>}</button>)}<button onClick={()=>select('ملفي الشخصي')}><UserRound size={19}/><span>ملفي الشخصي</span></button><button onClick={()=>select('الإعدادات')}><Settings size={19}/><span>الإعدادات</span></button></div>
        <button className="logout" onClick={signOut}><LogOut size={17}/> تسجيل الخروج</button><div className="side-footer"><GraduationCap size={25}/><span>ACHIEVE · COMPETE · EXCEL</span></div>
      </aside>
      <main className="main-content" id="main">
        {offline && <div className="offline-banner" role="status">لا يوجد اتصال بالإنترنت. بعض الصفحات لن تعمل حتى يعود الاتصال.</div>}
        <Suspense fallback={<div className="empty" style={{ padding: 40 }}>جارٍ التحميل…</div>}>
        {active === 'تقديم إنجاز' && !canReview ? <AchievementSubmission user={authUser} onSubmit={submitRequestFromStudent}/> : active === 'طلباتي' && !canReview ? <StudentRequests user={authUser} pending={reviewItems} reviewed={reviewedItems}/> : active === 'الإشعارات' ? <NotificationsPage items={notifications} onRead={markNotificationRead} onReadAll={markAllNotificationsRead} onOpen={select}/> : active === 'الإدارة' && canReview ? <AdminReview items={reviewItems} reviewed={reviewedItems} onReview={reviewItem} userRole={authUser.role}/> : active === 'لوحة الشرف' ? <HallOfFamePage ranking={ranking}/> : active === 'الإنجازات' ? <AchievementsPage approved={approved} user={authUser}/> : active === 'ملفي الشخصي' ? <StudentProfile user={authUser} approved={approved} grades={grades} bonusXp={bonusXp} challengeCount={challengeCount} ownedFrames={ownedFrames} frame={myFrame} isTop={isTop} onEquip={equipFrame}/> : active === 'الشهادات' ? <CertificatesPage user={authUser} approved={approved}/> : active === 'جدول الحصص' ? <TimetablePage user={authUser}/> : active === 'الاستطلاعات' ? <PollsPage user={authUser}/> : active === 'الواجبات' ? <HomeworkPage user={authUser}/> : active === 'المساعد الذكي' ? <AIPage user={authUser}/> : active === 'الحضور' ? <AttendancePage user={authUser}/> : active === 'المساعدة' ? <HelpPage user={authUser}/> : active === 'المتجر' ? <ShopPage user={authUser} wallet={wallet} ownedFrames={ownedFrames} onChanged={reloadAll} label={(authUser.name || 'N').trim()[0].toUpperCase()}/> : active === 'الرسائل' ? <MessagesPage user={authUser} onRead={reloadAll}/> : active === 'المسابقات' ? <ContestsPage user={authUser}/> : active === 'التحليلات' && canReview ? <AnalyticsPage user={authUser} grades={grades} requests={requests} ranking={ranking}/> : active === 'التقويم' ? <CalendarPage user={authUser}/> : active === 'الإعلانات' ? <AnnouncementsPage user={authUser}/> : active === 'المكتبة' ? <LibraryPage user={authUser}/> : active === 'التحديات' ? <ChallengesPage user={authUser} onXpChange={reloadAll}/> : active === 'الإعدادات' ? <SettingsPage user={authUser} onNameChange={n => setAuthUser(u => ({ ...u, name: n }))} onSignOut={signOut}/> : active === 'الاختبارات' ? <ExamsPage user={authUser}/> : active === 'الدرجات' ? <GradesPage user={authUser}/> : active === 'التقارير الأكاديمية' ? <AcademicReportPage user={authUser} grades={grades}/> : isParent ? <ParentPage user={authUser}/> : authUser.role === 'student' ? <StudentDashboard user={authUser} pending={reviewItems} reviewed={reviewedItems} onNavigate={select} grades={grades}/> : <>
        <section className="hero"><div className="hero-stars">✦　·　✧　　　✦　　·　✧</div><div className="hero-copy"><span className="eyebrow"><Sparkles size={13}/> YOUR JOURNEY TO EXCELLENCE</span><h1>NIS <em>HONORS</em></h1><div className="hero-motto">ACHIEVE <i>•</i> COMPETE <i>•</i> BE THE BEST</div><p>معًا نحو التميز والنجاح</p></div><div className="hero-trophy"><div className="trophy-glow"/><Trophy size={112} strokeWidth={1.2}/><div className="trophy-laurel">❧</div></div><div className="hero-bottom">A NEW CHAPTER OF ACHIEVEMENT <span>✦</span></div></section>
        <section className="stats-grid">
          <Stat icon={Users} number={adminStats.students ?? '—'} label="طالب مسجّل" tone="gold"/><Stat icon={Trophy} number={reviewItems.length} label="طلب إنجاز بانتظار المراجعة" tone="purple"/><Stat icon={ClipboardCheck} number={adminStats.exams ?? '—'} label="اختبار متاح" tone="blue"/><div className="highlight-stat"><div className="big-star"><Star fill="currentColor" size={34}/></div><div><b>مرحبًا {authUser.name}</b><span>{authUser.role === 'admin' ? 'لوحة تحكم المدير' : authUser.role === 'teacher' ? 'لوحة المعلم' : 'لوحة المشرف'}</span></div><ArrowUpRight className="trend"/></div>
        </section>
        <section className="content-grid">
          <div className="panel leaderboard"><PanelTitle icon={Crown} title="لوحة الشرف" action="عرض الكل" onClick={()=>select('لوحة الشرف')}/><div className="table-tools"><span>ترتيب الطلاب حسب الأداء</span><label className="searchbox"><Search size={14}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ابحث عن طالب"/></label></div><div className="table-head"><span>#</span><span>الطالب</span><span>الدرجة</span><span>الإنجازات</span></div><div className="student-list">{filtered.map(s=><div className={`student-row ${s.you?'you':''}`} key={s.rank}><span className={`rank rank-${s.rank}`}>{s.rank<=3?<Medal size={21}/>:s.rank}</span><div className="student-name"><span className={`avatar avatar-${s.color}`}>{s.avatar}</span><b>{s.name}</b>{s.you&&<small>أنت هنا</small>}</div><strong className="score">{s.score}</strong><span className="points">{s.points} <Star size={13} fill="currentColor"/></span></div>)}{filtered.length===0&&<div className="empty">لا توجد نتائج مطابقة.</div>}</div></div>
          <div className="panel achievements"><PanelTitle icon={Medal} title="أحدث الإنجازات" action="عرض الكل" onClick={()=>select('الإنجازات')}/>{latest.map(item => <Achievement key={item.id} icon={item.icon} tone={item.tone} title={item.title} detail={`${item.student} · ${item.category}`} time={item.date}/>)}{!latest.length && <div className="empty">لا توجد إنجازات معتمدة بعد.</div>}<button className="all-achievements" onClick={()=>select('الإنجازات')}>استكشف كل الإنجازات <ChevronLeft size={15}/></button></div>
          <div className="panel certificates"><PanelTitle icon={FileBadge} title="شهادات التقدير" action="عرض الكل" onClick={()=>select('الشهادات')}/><div className="certificate-preview"><div className="cert-frame"><div className="cert-logo">NIS HONORS</div><div className="cert-title">شهادة تقدير</div><p>تُمنح للطالب / <b>{authUser.name}</b></p><p>تقديرًا لتحقيقه أداءً متميزًا في اختبار</p><strong>Data Structures</strong><div className="cert-seal">✦</div><div className="cert-signatures"><span>Academic Team</span><span>HONORS ADMIN</span></div></div></div><button className="download-cert" onClick={()=>select('الشهادات')}>استعرض شهاداتي <ChevronLeft size={15}/></button></div>
        </section>
        <section className="challenge-banner"><div className="challenge-art"><GraduationCap size={58}/><Sparkles size={20}/></div><div><span className="eyebrow">YOUR NEXT MILESTONE</span><h2>اختبر نفسك .. وحقق المزيد من الإنجازات!</h2><p>كل اختبار هو فرصة جديدة للتميز والتفوق</p></div><button onClick={()=>select('الاختبارات')}>ابدأ الاختبارات الآن <ChevronLeft size={17}/></button></section>
        <footer className="footer"><span>© 2026 NIS HONORS</span><span>MADE FOR ACHIEVERS <Star size={12} fill="currentColor"/></span></footer>
        </>}
      </Suspense>
      </main>
    </div>
    <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} pages={visibleNav} onGo={select}/>
    {newFrames.length > 0 && authUser.role === 'student' && <FrameUnlockModal frames={newFrames} label={(authUser.name || 'N').trim()[0].toUpperCase()} onEquip={async id => { await equipFrame(id); }} onClose={() => setNewFrames(cur => cur.slice(1))}/>}
    <nav className="bottom-nav" aria-label="تنقل سريع">{visibleNav.slice(0, 4).map(({label,icon:Icon})=><button key={label} className={active===label?'selected':''} onClick={()=>select(label)}><Icon size={20}/><span>{label==='الإدارة'?'التحكم':label}</span></button>)}<button className={menuOpen?'selected':''} onClick={()=>setMenuOpen(o=>!o)}><Menu size={20}/><span>المزيد</span></button></nav>
    <footer className="dev-credit"><span>© 2026 NIS HONORS</span><span className="dev-credit-name">تطوير <b>Mohamed</b> <i>✦</i></span></footer>
  </div>;
}
