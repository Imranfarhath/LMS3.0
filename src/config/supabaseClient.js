import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

const isValidUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (trimmed.startsWith('http://') || trimmed.startsWith('https://')) && trimmed.length > 10;
};

// Only create the client when valid credentials are set (e.g. in .env)
// Otherwise export null so the app still loads; Supabase features will need env vars.
export const supabase =
  isValidUrl(supabaseUrl) && supabaseAnonKey && supabaseAnonKey.length > 20
    ? createClient(supabaseUrl.trim(), supabaseAnonKey)
    : null;

/** Use in API functions when supabase is null: return this so UI shows a message instead of crashing. */
export const SUPABASE_NOT_CONFIGURED = {
  message: 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env',
};
