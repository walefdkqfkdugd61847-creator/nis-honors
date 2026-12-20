import React, { useState } from 'react';
import { Bell, FileBadge, ShieldCheck, Trophy, CheckCircle2 } from 'lucide-react';

export function NotificationsPage({ items, onRead, onReadAll, onOpen }) {
  const [filter, setFilter] = useState('الكل');
  const visible = items.filter(item => filter === 'الكل' || (filter === 'غير مقروء' ? !item.read : item.read));
  const iconFor = type => type === 'success' ? CheckCircle2 : type === 'award' ? Trophy : type === 'certificate' ? FileBadge : Bell;
  return <div className="notifications-page">
    <div className="achievements-heading"><div><span className="eyebrow"><Bell size={13}/> NOTIFICATION CENTER</span><h1>مركز الإشعارات</h1><p>تابع آخر التحديثات والتنبيهات الخاصة بحسابك.</p></div><div className="achievements-heading-icon"><Bell size={36}/></div></div>
    <section className="panel notifications-panel">
      <div className="notifications-toolbar"><div><b>{items.filter(item => !item.read).length}</b><span> إشعار غير مقروء</span></div><button onClick={onReadAll} disabled={!items.some(item => !item.read)}>تحديد الكل كمقروء <CheckCircle2 size={15}/></button></div>
      <div className="notification-filters">{['الكل','غير مقروء','مقروء'].map(value => <button key={value} className={filter === value ? 'chosen' : ''} onClick={() => setFilter(value)}>{value}</button>)}</div>
      <div className="notification-list">{visible.length ? visible.map(item => { const Icon = iconFor(item.type); return <article className={`notification-item ${item.read ? 'is-read' : 'is-unread'}`} key={item.id}><div className={`notification-item-icon ${item.type}`}><Icon size={21}/></div><div className="notification-item-copy"><div className="notification-item-heading"><b>{item.title}</b><time>{item.time}</time></div><p>{item.message}</p>{!item.read && <span className="notification-unread-label">جديد</span>}</div>{!item.read && <button className="notification-read-button" onClick={() => onRead(item.id)}>تحديد كمقروء</button>}{item.page && onOpen && <button className="notification-open" onClick={() => { if (!item.read) onRead(item.id); onOpen(item.page); }}>فتح ←</button>}</article>; }) : <div className="achievement-no-results">لا توجد إشعارات في هذا القسم.</div>}</div>
      <div className="achievement-demo-note"><ShieldCheck size={15}/> تظهر هنا قرارات مراجعة طلباتك وتنبيهات الإدارة، وحالة القراءة تُحفظ على هذا الجهاز.</div>
    </section>
  </div>;
}
