// Regression: the very first render (before auth resolves, authUser === null) must never throw.
// A bug of this kind (v16) crashed the whole site into the error boundary for everyone.
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';

vi.mock('../supabase.js', async () => await import('../dev/supabase.mock.js'));
vi.stubGlobal('localStorage', { getItem: () => null, setItem() {}, removeItem() {} });

describe('App first render', () => {
  it('renders the loading shell without throwing when there is no user yet', async () => {
    const { App } = await import('../App.jsx');
    const html = renderToString(<App/>);
    expect(html).toContain('جارٍ التحميل');
  });
  it('renders the auth screen (incl. Google + forgot-password entry points)', async () => {
    const { AuthScreen } = await import('../pages/AuthScreen.jsx');
    const html = renderToString(<AuthScreen onLogin={() => {}}/>);
    expect(html).toContain('المتابعة بحساب Google');
    expect(html).toContain('نسيت كلمة المرور');
  });
});
