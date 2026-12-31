import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';
import { VerifyPage } from './pages/VerifyPage.jsx';
import { PrivacyPage, TermsPage } from './pages/LegalPages.jsx';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { installErrorHandlers } from './errors.js';
import { applyTheme } from './theme.js';
import './style.css';

applyTheme();
try { if (/^#checkin=\d+\.[0-9a-f]{10}$/.test(window.location.hash)) sessionStorage.setItem('nis-pending-checkin', window.location.hash); } catch { /* ignore */ }
installErrorHandlers();
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__nisInstall = e; window.dispatchEvent(new Event('nis-install-ready')); });

const verifyCode = () => { const m = window.location.hash.match(/^#verify=([A-Za-z0-9-]{4,40})$/); return m ? m[1] : null; };
const root = createRoot(document.getElementById('root'));
const render = () => {
  const code = verifyCode(); const h = window.location.hash;
  root.render(<ErrorBoundary>{code ? <VerifyPage code={code}/> : h === '#privacy' ? <PrivacyPage/> : h === '#terms' ? <TermsPage/> : <App/>}</ErrorBoundary>);
};
render();
setTimeout(() => { try { sessionStorage.removeItem('nis-chunk-retry'); } catch { /* ignore */ } }, 8000);
window.addEventListener('hashchange', () => window.location.reload());

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}
