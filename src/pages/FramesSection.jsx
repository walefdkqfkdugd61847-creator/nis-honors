import React, { useState } from 'react';
import { Lock, CheckCircle2, Sparkles } from 'lucide-react';
import { FramedAvatar, Tilt, Burst } from '../components/FramedAvatar';
import { FRAMES, MISSIONS } from '../frames';

export function FramesSection({ owned, equipped, stats, label, isAdmin, isTop, onEquip }) {
  const has = id => isAdmin || id === 'basic' || owned.includes(id);
  const [busy, setBusy] = useState('');
  const [preview, setPreview] = useState(null);
  const [burst, setBurst] = useState(false);
  const previewTier = isAdmin ? 3 : Math.floor((stats?.xp || 0) / 500) + 1 >= 10 ? 4 : Math.floor((stats?.xp || 0) / 500) + 1 >= 6 ? 3 : Math.floor((stats?.xp || 0) / 500) + 1 >= 3 ? 2 : 1;
  const goalOf = m => Math.round(Math.min(m.goal, m.cur(stats)) / m.goal * 100);
  const nextMission = MISSIONS.filter(m => !has(m.frame) && goalOf(m) < 100).sort((a, b) => goalOf(b) - goalOf(a))[0];
  const equip = async id => { setBusy(id); await onEquip(id); setBusy(''); };
  return <>
    <section className="panel frames-panel">
      <div className="panel-title"><div><Sparkles size={21}/><h2>براويز الصورة</h2></div><span className="profile-section-note">{isAdmin ? FRAMES.length : owned.length + 1} / {FRAMES.length} مفتوحة</span></div>
      {isAdmin && <div className="achievement-demo-note">كل البراويز مفتوحة لحسابك كمدير للمنصة. اختر أي برواز وفعّله (الافتراضي: «مدير المنصة»).</div>}
      {isTop && !isAdmin && <div className="achievement-demo-note">أنت صاحب المركز الأول! برواز «بطل المنصة» مفعّل مؤقتًا.</div>}
      {nextMission && <div className="next-frame"><FramedAvatar frame={nextMission.frame} size={44} label={label}/><div><b>برواز قادم: {FRAMES.find(f => f.id === nextMission.frame)?.name}</b><small>{nextMission.desc} · {Math.min(nextMission.goal, nextMission.cur(stats))}/{nextMission.goal}</small></div></div>}
      <div className="achievement-demo-note">✨ تأثير برواز صورتك يزداد مع مستواك: ★★ عند المستوى 3، ★★★ (هالة ورموز تدور) عند 6، و★★★★ (هالة متغيرة الألوان) عند 10. اضغط على صورتك لتشغيل حركة خاصة!</div>
      <div className="frame-grid">{FRAMES.map(f => { const open = has(f.id) || (f.id === 'champion' && isTop);
        return <div className={`frame-card ${open ? '' : 'locked'} ${equipped === f.id ? 'on' : ''}`} key={f.id} onClick={() => setPreview({ ...f, open })}>
          <FramedAvatar frame={f.id} size={58} label={label}/>
          <b>{f.name}</b><small className={`rarity r-${f.rarity}`}>{f.rarity}</small>
          {open ? (f.special && !isAdmin ? <span className="frame-state">تلقائي</span> : equipped === f.id ? <span className="frame-state on"><CheckCircle2 size={13}/> مفعّل</span> : <button disabled={busy === f.id || (isTop && !isAdmin)} onClick={e => { e.stopPropagation(); equip(f.id); }}>تفعيل</button>)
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
    {preview && <div className="frame-overlay" onClick={() => setPreview(null)} role="dialog" aria-modal="true"><div className="frame-modal" onClick={e => e.stopPropagation()}>
      <div className="burst-wrap"><Tilt><FramedAvatar frame={preview.id} size={130} tier={previewTier} label={label}/></Tilt><Burst show={burst}/></div><h2>{preview.name}</h2><span className={`rarity r-${preview.rarity}`}>{preview.rarity}</span>
      <p>{preview.open ? 'مفتوح لك.' : preview.how}</p>
      <div className="row">{preview.open && (isAdmin || !preview.special) && equipped !== preview.id && (isAdmin || !isTop) && <button onClick={async () => { setBurst(true); await equip(preview.id); setTimeout(() => { setBurst(false); setPreview(null); }, 900); }}>تفعيل البرواز</button>}<button className="ghost" onClick={() => setPreview(null)}>إغلاق</button></div>
    </div></div>}
  </>;
}
