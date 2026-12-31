import { Trophy, Star, BookOpen, GraduationCap, Gem, Medal } from 'lucide-react';

// Real (non-demo) views derived from approved achievement requests and saved grade records.
const iconFor = { 'تفوق أكاديمي': [Trophy, 'gold'], 'نتائج اختبارات': [Star, 'purple'], 'مشروعات': [BookOpen, 'blue'] };
const colors = ['violet', 'blue', 'pink', 'teal', 'orange'];
const same = (a = '', b = '') => a.trim().toLowerCase() === b.trim().toLowerCase();

export const approvedOf = reviewed => (reviewed || []).filter(i => i.status === 'approved');

export const achievementsFrom = approved => approved.map((item, i) => {
  const [icon, tone] = iconFor[item.category] || [Medal, 'gold'];
  const detail = (item.details || '').length > 70 ? item.details.slice(0, 70) + '…' : (item.details || item.category);
  return { id: item.id || i, student: item.student, title: item.achievement, detail, category: item.category, date: item.reviewedAt || item.submitted || '', icon, tone };
});

export const certificatesFrom = approved => approved.map((item, i) => ({
  id: item.certCode || `NIS-${new Date().getFullYear()}-${String(approved.length - i).padStart(3, '0')}`, verifiable: !!item.certCode,
  title: 'شهادة تقدير', course: item.achievement, recipient: item.student,
  date: item.reviewedAt || item.submitted || '', distinction: item.category,
}));

export function readGrades() {
  try { const a = JSON.parse(localStorage.getItem('nis-honors-grade-records-v1') || '[]'); return Array.isArray(a) ? a : []; } catch { return []; }
}

export function rankingFrom(approved, currentName = '') {
  const by = new Map();
  readGrades().forEach(r => {
    if (!r.maxScore) return;
    const k = (r.student || '').trim().toLowerCase(); if (!k) return;
    const e = by.get(k) || { name: r.student.trim(), sum: 0, n: 0 };
    e.sum += (r.score / r.maxScore) * 100; e.n += 1; by.set(k, e);
  });
  return [...by.values()].map(e => ({ name: e.name, avg: e.sum / e.n }))
    .sort((a, b) => b.avg - a.avg)
    .map((e, i) => ({ rank: i + 1, name: e.name, score: `${e.avg.toFixed(1)}%`, points: approved.filter(x => same(x.student, e.name)).length, avatar: e.name.trim()[0].toUpperCase(), color: colors[i % colors.length], you: same(e.name, currentName) }));
}

export function levelFor(count, bonus = 0) {
  const xp = count * 100 + bonus, per = 500;
  return { xp, level: Math.floor(xp / per) + 1, inLevel: xp % per, per, pct: Math.round((xp % per) / per * 100) };
}
export { same };

export const tierOfLevel = level => (level >= 10 ? 4 : level >= 6 ? 3 : level >= 3 ? 2 : 1);
export const tierOfXp = xp => tierOfLevel(Math.floor((xp || 0) / 500) + 1);
