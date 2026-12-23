// Dev-only fake Supabase client: lets us mount real pages in a browser without a backend (smoke screenshots).
const now = Date.now();
const iso = ms => new Date(now + ms).toISOString();
const role = typeof window !== 'undefined' ? new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '').get('role') || 'student' : 'student';
export const fixtures = {
  me: { id: 'u1', full_name: 'محمد', role, active: true, equipped_frame: 'basic', equipped_title: null, email: 'm@x.com' },
  assignments: [
    { id: 1, class_id: 1, title: 'تقرير عن دورة الماء', description: 'اكتب فقرة من 10 أسطر وارسم مخططًا بسيطًا.', due_at: iso(2 * 864e5), max_score: 10, created_by: 'u1' },
    { id: 2, class_id: 1, title: 'مسائل الجبر (ص 42)', description: 'حل التمارين 1 إلى 8.', due_at: iso(-864e5), max_score: 20, created_by: 'u1' }],
  submissions: [{ id: 5, assignment_id: 2, student_id: 'u1', student_name: 'محمد', body: 'حلولي مرفقة', file_path: null, file_name: null, submitted_at: iso(-2 * 864e5), score: 17, feedback: 'ممتاز، انتبه للإشارات.' },
    { id: 6, assignment_id: 1, student_id: 'u2', student_name: 'سارة أحمد', body: 'دورة الماء تبدأ بالتبخر…', submitted_at: iso(-3600e3), score: null }],
  profiles: [{ id: 'u3', full_name: 'عمر خالد' }, { id: 'u2', full_name: 'سارة أحمد' }],
  classes: [{ id: 1, name: '1/أ' }],
  teacher_classes: [{ classes: { id: 1, name: '1/أ' } }],
  shop_items: [
    { id: 'frame-dragon', kind: 'frame', name: 'برواز التنين', description: 'قرون وحراشف', cost: 1100, frame_id: 'dragon', sort: 1 },
    { id: 'frame-angel', kind: 'frame', name: 'برواز الملاك', description: 'هالة وأجنحة', cost: 1300, frame_id: 'angel', sort: 2 },
    { id: 'frame-neon', kind: 'frame', name: 'برواز النيون', description: 'سداسي مضيء', cost: 150, frame_id: 'neon', sort: 3 }],
  purchases: [{ item_id: 'frame-neon', cost: 150, created_at: iso(-864e5) }],
  ai_messages: [{ role: 'user', content: 'اشرح لي الجاذبية' }, { role: 'assistant', content: '**الجاذبية** قوة تجذب الأجسام لبعضها.\n- كلما زادت الكتلة زادت الجاذبية\n- تقل بزيادة المسافة\n\nمثال: تسقط التفاحة لأن الأرض تجذبها.' }],
  rpc: {
    ai_status: { enabled: true, limit: 20, used: 3 }, shop_deal: { item_id: 'frame-angel', pct: 25, name: 'برواز الملاك', cost: 1300, price: 975 },
    my_wallet: { balance: 1240, streak: 3, checked_today: false, purchased: ['frame-neon'] }, my_quests: [{ id: 'checkin', title: 'سجّل حضورك اليوم', reward: 5, done: true, claimed: false }, { id: 'exam', title: 'حلّ اختبارًا اليوم', reward: 10, done: false, claimed: false }],
    weekly_leaderboard: [{ student_id: 'u1', student_name: 'سارة أحمد', xp: 300, equipped_frame: 'phoenix' }, { student_id: 'u2', student_name: 'عمر خالد', xp: 200, equipped_frame: 'neon' }, { student_id: 'u3', student_name: 'منى علي', xp: 100, equipped_frame: 'basic' }],
    class_leaderboard: [], my_notification_prefs: { email: false, push_devices: 0 }, my_parents: [], leaderboard: [],
  },
  fn: { 'ask-ai': { reply: 'سؤال رائع! 👋\n1. ابدأ بتعريف المفهوم\n2. جرّب مثالًا بسيطًا\n\nهل تريد أن نحل مسألة معًا؟', remaining: 16, limit: 20 } },
};
const BROKEN = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '').get('broken'); // __BROKEN__ : 1 = every call errors (missing tables/RPCs), 2 = data null without error
const fail = BROKEN === '1' ? { data: null, error: { message: 'relation does not exist', code: '42P01' } } : { data: null, error: null };
const builder = table => {
  if (BROKEN) { const b = { then: (ok, no) => Promise.resolve(fail).then(ok, no) }; ['select', 'eq', 'in', 'order', 'limit', 'gte', 'gt', 'lt', 'neq', 'ilike', 'is', 'range'].forEach(m => { b[m] = () => b; }); ['insert', 'update', 'delete', 'upsert'].forEach(m => { b[m] = () => Promise.resolve(fail); }); b.maybeSingle = b.single = () => Promise.resolve(fail); return b; }
  const res = { data: fixtures[table] ?? [], error: null, count: (fixtures[table] ?? []).length };
  const b = { then: (ok, no) => Promise.resolve(res).then(ok, no) };
  ['select', 'eq', 'in', 'order', 'limit', 'gte', 'gt', 'lt', 'neq', 'ilike', 'is', 'range'].forEach(m => { b[m] = () => b; });
  ['insert', 'update', 'delete', 'upsert'].forEach(m => { b[m] = () => Promise.resolve({ data: null, error: null }); });
  b.maybeSingle = b.single = () => Promise.resolve({ data: table === 'profiles' ? fixtures.me : (fixtures[table] ?? [])[0] ?? null, error: null });
  return b;
};
const Q = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
fixtures.profiles = [{ id: 'u1', full_name: 'مستخدم تجريبي', role: Q.get('role') || 'student', equipped_frame: Q.get('frame') || 'basic', active: true, email: 'm@x.com', class_id: 1, equipped_title: Q.get('title') || null }, ...fixtures.profiles]; // __ROLE__
export const supabase = {
  from: builder,
  rpc: (name) => Promise.resolve(BROKEN ? fail : { data: fixtures.rpc[name] ?? null, error: null }),
  functions: { invoke: (name) => new Promise(r => setTimeout(() => r(BROKEN ? { data: null, error: new Error('x') } : { data: fixtures.fn[name], error: null }), 600)) },
  storage: { from: () => ({ upload: async () => ({ error: null }), createSignedUrl: async () => ({ data: { signedUrl: 'about:blank' }, error: null }), remove: async () => ({}) }) },
  auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'm@x.com', user_metadata: { full_name: 'محمد' } } } } }), getUser: async () => ({ data: { user: { id: 'u1', email: 'm@x.com' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), signOut: async () => ({}) },
  channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel() {},
};
