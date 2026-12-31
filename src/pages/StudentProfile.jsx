import { achievementsFrom, levelFor, same, tierOfLevel } from '../derive';
import { FramedAvatar } from '../components/FramedAvatar';
import { MyBadges } from '../components/Badges';
import { WeekSummary } from '../components/WeekSummary';
import { ArchivePanel } from '../components/ArchivePanel';
import { GradeTrend } from '../components/GradeTrend';
import { FramesSection } from './FramesSection';
import React from 'react';
import { Award, BookOpen, FileBadge, GraduationCap, Medal, ShieldCheck, Star, Trophy, Gem, CheckCircle2, CalendarDays, Flame, FileText } from 'lucide-react';

export function StudentProfile({ user, approved = [], grades = [], bonusXp = 0, challengeCount = 0, ownedFrames = [], frame = 'basic', isTop = false, onEquip = () => {} }) {
  const mineApproved = approved.filter(i => (i.studentEmail && same(i.studentEmail, user.email)) || same(i.student, user.name));
  const lv = levelFor(mineApproved.length, bonusXp);
  const subjectsCount = new Set(grades.map(r => r.subject)).size;
  const isAdmin = user.role === 'admin';
  const displayName = user.name || 'طالب NIS';
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  const records = achievementsFrom(mineApproved).slice(0, 5);
  return <div className="student-profile-page">
    <section className="student-profile-hero">
      <div className="student-profile-orbit">✦</div>
      <div className="frame-wrap-hero"><FramedAvatar frame={frame} size={104} tier={user.role === 'admin' ? 3 : tierOfLevel(lv.level)} label={initials || 'N'}/></div>
      <div className="student-profile-identity"><span className="eyebrow"><GraduationCap size={13}/> STUDENT IDENTITY</span><h1>{displayName}</h1><p>{isAdmin ? 'مدير المنصة' : 'طالب · NIS Honors Community'}</p><div className="profile-chips"><span><ShieldCheck size={13}/> حساب موثّق</span><span><CalendarDays size={13}/> عضو منذ ديسمبر 2026</span></div></div>
      <div className="profile-level-badge"><Gem size={26}/><b>{lv.level}</b><span>LEVEL</span></div>
    </section>
    <section className="profile-xp-panel"><div className="profile-xp-heading"><div><span>المستوى الحالي</span><b>المستوى {lv.level}</b></div><div className="profile-xp-value"><strong>{lv.inLevel}</strong><small> / {lv.per} XP</small></div></div><div className="profile-xp-track"><i style={{width: `${lv.pct}%`}}/></div><div className="profile-xp-foot"><span>{lv.per - lv.inLevel} XP للوصول للمستوى التالي</span><span>{lv.pct}%</span></div></section>
    <section className="profile-metrics"><div><span className="metric-icon gold"><Trophy size={20}/></span><b>{mineApproved.length}</b><small>نقطة إنجاز</small></div><div><span className="metric-icon purple"><Award size={20}/></span><b>{lv.xp}</b><small>إجمالي XP</small></div><div><span className="metric-icon blue"><FileBadge size={20}/></span><b>{mineApproved.length}</b><small>شهادة تقدير</small></div><div><span className="metric-icon green"><Flame size={20}/></span><b>{subjectsCount}</b><small>مواد مسجلة</small></div></section>
    {user.role === 'student' && <WeekSummary studentId={user.id}/>}
    <MyBadges/>
    {user.role === 'student' && <ArchivePanel studentId={user.id}/>}
    <GradeTrend grades={grades}/>
    <FramesSection owned={ownedFrames} equipped={user.equippedFrame || 'basic'} stats={{ achievements: mineApproved.length, challenges: challengeCount, xp: lv.xp, avg: grades.length ? grades.reduce((a, g) => a + g.score / g.maxScore * 100, 0) / grades.length : 0, gradeCount: grades.length }} label={initials || 'N'} isAdmin={isAdmin} isTop={isTop} onEquip={onEquip}/>
    <section className="panel profile-records"><div className="panel-title"><div><Medal size={22}/><h2>سجل الإنجازات</h2></div><span className="profile-section-note">آخر الإنجازات</span></div><div className="profile-record-list">{!records.length && <div className="profile-record-empty">لا توجد إنجازات معتمدة بعد. قدّم إنجازك الأول من صفحة «تقديم إنجاز».</div>}{records.map((record, index) => { const Icon = record.icon; return <article className="profile-record" key={record.title}><div className={`achievement-record-icon ${record.tone}`}><Icon size={22}/></div><div><b>{record.title}</b><span>{record.detail}</span><small><CalendarDays size={12}/>{record.date}</small></div><span className="profile-record-status"><CheckCircle2 size={14}/> معتمد</span></article>; })}</div></section>
    <section className="panel profile-certificates"><div className="panel-title"><div><FileBadge size={22}/><h2>الشهادات</h2></div><span className="profile-section-note">{mineApproved.length} شهادة</span></div><div className="profile-certificate-grid">{mineApproved.slice(0, 4).map((c, i) => <div key={c.id || i}><div className="mini-cert-icon"><FileText size={24}/></div><b>شهادة تقدير</b><span>{c.achievement}</span><small>{c.reviewedAt || ""}</small></div>)}{!mineApproved.length && <div className="profile-record-empty">لا توجد شهادات بعد. تُصدر شهادة لكل إنجاز معتمد.</div>}</div></section>
    <div className="profile-demo-note"><ShieldCheck size={15}/> كل نقاط الملف محسوبة من إنجازاتك المعتمدة: 100 XP لكل إنجاز معتمد + نقاط التحديات المعتمدة، و500 XP لكل مستوى.</div>
  </div>;
}
