import type { SupabaseClient } from '@supabase/supabase-js'
import type { AuthGateway } from '../application/authGateway'

const returnRoute = 'naya.login.route'

function googleReturnError(): AuthGateway['googleReturnError'] {
  const params = new URLSearchParams(location.search)
  const hash = new URLSearchParams(location.hash.slice(1))
  const error = params.get('error') ?? hash.get('error')
  if (!error) return
  sessionStorage.removeItem(returnRoute)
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
        if (location.hash.startsWith('#/equipos/')) sessionStorage.setItem(returnRoute, location.hash)
        else sessionStorage.removeItem(returnRoute)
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
      let revision = 0
      const { data: { subscription } } = auth.onAuthStateChange((_event, session) => {
        const current = ++revision
        const user = session?.user
        if (!session || !user?.email) return listener(null)
        const email = user.email
        // A linked Google identity alone does not tell us how an old session was opened.
        void auth.getClaims(session.access_token).then(({ data }) => {
          if (current !== revision) return
          const oauth = data?.claims.amr?.some(entry => (typeof entry === 'string' ? entry : entry.method) === 'oauth')
          const google = user.identities?.some(({ provider }) => provider === 'google')
            || user.app_metadata.providers?.includes('google')
          if (!oauth || !google) return listener(null)
          const route = sessionStorage.getItem(returnRoute)
          sessionStorage.removeItem(returnRoute)
          if (route?.startsWith('#/equipos/') && !location.hash) history.replaceState(null, '', route)
          listener({ id: user.id, email })
        }).catch(() => {
          if (current === revision) listener(null)
        })
      })

      return () => {
        revision++
        subscription.unsubscribe()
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
