import { createClient } from '@supabase/supabase-js';
import { createSafeSessionStorage } from '../utils/webviewCompat';

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://abjdtglcvqkabtgggcyx.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_TNL_EGh1IMWtEeAj1NdO7w_Wh4J961m';

export const MEDIA_BUCKET = 'mclm-media';
export const LIBRARY_BUCKET = 'library-files';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: createSafeSessionStorage(),
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
