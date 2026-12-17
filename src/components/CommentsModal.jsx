import React, { useEffect, useState } from 'react';
import { X, Send, Trash2, Flag } from 'lucide-react';
import { FramedAvatar } from './FramedAvatar';
import { PublicProfileModal } from './PublicProfileModal';
import { fetchComments, addComment, deleteComment, reportItem } from '../api';

export function CommentsModal({ requestId, title, user, onClose, onChanged }) {
  const [list, setList] = useState([]);
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [profileId, setProfileId] = useState(null);
  const load = async () => setList(await fetchComments(requestId));
  useEffect(() => { load(); }, [requestId]);
  const send = async e => {
    e.preventDefault(); if (!text.trim()) return;
    const r = await addComment(requestId, user, text);
    if (r.error) { setErr('تعذر النشر. ربما وصلت للحد الأقصى للتعليقات في الساعة، أو لم تُشغَّل ملفات SQL.'); return; }
    setErr(''); setText(''); load(); onChanged?.();
  };
  return <div className="frame-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="التعليقات">
    <div className="frame-modal comments-modal" onClick={e => e.stopPropagation()}>
      <button className="certificate-modal-close" onClick={onClose} aria-label="إغلاق"><X size={18}/></button>
      <h2>تعليقات: {title}</h2>
      <div className="comments-list">{list.map(c => <div key={c.id} className="comment"><button type="button" className="comment-author" onClick={() => setProfileId(c.author_id)}><FramedAvatar frame={c.author_frame || 'basic'} size={22} label={(c.author_name || '?').trim()[0].toUpperCase()}/><b>{c.author_name}</b></button><p>{c.body}</p><small>{new Date(c.created_at).toLocaleDateString('ar-EG')}</small>
        {c.author_id !== user.id && <button className="report-btn" aria-label="إبلاغ" title="إبلاغ عن تعليق مسيء" onClick={async () => { const r = window.prompt('سبب البلاغ؟'); if (r && r.trim()) setErr((await reportItem('comment', c.id, r.trim().slice(0, 300))) ? 'تم إرسال البلاغ للإدارة.' : 'تعذر الإبلاغ (ربما أبلغت عنه سابقًا).'); }}><Flag size={13}/></button>}
        {(c.author_id === user.id || user.role === 'admin' || user.role === 'moderator') && <button aria-label="حذف التعليق" onClick={async () => { if (await deleteComment(c.id)) { load(); onChanged?.(); } }}><Trash2 size={13}/></button>}</div>)}
        {!list.length && <p className="empty">كن أول من يهنئ صاحب الإنجاز.</p>}</div>
      {err && <div className="auth-error">{err}</div>}
      <form className="chat-form" onSubmit={send}><input value={text} maxLength={500} onChange={e => setText(e.target.value)} placeholder="اكتب تعليقًا أو تهنئة…"/><button type="submit" aria-label="نشر"><Send size={16}/></button></form>
    </div>{profileId && <PublicProfileModal userId={profileId} onClose={() => setProfileId(null)}/>}</div>;
}
