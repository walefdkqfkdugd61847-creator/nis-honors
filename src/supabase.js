import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL || 'https://ueqmkfowahnsuqgojjns.supabase.co';
const key = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_-Yub6Z5Muh2AnzvDCYYCCQ_NlWCLc7G';

// Publishable key is safe in the browser; data protection comes from RLS policies (supabase/schema.sql).
export const supabase = createClient(url, key, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } });
