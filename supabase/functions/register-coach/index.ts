import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { createRegisterCoachHandler } from './handler.ts'

function readKey(dictionary: string, legacyName: string) {
  const keys = Deno.env.get(dictionary)
  return (keys ? JSON.parse(keys).default : undefined) ?? Deno.env.get(legacyName) ?? ''
}

const url = Deno.env.get('SUPABASE_URL') ?? ''
const publishableKey = readKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY')
const secretKey = readKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')
const auth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }

Deno.serve(createRegisterCoachHandler({
  async authorize(token) {
    if (!url || !publishableKey) return 'unavailable'
    const client = createClient(url, publishableKey, {
      auth, global: { headers: { Authorization: `Bearer ${token}` } },
    })
    const { data: { user }, error } = await client.auth.getUser(token)
    if (error && (error.status ?? 500) >= 500) return 'unavailable'
    if (!user || error) return 'unauthenticated'

    const profile = await client.from('club_profiles').select('role').eq('id', user.id).maybeSingle()
    if (profile.error) return 'unavailable'
    return profile.data?.role === 'director' ? { directorId: user.id } : 'forbidden'
  },

  async createAccount(directorId, { name, email, password }) {
    if (!secretKey) return 'setup-required'
    const admin = createClient(url, secretKey, { auth })
    const readiness = await admin.rpc('coach_registration_ready')
    if (readiness.error || readiness.data !== true) return 'setup-required'

    const { data, error } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
      app_metadata: { naya_coach: { name, registered_by: directorId } },
    })
    if (error?.code === 'email_exists' || error?.code === 'user_already_exists') return 'duplicate-email'
    if (error?.code === 'weak_password') return 'invalid-password'
    if (error?.code === 'email_address_invalid') return 'invalid-email'
    return !error && data.user ? 'created' : 'unavailable'
  },
}))
