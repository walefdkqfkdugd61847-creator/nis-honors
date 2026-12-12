import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';
import { VerifyPage } from './pages/VerifyPage.jsx';
import './style.css';

const verifyCode = () => { const m = window.location.hash.match(/^#verify=([A-Za-z0-9-]{4,40})$/); return m ? m[1] : null; };
const root = createRoot(document.getElementById('root'));
const render = () => { const code = verifyCode(); root.render(code ? <VerifyPage code={code}/> : <App/>); };
render();
window.addEventListener('hashchange', () => window.location.reload());

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}
