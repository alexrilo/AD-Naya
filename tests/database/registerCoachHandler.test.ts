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

it('checks authentication and the director role before creating anything', async () => {
  const authorize = vi.fn().mockResolvedValueOnce('unauthenticated').mockResolvedValueOnce('forbidden')
  const createAccount = vi.fn()
  const handle = createRegisterCoachHandler({ authorize, createAccount })
  expect((await handle(request(null))).status).toBe(401)
  expect((await handle(request('invalid'))).status).toBe(401)
  expect((await handle(request('coach'))).status).toBe(403)
  expect(createAccount).not.toHaveBeenCalled()
})

it('normalizes inputs and only sends coach registration fields to the admin operation', async () => {
  const createAccount = vi.fn().mockResolvedValue('created')
  const handle = createRegisterCoachHandler({ authorize: vi.fn().mockResolvedValue({ directorId: 'director' }), createAccount })
  expect((await handle(request('director', { ...credentials, role: 'director' }))).status).toBe(201)
  expect(createAccount).toHaveBeenCalledWith('director', {
    name: 'Paula Martín', email: 'paula@example.test', password: credentials.password,
  })
  const invalid = await handle(request('director', { ...credentials, password: 'corta' }))
  expect(invalid.status).toBe(400)
  expect(await invalid.json()).toEqual({ code: 'invalid-password' })
  expect(createAccount).toHaveBeenCalledTimes(1)
})
