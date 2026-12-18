import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, ArrowRight } from 'lucide-react';
import { FramedAvatar } from '../components/FramedAvatar';
import { fetchThread, sendMessage, markThreadRead, threadList } from '../api';

const hhmm = d => new Date(d).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' });

function Chat({ studentId, title, user, staff, onSent, onBack }) {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');
  const end = useRef(null);
  const load = async () => { const m = await fetchThread(studentId); setMsgs(m); await markThreadRead(studentId); onSent?.(); };
  useEffect(() => { load(); const on = () => load(); window.addEventListener('nis-live', on); return () => window.removeEventListener('nis-live', on); }, [studentId]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);
  const send = async e => {
    e.preventDefault(); if (!text.trim() || sending) return;
    setSending(true); setErr('');
    const r = await sendMessage({ studentId, user, body: text, fromStaff: staff });
    setSending(false);
    if (r.error) { setErr('تعذر الإرسال. ربما وصلت للحد الأقصى (30 رسالة/ساعة) أو حسابك غير مفعّل.'); return; }
    setText(''); load();
  };
  return <section className="chat">
    <header className="chat-head">{onBack && <button type="button" onClick={onBack} aria-label="رجوع"><ArrowRight size={18}/></button>}<b>{title}</b></header>
    <div className="chat-body">{msgs.map(m => <div key={m.id} className={`chat-msg ${m.from_staff === staff ? 'mine' : 'theirs'}`}>{m.from_staff !== staff && <small className="chat-sender"><FramedAvatar frame={m.sender_frame || 'basic'} size={20} label={(m.sender_name || '?').trim()[0].toUpperCase()}/>{m.sender_name}</small>}<p>{m.body}</p><time>{hhmm(m.created_at)}</time></div>)}
      {!msgs.length && <div className="empty">{staff ? 'لا رسائل بعد.' : 'ابدأ محادثتك مع الإدارة. سيردّ عليك المدير أو المشرف هنا.'}</div>}<div ref={end}/></div>
    {err && <div className="auth-error">{err}</div>}
    <form className="chat-form" onSubmit={send}><input value={text} onChange={e => setText(e.target.value)} maxLength={2000} placeholder="اكتب رسالتك…" aria-label="رسالة"/><button type="submit" disabled={sending || !text.trim()} aria-label="إرسال"><Send size={17}/></button></form>
  </section>;
}

export function MessagesPage({ user, onRead }) {
  const staff = ['admin', 'moderator', 'teacher'].includes(user.role);
  const [threads, setThreads] = useState([]);
  const [sel, setSel] = useState(null);
  const loadList = async () => { if (staff) setThreads(await threadList()); };
  useEffect(() => { loadList(); const on = () => loadList(); window.addEventListener('nis-live', on); return () => window.removeEventListener('nis-live', on); }, []);
  return <div className="exams-page section-page">
    <div className="achievements-heading"><div><span className="eyebrow"><MessageCircle size={13}/> MESSAGES</span><h1>الرسائل</h1><p>{staff ? 'ردّ على استفسارات الطلاب.' : 'تواصل مباشرة مع مدير المنصة أو المشرفين.'}</p></div><div className="achievements-heading-icon"><MessageCircle size={36}/></div></div>
    {!staff && <Chat studentId={user.id} title="الإدارة" user={user} staff={false} onSent={onRead}/>}
    {staff && !sel && <div className="section-list">{threads.map(t => <button key={t.student_id} className="thread-row" onClick={() => setSel(t)}><div><b>{t.student_name}</b><small>{t.last_body}</small></div><span>{t.unread > 0 && <i className="nav-badge">{t.unread}</i>}<time>{hhmm(t.last_at)}</time></span></button>)}
      {!threads.length && <div className="empty">لا توجد محادثات بعد. تبدأ عندما يراسلك طالب.</div>}</div>}
    {staff && sel && <Chat studentId={sel.student_id} title={sel.student_name} user={user} staff onSent={() => { onRead?.(); loadList(); }} onBack={() => { setSel(null); loadList(); }}/>}
  </div>;
}
