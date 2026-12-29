import type { SupabaseClient } from '@supabase/supabase-js'
import type { AuthGateway } from '../application/authGateway'

function googleReturnError(): AuthGateway['googleReturnError'] {
  const params = new URLSearchParams(location.search)
  const hash = new URLSearchParams(location.hash.slice(1))
  const error = params.get('error') ?? hash.get('error')
  if (!error) return
  const code = params.get('error_code') ?? hash.get('error_code')
  history.replaceState(null, '', location.pathname)
  if (code === 'signup_disabled') return 'signup_disabled'
  return error === 'access_denied' ? 'access_denied' : 'unavailable'
}

export function createSupabaseAuthGateway(auth: SupabaseClient['auth'], url: string, key: string): AuthGateway {
  return {
    googleReturnError: googleReturnError(),
    async signInWithGoogle() {
      try {
        const settings = await fetch(new URL('/auth/v1/settings', url), {
          headers: { apikey: key }, cache: 'no-store', signal: AbortSignal.timeout(10000),
        })
        if (!settings.ok) return 'unavailable'
        if (!(await settings.json()).external?.google) return 'not-configured'
        const { error } = await auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: window.location.origin + '/', queryParams: { prompt: 'select_account' } },
        })
        return error ? 'unavailable' : null
      } catch {
        return 'unavailable'
      }
    },

    watchUser(listener) {
      const { data: { subscription } } = auth.onAuthStateChange((_event, session) => {
        const user = session?.user
        listener(user?.email ? { id: user.id, email: user.email } : null)
      })

      return () => subscription.unsubscribe()
    },

    async signIn(credentials) {
      try {
        const { data, error } = await auth.signInWithPassword(credentials)

        if (error?.code === 'invalid_credentials' || error?.code === 'email_not_confirmed') {
          return 'invalid-credentials'
        }
        if (error?.status === 429) return 'rate-limited'

        return data.session ? null : 'unavailable'
      } catch {
        return 'unavailable'
      }
    },

    async signOut() {
      try {
        const { error } = await auth.signOut({ scope: 'local' })
        return error ? 'unavailable' : null
      } catch {
        return 'unavailable'
      }
    },
  }
}
