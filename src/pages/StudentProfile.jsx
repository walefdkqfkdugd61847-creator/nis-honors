import React from 'react';
import { Award, BookOpen, FileBadge, GraduationCap, Medal, ShieldCheck, Star, Trophy, Gem, CheckCircle2, CalendarDays, Flame, FileText } from 'lucide-react';

export function StudentProfile({ user }) {
  const isAdmin = user.role === 'admin';
  const displayName = user.name || 'طالب NIS';
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  const records = [
    { icon: Trophy, tone: 'gold', title: 'تحقيق الدرجة النهائية', detail: 'Data Structures', date: '10 ديسمبر 2026' },
    { icon: Star, tone: 'purple', title: 'أداء متميز في الاختبار', detail: 'Object-Oriented Programming', date: '9 ديسمبر 2026' },
    { icon: BookOpen, tone: 'blue', title: 'إتمام مشروع قواعد البيانات', detail: 'Database Systems', date: '8 ديسمبر 2026' },
  ];
  return <div className="student-profile-page">
    <section className="student-profile-hero">
      <div className="student-profile-orbit">✦</div>
      <div className="student-profile-avatar">{initials || 'N'}<span><CheckCircle2 size={15}/></span></div>
      <div className="student-profile-identity"><span className="eyebrow"><GraduationCap size={13}/> STUDENT IDENTITY</span><h1>{displayName}</h1><p>{isAdmin ? 'مدير المنصة · حساب تجريبي' : 'طالب · NIS Honors Community'}</p><div className="profile-chips"><span><ShieldCheck size={13}/> حساب تجريبي</span><span><CalendarDays size={13}/> عضو منذ ديسمبر 2026</span></div></div>
      <div className="profile-level-badge"><Gem size={26}/><b>12</b><span>LEVEL</span></div>
    </section>
    <section className="profile-xp-panel"><div className="profile-xp-heading"><div><span>المستوى الحالي</span><b>المستوى 12</b></div><div className="profile-xp-value"><strong>680</strong><small> / 1000 XP</small></div></div><div className="profile-xp-track"><i/></div><div className="profile-xp-foot"><span>320 XP للوصول للمستوى التالي</span><span>68%</span></div></section>
    <section className="profile-metrics"><div><span className="metric-icon gold"><Trophy size={20}/></span><b>12</b><small>نقطة إنجاز</small></div><div><span className="metric-icon purple"><Award size={20}/></span><b>3</b><small>إنجازات معتمدة</small></div><div><span className="metric-icon blue"><FileBadge size={20}/></span><b>2</b><small>شهادة تقدير</small></div><div><span className="metric-icon green"><Flame size={20}/></span><b>5</b><small>أيام نشاط</small></div></section>
    <section className="panel profile-records"><div className="panel-title"><div><Medal size={22}/><h2>سجل الإنجازات</h2></div><span className="profile-section-note">آخر الإنجازات</span></div><div className="profile-record-list">{records.map((record, index) => { const Icon = record.icon; return <article className="profile-record" key={record.title}><div className={`achievement-record-icon ${record.tone}`}><Icon size={22}/></div><div><b>{record.title}</b><span>{record.detail}</span><small><CalendarDays size={12}/>{record.date}</small></div><span className="profile-record-status"><CheckCircle2 size={14}/> معتمد</span></article>; })}</div></section>
    <section className="panel profile-certificates"><div className="panel-title"><div><FileBadge size={22}/><h2>الشهادات</h2></div><span className="profile-section-note">2 شهادة تجريبية</span></div><div className="profile-certificate-grid"><div><div className="mini-cert-icon"><FileText size={24}/></div><b>شهادة تفوق أكاديمي</b><span>Data Structures</span><small>ديسمبر 2026</small></div><div><div className="mini-cert-icon purple"><Award size={24}/></div><b>شهادة أداء متميز</b><span>Object-Oriented Programming</span><small>ديسمبر 2026</small></div></div></section>
    <div className="profile-demo-note"><ShieldCheck size={15}/> الملف يعرض بيانات تجريبية للتصميم والاختبار. تعديل البيانات وحفظها بشكل دائم سيتاح بعد ربط قاعدة البيانات.</div>
  </div>;
}
