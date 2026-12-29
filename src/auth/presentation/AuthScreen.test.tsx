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
    expect(screen.queryByLabelText('Correo electrónico')).toBeNull()
    expect(screen.queryByText(/contraseña/i)).toBeNull()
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

  it('returns to Google as the only option after signing out', async () => {
    const user = userEvent.setup()
    const app = renderAuth()
    app.restore(coach)
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(app.gateway.signOut).toHaveBeenCalledOnce()
    expect(screen.getAllByRole('button')).toEqual([screen.getByRole('button', { name: 'Continuar con Google' })])
    expect(screen.queryByRole('textbox')).toBeNull()
  })
})
