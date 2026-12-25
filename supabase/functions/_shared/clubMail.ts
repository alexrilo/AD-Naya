import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { exchange, revoke, type Account } from './google.ts'

const url = Deno.env.get('SUPABASE_URL')!
const keys = Deno.env.get('SUPABASE_SECRET_KEYS')
const service = (keys ? JSON.parse(keys).default : undefined) ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
export const db = createClient(url, service, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
})
export const app = Deno.env.get('GMAIL_APP_URL')?.trim().replace(/\/$/, '')
export const config = {
  clientId: Deno.env.get('GMAIL_CLIENT_ID')?.trim() ?? '',
  secret: Deno.env.get('GMAIL_CLIENT_SECRET')?.trim() ?? '',
  redirect: url + '/functions/v1/gmail-callback',
}

export async function identity(token: string) {
  const { data: { user }, error } = await db.auth.getUser(token)
  if (error && (error.status ?? 500) >= 500) throw new Error('Auth unavailable')
  if (error || !user) return null
  const { data } = await db.from('club_profiles').select('role').eq('id', user.id).maybeSingle().throwOnError()
  return { id: user.id, director: data?.role === 'director' }
}

export const store = {
  async director(token: string) {
    const actor = await identity(token)
    return actor?.director ? actor.id : null
  },
  async read(): Promise<Account | null> {
    const { data } = await db.rpc('club_gmail_read').throwOnError()
    return data
  },
  async write(account: Account | null) {
    await db.rpc('club_gmail_write', { account }).throwOnError()
  },
  async start(id: string, director_id: string, origin: string, verifier: string) {
    await db.from('gmail_pending').delete().lt('expires_at', new Date().toISOString()).throwOnError()
    await db.from('gmail_pending').insert({ id, director_id, origin, verifier }).throwOnError()
  },
  async consume(id: string, director: string, origin: string) {
    const { data } = await db.from('gmail_pending').delete().eq('id', id).eq('director_id', director)
      .eq('origin', origin).gt('expires_at', new Date().toISOString()).select('verifier').maybeSingle().throwOnError()
    return data?.verifier ?? null
  },
  async history(playerId: string) {
    const { data } = await db.from('gmail_notices').select('created_at,status').eq('player_id', playerId)
      .order('created_at', { ascending: false }).limit(10).throwOnError()
    return data
  },
  connect: exchange,
  revoke,
}
