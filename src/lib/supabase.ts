import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && key)
if (!isSupabaseConfigured && import.meta.env.DEV) {
  console.warn('Supabase не настроен: добавьте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в .env.')
}
export const supabase: SupabaseClient<Database> | null = isSupabaseConfigured
  ? createClient<Database>(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null

export type SupabaseHealth = { configured: boolean; reachable: boolean; message: string }

export async function checkSupabaseHealth(): Promise<SupabaseHealth> {
  if (!supabase) return { configured: false, reachable: false, message: 'Supabase не настроен: добавьте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в .env.' }
  const { error } = await supabase.auth.getSession()
  if (error) return { configured: true, reachable: false, message: 'Не удалось связаться с Supabase Auth.' }
  return { configured: true, reachable: true, message: 'Supabase client готов к работе.' }
}
