import type { Database } from '../types/database'
import { supabase } from './supabase'

export type UserProfile = Database['public']['Tables']['profiles']['Row']
export type ProfileUpdate = Pick<Database['public']['Tables']['profiles']['Update'], 'full_name' | 'avatar_url'>

const wait = (milliseconds: number) => new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds))

export async function fetchProfileWithRetry(userId: string): Promise<UserProfile | null> {
  if (!supabase) return null
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
    if (data) return data
    if (error) return null
    if (attempt < 2) await wait(250)
  }
  return null
}
