import { supabase } from './supabase';

const KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY;
export const pushConfigured = () => !!KEY;
export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64 = s => { const pad = '='.repeat((4 - (s.length % 4)) % 4); const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...raw].map(c => c.charCodeAt(0))); };

export async function enablePush() {
  if (!pushSupported() || !KEY) return { error: 'غير مدعوم على هذا الجهاز أو لم يُضبط المفتاح.' };
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return { error: 'لم تسمح بالإشعارات من إعدادات المتصفح.' };
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(KEY) }));
  const j = sub.toJSON();
  const { data: me } = await supabase.auth.getUser();
  const { error } = await supabase.from('push_subscriptions').upsert({ user_id: me.user.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: 'endpoint' });
  return error ? { error: 'تعذر حفظ الاشتراك. تأكد من تشغيل supabase/v15.sql.' } : {};
}
export async function disablePush() {
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) { await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
}
