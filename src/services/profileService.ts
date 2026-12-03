import { supabase } from '../lib/supabase'
import { supabaseConfigError } from '../lib/supabaseConfig'

export async function testProfilesConnection(): Promise<{ rows: number }> {
  if (!supabase) {
    throw new Error(supabaseConfigError ?? 'Supabase is not configured.')
  }

  const { data, error } = await supabase.from('profiles').select('*').limit(1)
  if (error) {
    throw new Error(`Could not query profiles: ${error.message}`)
  }

  return { rows: data.length }
}
