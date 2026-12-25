import { useState } from 'react'
import type { AuthGateway } from '../application/authGateway'

export function SignOutButton({ signOut }: { signOut: AuthGateway['signOut'] }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)

  async function submit() {
    setError(false)
    setPending(true)
    const result = await signOut()
    setPending(false)
    setError(Boolean(result))
  }

  return (
    <div className="sign-out">
      <button className="secondary-button" type="button" disabled={pending} onClick={submit}>
        {pending ? 'Cerrando sesión…' : 'Cerrar sesión'}
      </button>
      {error && (
        <p className="form-error" role="alert">
          No se ha podido cerrar sesión. Vuelve a intentarlo.
        </p>
      )}
    </div>
  )
}
