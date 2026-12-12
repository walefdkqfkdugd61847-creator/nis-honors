import React, { useState } from 'react';
import { Lock, CheckCircle2, Sparkles } from 'lucide-react';
import { FramedAvatar } from '../components/FramedAvatar';
import { FRAMES, MISSIONS } from '../frames';

export function FramesSection({ owned, equipped, stats, label, isAdmin, isTop, onEquip }) {
  const [busy, setBusy] = useState('');
  const has = id => id === 'basic' || owned.includes(id);
  const equip = async id => { setBusy(id); await onEquip(id); setBusy(''); };
  return <>
    <section className="panel frames-panel">
      <div className="panel-title"><div><Sparkles size={21}/><h2>براويز الصورة</h2></div><span className="profile-section-note">{owned.length + 1} / {FRAMES.length - 2} مفتوحة</span></div>
      {isAdmin && <div className="achievement-demo-note">حسابك يستخدم برواز «مدير المنصة» تلقائيًا.</div>}
      {isTop && !isAdmin && <div className="achievement-demo-note">أنت صاحب المركز الأول! برواز «بطل المنصة» مفعّل مؤقتًا.</div>}
      <div className="frame-grid">{FRAMES.map(f => { const open = has(f.id) || (f.id === 'champion' && isTop) || (f.id === 'admin' && isAdmin);
        return <div className={`frame-card ${open ? '' : 'locked'} ${equipped === f.id ? 'on' : ''}`} key={f.id}>
          <FramedAvatar frame={f.id} size={58} label={label}/>
          <b>{f.name}</b><small className={`rarity r-${f.rarity}`}>{f.rarity}</small>
          {open ? (f.special ? <span className="frame-state">تلقائي</span> : equipped === f.id ? <span className="frame-state on"><CheckCircle2 size={13}/> مفعّل</span> : <button disabled={busy === f.id || isAdmin || isTop} onClick={() => equip(f.id)}>تفعيل</button>)
            : <span className="frame-state"><Lock size={12}/> {f.how}</span>}
        </div>; })}</div>
    </section>
    <section className="panel frames-panel">
      <div className="panel-title"><div><CheckCircle2 size={21}/><h2>مهام البراويز</h2></div><span className="profile-section-note">أكملها لفتح براويز جديدة</span></div>
      <div className="mission-list">{MISSIONS.map(m => { const cur = Math.min(m.goal, m.cur(stats)); const done = has(m.frame) || cur >= m.goal; const pct = Math.round(cur / m.goal * 100);
        return <div className={`mission ${done ? 'done' : ''}`} key={m.frame}><FramedAvatar frame={m.frame} size={40} label={label}/>
          <div><b>{m.title}</b><small>{m.desc}</small><div className="mission-bar"><i style={{ width: `${pct}%` }}/></div></div>
          <span className="mission-pct">{done ? <CheckCircle2 size={18}/> : `${cur}/${m.goal}`}</span></div>; })}</div>
      <p className="mission-note">البراويز تُفتح تلقائيًا عند اكتمال المهمة، وقد تظهر بعد تحديث الصفحة. ويمكن للمدير منح براويز إضافية عبر اختبارات الجوائز.</p>
    </section>
  </>;
}
