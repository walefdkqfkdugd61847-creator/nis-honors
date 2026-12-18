import React, { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { supabase } from '../supabase';
import { enablePush, disablePush, pushSupported, pushConfigured } from '../push';

export function NotificationPrefs() {
  const [prefs, setPrefs] = useState(null);
  const [msg, setMsg] = useState('');
  const load = async () => { const { data } = await supabase.rpc('my_notification_prefs'); setPrefs(data); };
  useEffect(() => { load(); }, []);
  const togglePush = async () => { setMsg(''); if (prefs?.push_devices > 0) { await disablePush(); } else { const r = await enablePush(); if (r.error) setMsg(r.error); } load(); };
  const toggleEmail = async e => { await supabase.rpc('set_email_notifications', { p_on: e.target.checked }); load(); };
  const canPush = pushSupported() && pushConfigured();
  return <section className="panel exam-admin">
    <div className="panel-title"><div><BellRing size={21}/><h2>إشعارات خارج الموقع</h2></div></div>
    <p className="auth-legal" style={{ textAlign: 'right', margin: 0 }}>تصلك داخل الموقع دائمًا. فعّل إشعارات الجهاز أو البريد لتصلك حتى والموقع مغلق (تتطلب أن تكون الإدارة قد فعّلت الخدمة).</p>
    <div className="exam-admin-actions"><button type="button" className="exam-secondary" onClick={togglePush} disabled={!canPush}>{prefs?.push_devices > 0 ? 'إيقاف إشعارات هذا الجهاز' : 'تفعيل إشعارات هذا الجهاز'}</button></div>
    {!canPush && <small style={{ color: '#9c98b0' }}>{pushSupported() ? 'لم يُضبط مفتاح VAPID بعد (انظر docs/NOTIFICATIONS.md).' : 'متصفحك لا يدعم إشعارات الجهاز.'}</small>}
    <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}><input type="checkbox" checked={!!prefs?.email} onChange={toggleEmail} style={{ width: 22, minHeight: 22 }}/> أرسل لي الإشعارات المهمة على بريدي</label>
    {msg && <div className="auth-error">{msg}</div>}
  </section>;
}
