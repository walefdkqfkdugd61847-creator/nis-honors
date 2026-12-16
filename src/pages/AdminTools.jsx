import React, { useEffect, useState } from 'react';
import { Flag, History, DatabaseBackup, Trash2 } from 'lucide-react';
import { supabase } from '../supabase';

const actionText = { set_role: 'تغيير دور', suspend: 'إيقاف حساب', activate: 'تفعيل حساب', import_grades: 'استيراد درجات', delete_account: 'حذف حساب' };

function Reports() {
  const [rows, setRows] = useState([]);
  const [info, setInfo] = useState({});
  const load = async () => {
    const { data } = await supabase.from('reports').select('*').eq('resolved', false).order('created_at', { ascending: false }).limit(50);
    setRows(data || []);
    const ids = (data || []).filter(r => r.kind === 'comment').map(r => r.target_id);
    if (ids.length) { const { data: cs } = await supabase.from('achievement_comments').select('id, body, author_name').in('id', ids); setInfo(Object.fromEntries((cs || []).map(c => [c.id, c]))); }
  };
  useEffect(() => { load(); const on = () => load(); window.addEventListener('nis-live', on); return () => window.removeEventListener('nis-live', on); }, []);
  const resolve = async r => { await supabase.from('reports').update({ resolved: true }).eq('id', r.id); load(); };
  const removeComment = async r => { if (!window.confirm('حذف التعليق المبلَّغ عنه؟')) return; await supabase.from('achievement_comments').delete().eq('id', r.target_id); resolve(r); };
  return <section className="panel"><div className="panel-title"><div><Flag size={20}/><h2>البلاغات ({rows.length})</h2></div></div>
    <div className="section-list">{rows.map(r => <article className="section-card" key={r.id}><div><b>بلاغ عن {r.kind === 'comment' ? 'تعليق' : 'رسالة'}</b><small>{r.reason}</small>{info[r.target_id] && <p>«{info[r.target_id].body}» — {info[r.target_id].author_name}</p>}</div>
      <div className="section-actions">{r.kind === 'comment' && <button className="section-del" aria-label="حذف التعليق" onClick={() => removeComment(r)}><Trash2 size={15}/></button>}<button className="exam-secondary" onClick={() => resolve(r)}>تم</button></div></article>)}
      {!rows.length && <div className="empty">لا توجد بلاغات مفتوحة.</div>}</div></section>;
}

function Audit() {
  const [rows, setRows] = useState([]);
  useEffect(() => { supabase.from('audit_log').select('*').order('created_at', { ascending: false }).limit(40).then(({ data }) => setRows(data || [])); }, []);
  return <section className="panel"><div className="panel-title"><div><History size={20}/><h2>سجل العمليات</h2></div></div>
    <div className="section-list">{rows.map(r => <div className="audit-row" key={r.id}><span>{r.actor_name || '—'}: {actionText[r.action] || r.action}{r.details?.role ? ` ← ${r.details.role}` : ''}{r.details?.inserted !== undefined ? ` (${r.details.inserted})` : ''}</span><small>{new Date(r.created_at).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}</small></div>)}
      {!rows.length && <div className="empty">لا توجد عمليات مسجلة بعد.</div>}</div></section>;
}

function Backup() {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    const tables = ['profiles', 'grades', 'achievement_requests', 'exams', 'exam_results', 'subjects', 'events', 'announcements', 'library_items', 'challenges', 'challenge_completions', 'shop_items', 'purchases', 'coin_grants', 'contests', 'user_frames'];
    const out = { exported_at: new Date().toISOString(), tables: {} };
    for (const t of tables) { const { data } = await supabase.from(t).select('*').limit(20000); out.tables[t] = data || []; }
    const url = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `nis-honors-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url);
    setBusy(false);
  };
  return <section className="panel"><div className="panel-title"><div><DatabaseBackup size={20}/><h2>نسخة احتياطية</h2></div></div>
    <p className="auth-legal" style={{ textAlign: 'right', margin: 0 }}>تنزيل نسخة JSON من بيانات المنصة (بدون الملفات المرفوعة ولا الرسائل). خطة Supabase المجانية لا تحتفظ بنسخ تلقائية، فيُنصح بأخذ نسخة أسبوعيًا.</p>
    <div className="exam-admin-actions"><button type="button" onClick={run} disabled={busy}>{busy ? 'جارٍ التجهيز…' : 'تنزيل نسخة احتياطية'}</button></div></section>;
}

export function AdminTools({ role }) {
  return <>{<Reports/>}{role === 'admin' && <><Audit/><Backup/></>}</>;
}
