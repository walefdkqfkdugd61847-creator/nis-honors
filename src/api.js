import { supabase } from './supabase';

export const safeName = name => (name || 'file').replace(/[^\w.\-]+/g, '_').slice(-80);
const rpc = async (fn, args) => { const { data, error } = await supabase.rpc(fn, args); return error ? { error } : { data }; };

// ---- wallet / shop
export const getWallet = async () => (await rpc('my_wallet')).data || null;
export const dailyCheckin = async () => (await rpc('daily_checkin')).data || null;
export async function fetchShop() { const { data, error } = await supabase.from('shop_items').select('*').eq('active', true).order('sort'); return error || !data ? [] : data; }
export const buyItem = async id => { const r = await rpc('buy_item', { p_item: id }); return r.data || { ok: false, error: 'net' }; };
export const equipTitle = async t => (await rpc('equip_title', { p_title: t })).data === true;

// ---- messages
export async function fetchThread(studentId) { const { data, error } = await supabase.from('messages').select('*').eq('student_id', studentId).order('created_at', { ascending: true }).limit(300); return error || !data ? [] : data; }
export async function sendMessage({ studentId, user, body, fromStaff }) {
  const { error } = await supabase.from('messages').insert({ student_id: studentId, sender_id: user.id, sender_name: user.name, from_staff: fromStaff, body: body.trim(), student_read: !fromStaff, staff_read: fromStaff });
  return { error: !!error };
}
export const markThreadRead = id => rpc('mark_thread_read', { p_student: id });
export const threadList = async () => (await rpc('thread_list')).data || [];
export const unreadMessages = async () => (await rpc('my_unread_messages')).data || 0;

// ---- comments
export async function fetchComments(requestId) { const { data, error } = await supabase.from('achievement_comments').select('*').eq('request_id', requestId).order('created_at'); return error || !data ? [] : data; }
export async function addComment(requestId, user, body) { const { error } = await supabase.from('achievement_comments').insert({ request_id: requestId, author_id: user.id, author_name: user.name, body: body.trim() }); return { error: !!error }; }
export async function deleteComment(id) { const { error } = await supabase.from('achievement_comments').delete().eq('id', id); return !error; }

// ---- contests
export async function listContests() { const { data, error } = await supabase.from('contests').select('*').order('created_at', { ascending: false }).limit(30); return error || !data ? [] : data; }
export async function listExamsLite() { const { data } = await supabase.rpc('list_exams'); return (data || []).map(e => ({ id: e.id, title: e.title, count: (e.questions || []).length })); }
export async function createContest({ title, examId, seconds, userId, auto = false }) { const { error } = await supabase.from('contests').insert({ title, exam_id: examId, q_seconds: seconds, created_by: userId, auto_advance: auto }); return !error; }
export const contestState = async id => (await rpc('contest_state', { p_id: id })).data || null;
export const contestJoin = id => rpc('contest_join', { p_id: id });
export const contestAnswer = async (id, choice) => (await rpc('contest_answer', { p_id: id, p_choice: choice })).data || { ok: false };
export const contestScores = async id => (await rpc('contest_scores', { p_id: id })).data || [];
export const contestAdmin = (fn, id) => rpc(`contest_${fn}`, { p_id: id });
export async function deleteContest(id) { const { error } = await supabase.from('contests').delete().eq('id', id); return !error; }

// ---- files
export async function uploadFile(bucket, path, file) { const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type || undefined, upsert: false }); return { error: !!error, message: error?.message }; }
export async function signedUrl(bucket, path) { const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 300); return error ? null : data.signedUrl; }
export async function removeFile(bucket, path) { await supabase.storage.from(bucket).remove([path]); }
export async function reportItem(kind, targetId, reason) { const { error } = await supabase.from('reports').insert({ reporter_id: (await supabase.auth.getUser()).data.user?.id, kind, target_id: targetId, reason }); return !error; }

// ---- AI tutor
export async function askAi(messages, mode = 'chat') {
  const { data, error } = await supabase.functions.invoke('ask-ai', { body: { messages, mode } });
  if (error) { let code = 'net'; try { code = (await error.context.json()).error || code; } catch { /* ignore */ } return { error: code }; }
  return data?.reply || data?.questions ? data : { error: 'model_error' };
}
export const aiStatus = async () => (await rpc('ai_status')).data || null;
export const aiClear = () => rpc('ai_clear_history');
export async function aiHistory() { const { data } = await supabase.from('ai_messages').select('role,content').order('created_at', { ascending: false }).limit(40); return (data || []).reverse(); }

// ---- boards / deals
const colors2 = ['violet', 'blue', 'pink', 'teal', 'orange'];
const shape = (r, i, score, points) => ({ id: r.student_id, frame: r.equipped_frame || 'basic', rank: i + 1, name: r.student_name, score, points, avatar: (r.student_name || '?').trim()[0].toUpperCase(), color: colors2[i % colors2.length] });
export async function fetchWeekly() { const { data, error } = await supabase.rpc('weekly_leaderboard'); return error || !data ? [] : data.map((r, i) => shape(r, i, `${Number(r.xp)} XP`, 0)); }
export async function fetchClassBoard() { const { data, error } = await supabase.rpc('class_leaderboard'); return error || !data ? [] : data.map((r, i) => shape(r, i, `${Number(r.avg).toFixed(1)}%`, Number(r.approved_count))); }
export const shopDeal = async () => (await rpc('shop_deal')).data || null;
export async function myPurchases() { const { data } = await supabase.from('purchases').select('item_id,cost,created_at').order('created_at', { ascending: false }).limit(30); return data || []; }
