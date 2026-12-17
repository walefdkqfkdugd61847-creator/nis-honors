import { supabase } from './supabase';

const arabicError = (message = '') => {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'البريد أو كلمة المرور غير صحيحة.';
  if (m.includes('database error') || m.includes('domain_not_allowed')) return 'هذا البريد غير مسموح بالتسجيل. استخدم بريد المدرسة الرسمي.';
  if (m.includes('captcha')) return 'فشل التحقق من أنك لست روبوتًا. أعد المحاولة.';
  if (m.includes('already registered')) return 'هذا البريد مسجّل بالفعل. سجّل الدخول بدلًا من ذلك.';
  if (m.includes('email not confirmed')) return 'يجب تأكيد البريد الإلكتروني أولًا. افحص رسائلك.';
  if (m.includes('rate limit')) return 'محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.';
  if (m.includes('password')) return 'كلمة المرور ضعيفة. استخدم 6 أحرف على الأقل.';
  return 'حدث خطأ. حاول مرة أخرى.';
};

export async function loadProfile(authUser) {
  const { data } = await supabase.from('profiles').select('full_name, role, equipped_frame, active, equipped_title').eq('id', authUser.id).maybeSingle();
  return {
    id: authUser.id,
    email: authUser.email,
    name: data?.full_name || authUser.user_metadata?.full_name || authUser.email.split('@')[0],
    role: data?.role || 'student',
    equippedFrame: data?.equipped_frame || 'basic',
    title: data?.equipped_title || '',
    suspended: data?.active === false && (data?.role || 'student') === 'student',
  };
}

export async function registerAccount({ name, email, password, captchaToken }) {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(), password, options: { data: { full_name: name.trim() }, captchaToken },
  });
  if (error) return { error: arabicError(error.message) };
  if (!data.session) return { notice: 'تم إنشاء الحساب. افتح بريدك واضغط رابط التأكيد ثم سجّل الدخول.' };
  return { user: await loadProfile(data.user) };
}

export async function loginAccount(email, password, captchaToken) {
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password, options: { captchaToken } });
  if (error) return { error: arabicError(error.message) };
  return { user: await loadProfile(data.user) };
}

export const signOutAccount = () => supabase.auth.signOut();

export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin, queryParams: { prompt: 'select_account' } } });
  return error ? { error: 'تعذر بدء الدخول بحساب Google. تأكد من تفعيله في إعدادات Supabase.' } : {};
}
export async function sendPasswordReset(email, captchaToken) {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin, captchaToken });
  return error ? { error: arabicError(error.message) } : {};
}
