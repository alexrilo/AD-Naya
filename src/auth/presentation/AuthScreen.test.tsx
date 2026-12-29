import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AuthGateway, AuthUser } from '../application/authGateway'
import { AuthScreen } from './AuthScreen'
import { SignOutButton } from './SignOutButton'

const coach = { id: 'coach-1', email: 'entrenadora@example.test' }

function renderAuth() {
  let onUserChange: (user: AuthUser | null) => void = () => {}
  const unsubscribe = vi.fn()
  const gateway: AuthGateway = {
    signInWithGoogle: vi.fn(async () => null),
    watchUser: vi.fn((listener) => {
      onUserChange = listener
      return unsubscribe
    }),
    signIn: vi.fn(async () => {
      onUserChange(coach)
      return null
    }),
    signOut: vi.fn(async () => {
      onUserChange(null)
      return null
    }),
  }
  const view = render(<AuthScreen gateway={gateway} renderSignedIn={(user, signOut) => (
    <main>
      <h1>Sesión iniciada</h1>
      <p>{user.email}</p>
      <SignOutButton signOut={signOut} />
    </main>
  )} />)

  return {
    ...view,
    gateway,
    unsubscribe,
    restore: (user: AuthUser | null) => act(() => onUserChange(user)),
  }
}

afterEach(cleanup)

describe('club login', () => {
  it('lets the user try Google without entering a password and retry after an error', async () => {
    const user = userEvent.setup()
    const app = renderAuth()
    app.restore(null)
    vi.mocked(app.gateway.signInWithGoogle).mockResolvedValueOnce('not-configured')
    const google = screen.getByRole('button', { name: 'Continuar con Google' })
    await user.click(google)
    expect((await screen.findByRole('alert')).textContent).toContain('Google')
    expect(app.gateway.signIn).not.toHaveBeenCalled()
    await user.click(google)
    expect(app.gateway.signInWithGoogle).toHaveBeenCalledTimes(2)
    app.restore(coach)
    expect(screen.getByText(coach.email)).toBeTruthy()
  })

  it('shows loading and restores an existing session without showing the form', () => {
    const app = renderAuth()
    expect(screen.getByRole('status').textContent).toContain('Comprobando')
    expect(screen.queryByRole('heading', { name: 'Iniciar sesión' })).toBeNull()

    app.restore(coach)

    expect(screen.getByRole('heading', { name: 'Sesión iniciada' })).toBeTruthy()
    expect(screen.getByText(coach.email)).toBeTruthy()
    app.unmount()
    expect(app.unsubscribe).toHaveBeenCalledOnce()
  })

  it('signs in with a keyboard submission and returns to login after sign-out', async () => {
    const user = userEvent.setup()
    const app = renderAuth()
    app.restore(null)

    await user.type(screen.getByLabelText('Correo electrónico'), coach.email)
    await user.type(screen.getByLabelText('Contraseña'), 'clave de prueba{Enter}')

    expect(app.gateway.signIn).toHaveBeenCalledWith({
      email: coach.email,
      password: 'clave de prueba',
    })
    expect(await screen.findByRole('heading', { name: 'Sesión iniciada' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))

    expect(app.gateway.signOut).toHaveBeenCalledOnce()
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeTruthy()
    expect((screen.getByLabelText('Contraseña') as HTMLInputElement).value).toBe('')
  })

  it('shows errors and lets the user retry with the same email', async () => {
    const user = userEvent.setup()
    const app = renderAuth()
    const authenticate = vi.mocked(app.gateway.signIn)
    authenticate.mockResolvedValueOnce('invalid-credentials')
    app.restore(null)

    const email = screen.getByLabelText('Correo electrónico') as HTMLInputElement
    const password = screen.getByLabelText('Contraseña') as HTMLInputElement
    await user.type(email, coach.email)
    await user.type(password, 'incorrecta')
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))

    expect((await screen.findByRole('alert')).textContent).toContain('no son correctos')
    expect(email.value).toBe(coach.email)
    await user.clear(password)
    await user.type(password, 'clave de prueba{Enter}')

    expect(await screen.findByRole('heading', { name: 'Sesión iniciada' })).toBeTruthy()
  })

  it('toggles password visibility while retaining the typed password', async () => {
    const user = userEvent.setup()
    const app = renderAuth()
    app.restore(null)
    const password = screen.getByLabelText('Contraseña') as HTMLInputElement

    await user.type(password, 'clave de prueba')
    await user.click(screen.getByRole('button', { name: 'Mostrar contraseña' }))
    expect(password.type).toBe('text')
    expect(password.value).toBe('clave de prueba')
    await user.click(screen.getByRole('button', { name: 'Ocultar contraseña' }))
    expect(password.type).toBe('password')
  })
})
