import React, { useEffect, useState } from 'react';
import { Bot, Flag, History, DatabaseBackup, Trash2, Globe, Layers, Bug } from 'lucide-react';
import { supabase } from '../supabase';

const actionText = { mark_attendance: 'تسجيل حضور', set_role: 'تغيير دور', suspend: 'إيقاف حساب', activate: 'تفعيل حساب', import_grades: 'استيراد درجات', delete_account: 'حذف حساب' };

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

function Domains() {
  const [rows, setRows] = useState([]); const [v, setV] = useState(''); const [msg, setMsg] = useState('');
  const load = async () => { const { data } = await supabase.from('allowed_domains').select('domain').order('domain'); setRows(data || []); };
  useEffect(() => { load(); }, []);
  const add = async e => { e.preventDefault(); const d = v.trim().toLowerCase().replace(/^@/, ''); const { error } = await supabase.from('allowed_domains').insert({ domain: d }); setMsg(error ? 'دومين غير صالح أو موجود (مثال: school.edu).' : 'تمت الإضافة.'); if (!error) { setV(''); load(); } };
  const del = async d => { if (rows.length === 1 && !window.confirm('هذا آخر دومين. حذفه يفتح التسجيل للجميع. متابعة؟')) return; await supabase.from('allowed_domains').delete().eq('domain', d); load(); };
  return <section className="panel exam-admin"><div className="panel-title"><div><Globe size={20}/><h2>دومينات التسجيل المسموحة</h2></div></div>
    <p className="auth-legal" style={{ textAlign: 'right', margin: 0 }}>{rows.length ? 'التسجيل (بالإيميل أو Google) مقصور على هذه الدومينات.' : 'القائمة فارغة: التسجيل مفتوح لأي بريد. أضف دومين المدرسة لتقييده. تنبيه: تأكد أن بريدك أنت ضمن الدومين قبل التقييد لو ستسجل حسابات جديدة.'}</p>
    <form className="exam-admin-row" onSubmit={add}><label>دومين جديد<input dir="ltr" value={v} onChange={e => setV(e.target.value)} placeholder="school.edu"/></label><button type="submit">إضافة</button></form>
    {msg && <div className="achievement-demo-note">{msg}</div>}
    <div className="exam-admin-chips">{rows.map(r => <span key={r.domain} dir="ltr">{r.domain}<button type="button" aria-label={`حذف ${r.domain}`} onClick={() => del(r.domain)}><Trash2 size={12}/></button></span>)}</div></section>;
}

function ClassManager() {
  const [rows, setRows] = useState([]); const [v, setV] = useState(''); const [msg, setMsg] = useState('');
  const [teachers, setTeachers] = useState([]); const [links, setLinks] = useState([]);
  const load = async () => {
    const [c, t, l] = await Promise.all([supabase.from('classes').select('id,name').order('name'), supabase.from('profiles').select('id,full_name').eq('role', 'teacher').order('full_name'), supabase.from('teacher_classes').select('teacher_id,class_id')]);
    setRows(c.data || []); setTeachers(t.data || []); setLinks(l.data || []);
  };
  const addTeacher = async (classId, teacherId) => { if (!teacherId) return; const { error } = await supabase.from('teacher_classes').insert({ class_id: classId, teacher_id: teacherId }); setMsg(error ? 'تعذر تعيين المعلم.' : 'تم تعيين المعلم.'); load(); };
  const removeTeacher = async (classId, teacherId) => { await supabase.from('teacher_classes').delete().eq('class_id', classId).eq('teacher_id', teacherId); load(); };
  useEffect(() => { load(); }, []);
  const add = async e => { e.preventDefault(); const { error } = await supabase.from('classes').insert({ name: v.trim() }); setMsg(error ? 'الاسم مكرر أو غير صالح.' : 'تمت إضافة الفصل.'); if (!error) { setV(''); load(); } };
  const del = async c => { if (!window.confirm(`حذف الفصل «${c.name}»؟ سيصبح طلابه بلا فصل ويظهر محتواه لكل الفصول.`)) return; await supabase.from('classes').delete().eq('id', c.id); load(); };
  return <section className="panel exam-admin"><div className="panel-title"><div><Layers size={20}/><h2>الفصول</h2></div></div>
    <form className="exam-admin-row" onSubmit={add}><label>فصل جديد<input value={v} onChange={e => setV(e.target.value)} placeholder="مثال: 1/أ"/></label><button type="submit">إضافة</button></form>
    {msg && <div className="achievement-demo-note">{msg}</div>}
    <div className="section-list">{rows.map(c => { const mine = links.filter(l => l.class_id === c.id); return <div className="audit-row" key={c.id} style={{ flexWrap: 'wrap' }}><b>{c.name}</b>
      <span className="exam-admin-chips">{mine.map(l => <span key={l.teacher_id}>{teachers.find(t => t.id === l.teacher_id)?.full_name || 'معلم'}<button type="button" aria-label="إزالة المعلم" onClick={() => removeTeacher(c.id, l.teacher_id)}><Trash2 size={12}/></button></span>)}</span>
      <select className="role-select" value="" onChange={e => addTeacher(c.id, e.target.value)} aria-label={`تعيين معلم للفصل ${c.name}`}><option value="">+ معلم</option>{teachers.filter(t => !mine.some(l => l.teacher_id === t.id)).map(t => <option key={t.id} value={t.id}>{t.full_name}</option>)}</select>
      <button type="button" className="section-del" aria-label={`حذف ${c.name}`} onClick={() => del(c)}><Trash2 size={14}/></button></div>; })}{!rows.length && <small>لا توجد فصول. أضف فصلًا ثم عيّن الطلاب والمعلمين.</small>}</div></section>;
}

function Errors() {
  const [rows, setRows] = useState([]);
  const load = async () => { const { data } = await supabase.from('client_errors').select('*').order('created_at', { ascending: false }).limit(30); setRows(data || []); };
  useEffect(() => { load(); }, []);
  const clear = async () => { if (!window.confirm('مسح كل سجلات الأخطاء؟')) return; await supabase.from('client_errors').delete().gte('id', 0); load(); };
  return <section className="panel"><div className="panel-title"><div><Bug size={20}/><h2>أخطاء المتصفح ({rows.length})</h2></div>{rows.length > 0 && <button className="exam-secondary" onClick={clear}>مسح</button>}</div>
    <div className="section-list">{rows.map(r => <details className="audit-row" key={r.id} style={{ display: 'block' }}><summary>{r.message}<small> · {new Date(r.created_at).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}</small></summary><pre style={{ whiteSpace: 'pre-wrap', fontSize: 11, direction: 'ltr', margin: '6px 0 0' }}>{r.url}\n{r.stack}</pre></details>)}
      {!rows.length && <div className="empty">لا توجد أخطاء مسجلة. 🎉</div>}</div></section>;
}

function AiSettings() {
  const [on, setOn] = useState(true); const [lim, setLim] = useState(20); const [msg, setMsg] = useState('');
  useEffect(() => { supabase.from('app_settings').select('key,value').in('key', ['ai_enabled', 'ai_daily_limit']).then(({ data }) => { (data || []).forEach(r => { if (r.key === 'ai_enabled') setOn(r.value === true); else setLim(Number(r.value)); }); }); }, []);
  const save = async () => {
    const n = Math.max(1, Math.min(200, Number(lim) || 20));
    const { error } = await supabase.from('app_settings').upsert([{ key: 'ai_enabled', value: on }, { key: 'ai_daily_limit', value: n }], { onConflict: 'key' });
    setMsg(error ? 'تعذر الحفظ. شغّل supabase/v16.sql.' : 'تم الحفظ.'); setLim(n);
  };
  return <section className="panel exam-admin"><div className="panel-title"><div><Bot size={20}/><h2>المساعد الذكي</h2></div></div>
    <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="checkbox" checked={on} onChange={e => setOn(e.target.checked)} style={{ width: 22, minHeight: 22 }}/> تفعيل المساعد للجميع</label>
    <label>الحد اليومي لكل طالب (المعلمون والمشرفون ×3)<input type="number" min="1" max="200" value={lim} onChange={e => setLim(e.target.value)}/></label>
    {msg && <div className="achievement-demo-note">{msg}</div>}<div className="exam-admin-actions"><button type="button" onClick={save}>حفظ</button></div></section>;
}

export function AdminTools({ role }) {
  return <>{(role === 'admin' || role === 'moderator') && <Reports/>}{role === 'admin' && <><AiSettings/><ClassManager/><Domains/><Errors/><Audit/><Backup/></>}</>;
}
