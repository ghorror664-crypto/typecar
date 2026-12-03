import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'
import { isSupabaseConfigured, publishableKey, supabaseUrl } from './supabaseConfig'

export const supabase = isSupabaseConfigured
  ? createClient<Database>(supabaseUrl, publishableKey, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
      },
    })
  : null
