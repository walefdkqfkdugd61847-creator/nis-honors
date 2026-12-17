import React, { useEffect, useState } from 'react';
import { supabase } from '../supabase';

const icon = { first: '🌱', five: '🏅', challenger: '⚔️', exam90: '🎯', perfect: '💯', streak: '🔥', winner: '👑', social: '💬', shopper: '🛍️' };

export function BadgeGrid({ badges = [] }) {
  return <div className="badge-grid">{badges.map(b => <div key={b.id} className={`badge ${b.earned ? 'on' : ''}`} title={b.desc}><span>{icon[b.id] || '⭐'}</span><b>{b.name}</b><small>{b.desc}</small></div>)}</div>;
}

export function MyBadges() {
  const [list, setList] = useState(null);
  useEffect(() => { supabase.rpc('my_badges').then(({ data }) => setList(data || [])); }, []);
  if (!list || !list.length) return null;
  const n = list.filter(b => b.earned).length;
  return <section className="panel"><div className="panel-title"><div><h2>الأوسمة ({n}/{list.length})</h2></div></div><BadgeGrid badges={list}/></section>;
}
