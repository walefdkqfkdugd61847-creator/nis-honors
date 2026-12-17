import React, { useEffect, useState } from 'react';
import { Target, Check } from 'lucide-react';
import { supabase } from '../supabase';

export function QuestsPanel({ onChanged }) {
  const [quests, setQuests] = useState([]);
  const [msg, setMsg] = useState('');
  const load = async () => { const { data } = await supabase.rpc('my_quests'); setQuests(data || []); };
  useEffect(() => { load(); const on = () => load(); window.addEventListener('nis-live', on); return () => window.removeEventListener('nis-live', on); }, []);
  const claim = async q => { const { data } = await supabase.rpc('claim_quest', { p_id: q.id }); setMsg(data?.ok ? `+${data.gained} عملة!` : 'تعذر استلام المكافأة.'); load(); onChanged?.(); };
  if (!quests.length) return null;
  return <section className="panel"><div className="panel-title"><div><Target size={20}/><h2>مهام اليوم</h2></div><span className="exam-history-count">تتجدد كل يوم</span></div>
    {msg && <div className="achievement-demo-note" role="status">{msg}</div>}
    <div className="section-list">{quests.map(q => <div className="audit-row" key={q.id}><span>{q.done ? <Check size={14} color="#34d399"/> : '○'} {q.title} <small>(+{q.reward})</small></span>
      {q.claimed ? <small>تم الاستلام ✓</small> : <button className="exam-secondary" disabled={!q.done} onClick={() => claim(q)}>{q.done ? 'استلم' : 'غير مكتملة'}</button>}</div>)}</div></section>;
}
