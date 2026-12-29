// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { createRegisterCoachHandler } from '../../supabase/functions/register-coach/handler'

const credentials = { name: '  Paula Martín  ', email: ' PAULA@example.test ', password: 'Larga-clave-única' }
function request(token: string | null, body: unknown = credentials) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {}
  return new Request('https://project.example.test/functions/v1/register-coach', {
    method: 'POST', headers, body: JSON.stringify(body),
  })
}

it('does not create a passwordless coach if Google is disabled', async () => {
  const createAccount = vi.fn()
  const handle = createRegisterCoachHandler({
    authorize: async () => ({ directorId: 'director' }), googleEnabled: async () => false, createAccount,
  })
  const response = await handle(request('director', { ...credentials, google: true }))
  expect(await response.json()).toEqual({ code: 'google-disabled' })
  expect(createAccount).not.toHaveBeenCalled()
})

it('allows a director to register a Google coach without a password but never choose a role', async () => {
  const createAccount = vi.fn().mockResolvedValue('created')
  const handle = createRegisterCoachHandler({ authorize: async () => ({ directorId: 'director' }), googleEnabled: async () => true, createAccount })
  const coach = { name: 'Paula Martín', email: 'paula@example.test', google: true }
  expect((await handle(request('director', { ...coach, role: 'director', password: 'ignored' }))).status).toBe(201)
  expect(createAccount).toHaveBeenCalledWith('director', coach)
  expect((await handle(request('director', { ...coach, google: false }))).status).toBe(400)
})

it('checks authentication and the director role before creating anything', async () => {
  const authorize = vi.fn().mockResolvedValueOnce('unauthenticated').mockResolvedValueOnce('forbidden')
  const createAccount = vi.fn()
  const handle = createRegisterCoachHandler({ authorize, createAccount, googleEnabled: vi.fn() })
  expect((await handle(request(null))).status).toBe(401)
  expect((await handle(request('invalid'))).status).toBe(401)
  expect((await handle(request('coach'))).status).toBe(403)
  expect(createAccount).not.toHaveBeenCalled()
})

it('normalizes inputs and only sends coach registration fields to the admin operation', async () => {
  const createAccount = vi.fn().mockResolvedValue('created')
  const handle = createRegisterCoachHandler({ authorize: vi.fn().mockResolvedValue({ directorId: 'director' }), createAccount, googleEnabled: vi.fn() })
  expect((await handle(request('director', { ...credentials, role: 'director' }))).status).toBe(201)
  expect(createAccount).toHaveBeenCalledWith('director', {
    name: 'Paula Martín', email: 'paula@example.test', password: credentials.password,
  })
  const invalid = await handle(request('director', { ...credentials, password: 'corta' }))
  expect(invalid.status).toBe(400)
  expect(await invalid.json()).toEqual({ code: 'invalid-password' })
  expect(createAccount).toHaveBeenCalledTimes(1)
})
