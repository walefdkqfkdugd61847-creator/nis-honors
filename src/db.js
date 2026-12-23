import { supabase } from './supabase';

const fmt = d => (d ? new Date(d).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }) : '');
const fmtDay = d => (d ? new Date(d).toLocaleDateString('ar-EG') : '');
const fail = error => ({ error: error ? 'تعذر تنفيذ العملية. تأكد من تشغيل supabase/data.sql وأن صلاحياتك تسمح بذلك.' : '' });

const mapRequest = r => ({
  id: r.id, student: r.student_name || '', studentEmail: r.student_email || '', achievement: r.title, category: r.category,
  details: r.details, submitted: fmt(r.created_at), status: r.status, certCode: r.cert_code || '', attachmentPath: r.attachment_path || '', attachmentName: r.attachment_name || '', decisionNote: r.review_note || '', reviewedAt: fmt(r.reviewed_at),
});
export async function fetchRequests() {
  const { data, error } = await supabase.from('achievement_requests').select('*').order('created_at', { ascending: false }).limit(500);
  return error || !data ? [] : data.map(mapRequest);
}
export async function submitRequest(user, item) {
  const { error } = await supabase.from('achievement_requests').insert({
    student_id: user.id, student_name: user.name, student_email: user.email,
    title: item.achievement, category: item.category, details: item.details,
    attachment_path: item.attachmentPath || null, attachment_name: item.attachmentName || null,
  });
  return fail(error);
}
export async function reviewRequest(id, status, note, reviewerId) {
  const { error } = await supabase.from('achievement_requests')
    .update({ status, review_note: note || null, reviewed_by: reviewerId, reviewed_at: new Date().toISOString() }).eq('id', id);
  return fail(error);
}

const mapGrade = (g, user) => ({
  id: g.id, studentId: g.student_id, student: ['admin', 'teacher'].includes(user.role) ? (g.student_name || '') : user.name,
  subject: g.subject, term: g.term, score: Number(g.score), maxScore: Number(g.max_score),
  date: fmtDay(g.created_at), updatedAt: g.updated_at && g.updated_at !== g.created_at ? fmtDay(g.updated_at) : '',
});
export async function fetchGrades(user) {
  const { data, error } = await supabase.from('grades').select('*').order('created_at', { ascending: false }).limit(2000);
  return error || !data ? [] : data.map(g => mapGrade(g, user));
}
export async function addGrade({ studentId, studentName, subject, term, score, maxScore }) {
  const { error } = await supabase.from('grades').insert({ student_id: studentId, student_name: studentName, subject, term, score, max_score: maxScore });
  return fail(error);
}
export async function updateGrade(g) {
  const { error } = await supabase.from('grades').update({ subject: g.subject, term: g.term, score: g.score, max_score: g.maxScore, updated_at: new Date().toISOString() }).eq('id', g.id);
  return fail(error);
}
export async function deleteGradeRow(id) {
  const { error } = await supabase.from('grades').delete().eq('id', id);
  return fail(error);
}
export async function fetchStudentList() {
  const { data, error } = await supabase.from('profiles').select('id, full_name').eq('role', 'student').order('full_name');
  return error || !data ? [] : data.map(p => ({ id: p.id, name: p.full_name }));
}
const colors = ['violet', 'blue', 'pink', 'teal', 'orange'];
export async function fetchRanking() {
  const { data, error } = await supabase.rpc('leaderboard');
  if (error) return [];
  return data.map((r, i) => ({ id: r.student_id, frame: r.equipped_frame || 'basic', rank: i + 1, name: r.student_name, score: `${Number(r.avg).toFixed(1)}%`, points: Number(r.approved_count), avatar: (r.student_name || '?').trim()[0].toUpperCase(), color: colors[i % colors.length] }));
}
