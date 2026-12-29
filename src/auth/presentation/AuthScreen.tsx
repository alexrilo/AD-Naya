import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode, RefObject } from 'react'
import { ClubBrand } from '../../shared/presentation/ClubBrand'
import googleIcon from '../../assets/google.svg'
import type { AuthGateway, AuthUser } from '../application/authGateway'
import { signIn } from '../application/signIn'
import type { SignInError } from '../application/signIn'

const googleMessages = {
  'not-configured': 'El club aún no ha activado Google. Puedes entrar con tu contraseña.',
  signup_disabled: 'El club no ha registrado esta cuenta. Elige otra o consulta con dirección deportiva.',
  access_denied: 'Se ha cancelado el acceso con Google. Puedes elegir otra cuenta.',
  unavailable: 'No se ha podido iniciar sesión con Google. Vuelve a intentarlo.',
}

const signInMessage: Record<SignInError, string> = {
  'invalid-email': 'Introduce un correo electrónico válido.',
  'missing-password': 'Introduce tu contraseña.',
  'invalid-credentials': 'El correo o la contraseña no son correctos.',
  'rate-limited': 'Hay demasiados intentos. Espera un momento y vuelve a probar.',
  unavailable: 'No se ha podido iniciar sesión. Comprueba tu conexión y vuelve a intentarlo.',
}

export function AuthScreen({ gateway, renderSignedIn }: {
  gateway: AuthGateway | null
  renderSignedIn: (user: AuthUser, signOut: AuthGateway['signOut']) => ReactNode
}) {
  const [user, setUser] = useState<AuthUser | null>()
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => gateway?.watchUser(setUser), [gateway])

  const signedIn = Boolean(user)
  useEffect(() => {
    heading.current?.focus()
  }, [signedIn])

  if (gateway && user) return renderSignedIn(user, () => gateway.signOut())

  let content
  if (!gateway) {
    content = (
      <>
        <h1>Acceso no disponible</h1>
        <p>La conexión con Supabase requiere configuración.</p>
      </>
    )
  } else if (user === undefined) {
    content = (
      <div role="status" className="auth-loading">
        <h1>Comprobando sesión</h1>
        <div className="loading-line" aria-hidden="true" />
      </div>
    )
  } else {
    content = <SignInForm gateway={gateway} heading={heading} />
  }

  return (
    <div className="auth-layout">
      <div className="auth-column">
        <header><ClubBrand /></header>
        <main className="auth-main">
          <section className="auth-panel">{content}</section>
        </main>
        <footer className="auth-footer">
          <a href="/informacion">Sobre AD Naya</a>
          <a href="/privacidad">Política de privacidad</a>
        </footer>
      </div>
      <div className="pitch-panel" aria-hidden="true" />
    </div>
  )
}

type HeadingRef = RefObject<HTMLHeadingElement | null>

function SignInForm({ gateway, heading }: { gateway: AuthGateway; heading: HeadingRef }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [pending, setPending] = useState(false)
  const [googlePending, setGooglePending] = useState(false)
  const [googleError, setGoogleError] = useState<keyof typeof googleMessages | undefined>(gateway.googleReturnError)
  const [error, setError] = useState<SignInError | null>(null)
  const emailField = useRef<HTMLInputElement>(null)
  const passwordField = useRef<HTMLInputElement>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || googlePending) return

    setError(null)
    setGoogleError(undefined)
    setPending(true)
    const result = await signIn(gateway, { email, password })
    setPending(false)
    setError(result)

    if (result === 'invalid-email') emailField.current?.focus()
    if (result === 'missing-password') passwordField.current?.focus()
  }

  return (
    <>
      <h1 tabIndex={-1} ref={heading}>Iniciar sesión</h1>
      <p>Usa el correo que registró el club.</p>
      <button className="google-login" type="button" disabled={pending || googlePending} onClick={async () => {
        setError(null)
        setGoogleError(undefined)
        setGooglePending(true)
        const result = await gateway.signInWithGoogle()
        setGooglePending(false)
        if (result) setGoogleError(result)
      }}>
        <img src={googleIcon} alt="" width="20" height="20" />
        {googlePending ? 'Abriendo Google…' : 'Continuar con Google'}
      </button>
      {googleError && <p className="form-error" role="alert">{googleMessages[googleError]}</p>}
      <div className="login-divider">o con contraseña</div>
      <form className="auth-form" onSubmit={submit} noValidate aria-busy={pending}>
        <div className="form-field">
          <label htmlFor="email">Correo electrónico</label>
          <input
            ref={emailField}
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="nombre@club.es"
            value={email}
            aria-invalid={error === 'invalid-email'}
            aria-describedby={error === 'invalid-email' ? 'auth-error' : undefined}
            onChange={(event) => {
              setEmail(event.target.value)
              setError(null)
            }}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="password">Contraseña</label>
          <div className="password-field">
            <input
              ref={passwordField}
              id="password"
              name="password"
              type={visible ? 'text' : 'password'}
              autoComplete="current-password"
              autoCapitalize="none"
              spellCheck={false}
              value={password}
              aria-invalid={error === 'missing-password'}
              aria-describedby={error === 'missing-password' ? 'auth-error' : undefined}
              onChange={(event) => {
                setPassword(event.target.value)
                setError(null)
              }}
              required
            />
            <button
              type="button"
              className="password-toggle"
              aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              aria-controls="password"
              onClick={() => setVisible(!visible)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
                <circle cx="12" cy="12" r="2.5" />
                {visible && <path d="m3 3 18 18" />}
              </svg>
            </button>
          </div>
        </div>
        {error && <p className="form-error" id="auth-error" role="alert">{signInMessage[error]}</p>}
        <button className="primary-button" type="submit" disabled={pending || googlePending}>
          {pending ? 'Iniciando sesión…' : 'Iniciar sesión'}
        </button>
      </form>
    </>
  )
}
