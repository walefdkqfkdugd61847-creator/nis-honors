import React from 'react';
import { reportError } from '../errors';

export class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { reportError(error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="verify-page" dir="rtl"><div className="verify-card"><h1>حدث خطأ غير متوقع</h1><p>تم إبلاغ الإدارة تلقائيًا. جرّب إعادة تحميل الصفحة.</p><button className="verify-home" onClick={() => window.location.reload()}>إعادة التحميل</button></div></div>;
  }
}
