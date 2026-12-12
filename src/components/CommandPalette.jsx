import React, { useEffect, useRef, useState } from 'react';
import { Search, CornerDownLeft } from 'lucide-react';
import { supabase } from '../supabase';

const sources = [['library_items', 'المكتبة', 'مرجع'], ['announcements', 'الإعلانات', 'إعلان'], ['events', 'التقويم', 'موعد'], ['challenges', 'التحديات', 'تحدٍّ']];

export function CommandPalette({ open, onClose, pages, onGo }) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState([]);
  const input = useRef(null);
  useEffect(() => { if (open) { setQ(''); setFound([]); setTimeout(() => input.current?.focus(), 30); } }, [open]);
  useEffect(() => {
    const term = q.trim().replace(/[%_,()]/g, ' ');
    if (!open || term.length < 2) { setFound([]); return; }
    let alive = true;
    const t = setTimeout(async () => {
      const res = await Promise.all(sources.map(async ([table, page, kind]) => {
        const { data } = await supabase.from(table).select('id,title').ilike('title', `%${term}%`).limit(4);
        return (data || []).map(r => ({ key: `${table}-${r.id}`, title: r.title, page, kind }));
      }));
      if (alive) setFound(res.flat());
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q, open]);
  if (!open) return null;
  const local = pages.filter(p => !q.trim() || p.label.includes(q.trim())).slice(0, 8).map(p => ({ key: `p-${p.label}`, title: p.label, page: p.label, kind: 'صفحة' }));
  const all = [...local, ...found];
  const go = item => { onGo(item.page); onClose(); };
  return <div className="cmd-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="بحث سريع">
    <div className="cmd-box" onClick={e => e.stopPropagation()}>
      <label className="cmd-input"><Search size={18}/><input ref={input} value={q} onChange={e => setQ(e.target.value)} placeholder="ابحث عن صفحة أو مرجع أو إعلان…"
        onKeyDown={e => { if (e.key === 'Escape') onClose(); if (e.key === 'Enter' && all[0]) go(all[0]); }}/></label>
      <div className="cmd-list">{all.map(item => <button key={item.key} onClick={() => go(item)}><span>{item.title}</span><small>{item.kind}{item.kind !== 'صفحة' ? ` · ${item.page}` : ''}</small></button>)}
        {!all.length && <div className="empty">لا نتائج.</div>}</div>
      <div className="cmd-hint"><CornerDownLeft size={12}/> Enter للفتح · Esc للإغلاق · Ctrl+K للبحث</div>
    </div></div>;
}
