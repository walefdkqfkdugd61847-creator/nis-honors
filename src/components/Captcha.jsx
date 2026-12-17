import React, { useEffect, useRef } from 'react';

// Optional Cloudflare Turnstile. Active only when VITE_TURNSTILE_SITEKEY is set (and CAPTCHA is enabled in Supabase Auth).
export const CAPTCHA_ENABLED = !!import.meta.env.VITE_TURNSTILE_SITEKEY;

export function Captcha({ onToken }) {
  const box = useRef(null);
  useEffect(() => {
    if (!CAPTCHA_ENABLED) return undefined;
    let widget; let cancelled = false;
    const render = () => { if (cancelled || !window.turnstile || !box.current) return; widget = window.turnstile.render(box.current, { sitekey: import.meta.env.VITE_TURNSTILE_SITEKEY, theme: 'dark', callback: onToken, 'expired-callback': () => onToken(''), 'error-callback': () => onToken('') }); };
    if (window.turnstile) render();
    else { const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true; s.onload = render; document.head.appendChild(s); }
    return () => { cancelled = true; try { if (widget !== undefined) window.turnstile?.remove(widget); } catch { /* ignore */ } };
  }, []);
  return CAPTCHA_ENABLED ? <div ref={box} style={{ margin: '8px 0' }}/> : null;
}
