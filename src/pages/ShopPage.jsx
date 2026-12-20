import React, { useEffect, useState } from 'react';
import { ShoppingBag, Coins, Gift, Flame, Check } from 'lucide-react';
import { QuestsPanel } from '../components/QuestsPanel';
import { FramedAvatar } from '../components/FramedAvatar';
import { fetchShop, buyItem, equipTitle, dailyCheckin, shopDeal, myPurchases } from '../api';

const errText = { poor: 'رصيدك لا يكفي.', owned: 'تملكه بالفعل.', forbidden: 'حسابك غير مفعّل.', not_found: 'العنصر غير متاح.', net: 'تعذر الاتصال. حاول مرة أخرى.' };

export function ShopPage({ user, wallet, ownedFrames, onChanged, label }) {
  const [items, setItems] = useState([]);
  const [tab, setTab] = useState('frame');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const [deal, setDeal] = useState(null);
  const [history, setHistory] = useState([]);
  const isAdmin = user.role === 'admin';
  useEffect(() => { fetchShop().then(setItems); shopDeal().then(setDeal); myPurchases().then(setHistory); }, []);
  const bought = wallet?.purchased || [];
  const owned = it => isAdmin || bought.includes(it.id) || (it.kind === 'frame' && ownedFrames.includes(it.frame_id));
  const buy = async it => {
    const price = deal?.item_id === it.id ? deal.price : it.cost;
    if (!window.confirm(`شراء «${it.name}» مقابل ${price} عملة؟`)) return;
    setBusy(it.id); const r = await buyItem(it.id); setBusy('');
    setMsg(r.ok ? `تم شراء «${it.name}» بـ ${r.paid} عملة! رصيدك الآن ${r.balance}.` : (errText[r.error] || 'تعذر الشراء.'));
    onChanged(); myPurchases().then(setHistory);
  };
  const checkin = async () => {
    const r = await dailyCheckin();
    setMsg(r?.ok ? `+${r.gained} عملة! سلسلتك ${r.streak} يوم${r.streak % 7 === 0 ? ' (مكافأة الأسبوع!)' : ''}.` : 'سجّلت حضورك اليوم بالفعل. عُد غدًا.');
    onChanged();
  };
  const toggleTitle = async it => { const ok = await equipTitle(user.title === it.name ? '' : it.name); setMsg(ok ? 'تم تحديث لقبك.' : 'تعذر تفعيل اللقب.'); onChanged(); };
  const shown = items.filter(i => i.kind === tab);
  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><ShoppingBag size={13}/> NIS STORE</span><h1>المتجر</h1><p>اكسب عملات من إنجازاتك وتحدياتك وحضورك اليومي، واشترِ براويز وألقابًا.</p></div><div className="achievements-heading-icon"><ShoppingBag size={36}/></div></div>
    <section className="wallet-card">
      <div className="wallet-coins"><Coins size={26}/><div><small>رصيدك</small><b>{isAdmin ? '∞' : (wallet?.balance ?? '…')}</b></div></div>
      <div className="wallet-streak"><Flame size={18}/><span>{wallet?.streak || 0} يوم متتالي</span></div>
      <button className="wallet-checkin" onClick={checkin} disabled={wallet?.checked_today}><Gift size={16}/> {wallet?.checked_today ? 'تم حضور اليوم ✓' : 'حضور اليوم (+5)'}</button>
    </section>
    {!isAdmin && <QuestsPanel onChanged={onChanged}/>}
    <div className="achievement-demo-note"><Coins size={15}/> تكسب: 50 عملة لكل إنجاز معتمد · نصف نقاط التحدي · 5 عملات للحضور اليومي (+30 مكافأة كل 7 أيام) · جوائز المسابقات المباشرة.</div>
    {msg && <div className="achievement-demo-note" role="status">{msg}</div>}
    {deal && !isAdmin && <div className="deal-banner"><b>🔥 عرض اليوم</b><span>{deal.name} بخصم {deal.pct}%: <s>{deal.cost}</s> <strong>{deal.price}</strong> عملة — يتغير غدًا</span></div>}
    <div className="shop-tabs"><button className={tab === 'frame' ? 'on' : ''} onClick={() => setTab('frame')}>البراويز</button><button className={tab === 'title' ? 'on' : ''} onClick={() => setTab('title')}>الألقاب</button></div>
    <div className="shop-grid">{shown.map(it => { const has = owned(it); const ok = isAdmin || (wallet?.balance ?? 0) >= (deal?.item_id === it.id ? deal.price : it.cost); return <article className={`shop-card ${has ? 'owned' : ''}`} key={it.id}>
      <div className="shop-visual">{it.kind === 'frame' ? <FramedAvatar frame={it.frame_id} size={58} label={label}/> : <span className="shop-title-preview">{it.name}</span>}</div>
      <b>{it.name}</b><small>{it.description}</small>
      {it.kind === 'title' && has ? <button className={user.title === it.name ? 'on' : ''} onClick={() => toggleTitle(it)}>{user.title === it.name ? 'إلغاء اللقب' : 'تفعيل اللقب'}</button>
        : has ? <span className="shop-owned"><Check size={14}/> مملوك</span>
        : <button disabled={busy === it.id || !ok} onClick={() => buy(it)}><Coins size={14}/> {deal?.item_id === it.id ? <><s>{it.cost}</s> {deal.price}</> : it.cost}{!ok ? ' · غير كافٍ' : ''}</button>}
    </article>; })}{!shown.length && <div className="empty">لا توجد عناصر. شغّل supabase/v12.sql.</div>}</div>
    {history.length > 0 && <section className="panel"><div className="panel-title"><div><h2>مشترياتي</h2></div></div><div className="section-list">{history.map(h => <div className="audit-row" key={h.item_id}><span>{items.find(i => i.id === h.item_id)?.name || h.item_id}</span><small>{h.cost} عملة · {new Date(h.created_at).toLocaleDateString('ar-EG')}</small></div>)}</div></section>}
  </div>;
}
