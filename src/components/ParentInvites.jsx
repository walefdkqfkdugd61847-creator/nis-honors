import React, { useEffect, useState } from 'react';
import { Users, Trash2 } from 'lucide-react';
import { supabase } from '../supabase';

export function ParentInvites() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [invites, setInvites] = useState([]);
  const [parents, setParents] = useState([]);
  const load = async () => {
    const [i, p] = await Promise.all([supabase.from('parent_invites').select('id,parent_email,expires_at'), supabase.rpc('my_parents')]);
    setInvites(i.data || []); setParents(p.data || []);
  };
  useEffect(() => { load(); }, []);
  const send = async e => {
    e.preventDefault();
    const { data, error } = await supabase.rpc('invite_parent', { p_email: email });
    setMsg(error || !data?.ok ? (data?.error === 'too_many' ? 'وصلت للحد الأقصى (4 أولياء أمور).' : data?.error === 'bad_email' ? 'اكتب بريدًا صحيحًا.' : 'تعذرت الدعوة. تأكد من تشغيل supabase/v15.sql.') : 'تمت الدعوة. يسجّل ولي الأمر الدخول بنفس هذا البريد (أو Google) خلال 14 يومًا فيُربط تلقائيًا.');
    if (data?.ok) { setEmail(''); load(); }
  };
  const revoke = async p => { if (!window.confirm(`إلغاء ربط «${p.name}»؟`)) return; const { data: me } = await supabase.auth.getUser(); await supabase.from('parent_links').delete().eq('parent_id', p.parent_id).eq('student_id', me.user.id); load(); };
  const cancel = async i => { await supabase.from('parent_invites').delete().eq('id', i.id); load(); };
  return <section className="panel exam-admin">
    <div className="panel-title"><div><Users size={21}/><h2>دعوة ولي الأمر</h2></div></div>
    <p className="auth-legal" style={{ textAlign: 'right', margin: 0 }}>اكتب بريد ولي أمرك. عندما يسجّل الدخول بهذا البريد يرى درجاتك وحضورك وإنجازاتك (للقراءة فقط).</p>
    <form className="exam-admin-row" onSubmit={send}><label>بريد ولي الأمر<input type="email" dir="ltr" value={email} onChange={e => setEmail(e.target.value)} required/></label><button type="submit">إرسال الدعوة</button></form>
    {msg && <div className="achievement-demo-note" role="status">{msg}</div>}
    <div className="exam-admin-chips">{parents.map(p => <span key={p.parent_id}>{p.name} ✓<button type="button" aria-label={`إلغاء ربط ${p.name}`} onClick={() => revoke(p)}><Trash2 size={12}/></button></span>)}
      {invites.map(i => <span key={i.id} dir="ltr">{i.parent_email} (بانتظار التسجيل)<button type="button" aria-label="إلغاء الدعوة" onClick={() => cancel(i)}><Trash2 size={12}/></button></span>)}</div>
  </section>;
}
