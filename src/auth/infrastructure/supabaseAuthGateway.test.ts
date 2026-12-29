import { expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseAuthGateway } from './supabaseAuthGateway'

it.each([
  ['password', 'google', false],
  ['oauth', 'github', false],
  ['oauth', 'google', true],
] as const)('restores a %s session with a %s identity only for Google OAuth', async (method, provider, allowed) => {
  const user = { id: '1', email: 'coach@example.test', identities: [{ provider }], app_metadata: {} }
  const auth = {
    onAuthStateChange: vi.fn().mockImplementation(listener => {
      listener('INITIAL_SESSION', { user, access_token: 'fixture' })
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    }),
    getClaims: vi.fn().mockResolvedValue({ data: { claims: { amr: [{ method }] } } }),
  }
  const gateway = createSupabaseAuthGateway(auth as unknown as SupabaseClient['auth'], 'https://example.test', 'fixture')
  const listener = vi.fn()
  const unsubscribe = gateway.watchUser(listener)
  await vi.waitFor(() => expect(listener).toHaveBeenCalledWith(allowed ? { id: user.id, email: user.email } : null))
  unsubscribe()
})
