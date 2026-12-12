import React from 'react';
import { TrendingUp } from 'lucide-react';

export function GradeTrend({ grades = [] }) {
  const pts = [...grades].reverse().filter(g => g.maxScore > 0).map(g => (g.score / g.maxScore) * 100).slice(-12);
  if (pts.length < 2) return <section className="panel"><div className="panel-title"><div><TrendingUp size={20}/><h2>تطوّر درجاتك</h2></div></div><div className="empty">سيظهر الرسم عند وجود درجتين على الأقل.</div></section>;
  const W = 300, H = 90, step = W / (pts.length - 1);
  const y = v => H - 8 - (v / 100) * (H - 16);
  const line = pts.map((v, i) => `${(i * step).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const avg = pts.reduce((a, b) => a + b, 0) / pts.length;
  const diff = pts[pts.length - 1] - pts[0];
  return <section className="panel"><div className="panel-title"><div><TrendingUp size={20}/><h2>تطوّر درجاتك</h2></div><span className="profile-section-note">المتوسط {avg.toFixed(1)}% · {diff >= 0 ? '▲' : '▼'} {Math.abs(diff).toFixed(0)}%</span></div>
    <svg viewBox={`0 0 ${W} ${H}`} className="trend-svg" role="img" aria-label="رسم تطور الدرجات"><polyline points={line} fill="none" stroke="#f4c65d" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"/>{pts.map((v, i) => <circle key={i} cx={i * step} cy={y(v)} r="3.5" fill="#14122a" stroke="#f4c65d" strokeWidth="2"/>)}</svg></section>;
}
