import type { SupabaseClient } from '@supabase/supabase-js'
import type { AuthGateway } from '../application/authGateway'

export function createSupabaseAuthGateway(auth: SupabaseClient['auth']): AuthGateway {
  return {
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
