const KEY = 'nis-theme';
export const getTheme = () => { try { return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'; } catch { return 'dark'; } };
export function applyTheme(t = getTheme()) { document.documentElement.classList.toggle('light', t === 'light'); }
export function setTheme(t) { try { localStorage.setItem(KEY, t); } catch { /* ignore */ } applyTheme(t); }
