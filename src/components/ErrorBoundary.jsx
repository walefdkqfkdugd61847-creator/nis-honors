import React from 'react';
import { reportError } from '../errors';

const CHUNK = /dynamically imported module|Loading chunk|Importing a module script failed|error loading dynamically|Failed to fetch dynamically|MIME type/i;

export async function hardReload() {
  try {
    const regs = (await navigator.serviceWorker?.getRegistrations?.()) || [];
    await Promise.all(regs.map(r => r.unregister()));
    const keys = (await window.caches?.keys?.()) || [];
    await Promise.all(keys.map(k => window.caches.delete(k)));
  } catch { /* best effort */ }
  window.location.reload();
}

export class ErrorBoundary extends React.Component {
  state = { error: null, info: '', copied: false };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) {
    reportError(error);
    this.setState({ info: (info?.componentStack || '').split('\n').slice(0, 6).join('\n') });
    // A stale deploy (old cached files) is the most common cause: clear caches and reload once automatically.
    if (CHUNK.test(String(error?.message || error))) {
      try { if (!sessionStorage.getItem('nis-chunk-retry')) { sessionStorage.setItem('nis-chunk-retry', '1'); hardReload(); } } catch { /* ignore */ }
    }
  }
  details() {
    const e = this.state.error;
    return [`${e?.name || 'Error'}: ${e?.message || e}`, (e?.stack || '').split('\n').slice(0, 5).join('\n'), this.state.info, `UA: ${navigator.userAgent}`, `URL: ${window.location.href}`].filter(Boolean).join('\n\n');
  }
  render() {
    if (!this.state.error) return this.props.children;
    return <div className="verify-page" dir="rtl"><div className="verify-card">
      <h1>حدث خطأ غير متوقع</h1>
      <p>تم إبلاغ الإدارة تلقائيًا إن كنت مسجّل الدخول. جرّب الخيارات التالية بالترتيب:</p>
      <div style={{ display: 'grid', gap: 8, width: '100%' }}>
        <button className="verify-home" onClick={() => this.setState({ error: null })}>إعادة المحاولة</button>
        <button className="verify-home" onClick={hardReload}>مسح الذاكرة المؤقتة وإعادة التحميل</button>
        <button className="verify-home" onClick={async () => { try { await navigator.clipboard.writeText(this.details()); this.setState({ copied: true }); } catch { /* ignore */ } }}>{this.state.copied ? 'تم النسخ ✓' : 'نسخ التفاصيل التقنية'}</button>
      </div>
      <details style={{ width: '100%', textAlign: 'left', direction: 'ltr' }}><summary style={{ cursor: 'pointer', textAlign: 'right', direction: 'rtl' }}>تفاصيل تقنية (للمطوّر)</summary>
        <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: 11, color: '#fca5a5', margin: '8px 0 0' }}>{this.details()}</pre></details>
    </div></div>;
  }
}
