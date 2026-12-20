import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../supabase';
import { FramedAvatar, Tilt } from './FramedAvatar';
import { BadgeGrid } from './Badges';
import { levelFor, tierOfXp } from '../derive';

export function PublicProfileModal({ userId, onClose }) {
  const [p, setP] = useState(undefined);
  useEffect(() => { supabase.rpc('public_profile', { p_user: userId }).then(({ data }) => setP(data || null)); }, [userId]);
  const lv = p ? levelFor(p.approved, p.xp - p.approved * 100) : null;
  return <div className="frame-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="الملف العام">
    <div className="frame-modal profile-modal" onClick={e => e.stopPropagation()}>
      <button className="certificate-modal-close" onClick={onClose} aria-label="إغلاق"><X size={18}/></button>
      {p === undefined && <p>جارٍ التحميل…</p>}
      {p === null && <p>تعذر عرض هذا الملف.</p>}
      {p && <>
        <Tilt><FramedAvatar frame={p.frame} size={110} tier={p.role === 'admin' ? 3 : tierOfXp(p.xp)} label={(p.name || '?').trim()[0].toUpperCase()}/></Tilt>
        <h2>{p.name}</h2>
        {p.title && <span className="user-title">{p.title}</span>}
        <p>{p.role === 'admin' ? 'مدير المنصة' : p.role === 'moderator' ? 'مشرف' : `المستوى ${lv.level}`}{p.class ? ` · ${p.class}` : ''} · {p.xp} XP · {p.approved} إنجاز معتمد</p>
        <BadgeGrid badges={p.badges}/>
        {p.recent?.length > 0 && <div className="profile-recent"><b>آخر الإنجازات</b>{p.recent.map((r, i) => <div key={i}><span>{r.title}</span><small>{r.category}</small></div>)}</div>}
      </>}
    </div></div>;
}
