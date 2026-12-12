import React from 'react';
import { FramedAvatar } from './FramedAvatar';
import { frameName, FRAMES } from '../frames';

const colors = ['#f4c65d', '#c8a2ff', '#6ee7b7', '#fda4af', '#7dd3fc', '#fb923c'];
const pieces = Array.from({ length: 36 }, (_, i) => ({ x: (i * 37) % 100, d: 3.2 + (i % 5) * 0.6, dl: -((i * 0.43) % 4), c: colors[i % colors.length] }));

export function FrameUnlockModal({ frames, label, onEquip, onClose }) {
  const id = frames[0];
  if (!id) return null;
  const rarity = FRAMES.find(f => f.id === id)?.rarity;
  return <div className="frame-overlay" role="dialog" aria-modal="true" aria-label="برواز جديد">
    <div className="confetti" aria-hidden="true">{pieces.map((p, i) => <i key={i} style={{ '--x': p.x, '--d': `${p.d}s`, '--dl': `${p.dl}s`, '--c': p.c }}/>)}</div>
    <div className="frame-modal">
      <span className="eyebrow">برواز جديد!</span>
      <FramedAvatar frame={id} size={140} label={label}/>
      <h2>{frameName(id)}</h2><span className={`rarity r-${rarity}`}>{rarity}</span>
      <p>مبروك! فتحت برواز جديد لصورتك{frames.length > 1 ? ` (و${frames.length - 1} آخر بعده)` : ''}.</p>
      <div className="row"><button onClick={() => onEquip(id)}>تفعيل الآن</button><button className="ghost" onClick={onClose}>{frames.length > 1 ? 'التالي' : 'لاحقًا'}</button></div>
    </div></div>;
}
