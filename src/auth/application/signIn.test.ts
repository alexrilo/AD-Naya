import { describe, expect, it, vi } from 'vitest'
import { signIn } from './signIn'

describe('signIn', () => {
  it('trims the email and preserves the exact password', async () => {
    const authenticate = vi.fn().mockResolvedValue(null)

    await expect(signIn({ signIn: authenticate }, {
      email: '  entrenador@example.test  ',
      password: ' una contraseña ',
    })).resolves.toBeNull()
    expect(authenticate).toHaveBeenCalledWith({
      email: 'entrenador@example.test',
      password: ' una contraseña ',
    })
  })

  it.each([
    [{ email: 'entrenador', password: 'clave' }, 'invalid-email'],
    [{ email: 'entrenador@example.test', password: '' }, 'missing-password'],
  ])('rejects invalid input without calling the gateway', async (credentials, error) => {
    const authenticate = vi.fn()

    await expect(signIn({ signIn: authenticate }, credentials)).resolves.toBe(error)
    expect(authenticate).not.toHaveBeenCalled()
  })

  it('returns the gateway error', async () => {
    const authenticate = vi.fn().mockResolvedValue('invalid-credentials')

    await expect(signIn({ signIn: authenticate }, {
      email: 'entrenador@example.test',
      password: 'incorrecta',
    })).resolves.toBe('invalid-credentials')
  })
})
