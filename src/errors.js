import { supabase } from './supabase';

const seen = new Set();
const IGNORE = /ResizeObserver loop|Script error|Load failed|NetworkError|Failed to fetch/i;

export async function reportError(err) {
  try {
    const msg = String(err?.message || err || 'error').slice(0, 500);
    if (IGNORE.test(msg) || seen.has(msg) || seen.size >= 30) return;
    seen.add(msg);
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user?.id;
    if (!uid) return;
    await supabase.from('client_errors').insert({ user_id: uid, message: msg, stack: String(err?.stack || '').slice(0, 3000), url: window.location.href, ua: navigator.userAgent });
  } catch { /* never throw from the reporter */ }
}
export function installErrorHandlers() {
  window.addEventListener('error', e => reportError(e.error || e.message));
  window.addEventListener('unhandledrejection', e => reportError(e.reason));
}
