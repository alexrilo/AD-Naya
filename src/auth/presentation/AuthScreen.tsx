import { useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { ClubBrand } from '../../shared/presentation/ClubBrand'
import googleIcon from '../../assets/google.svg'
import type { AuthGateway, AuthUser } from '../application/authGateway'

const googleMessages = {
  'not-configured': 'El acceso con Google no está disponible. Contacta con dirección deportiva.',
  signup_disabled: 'El club no ha registrado esta cuenta. Elige otra o consulta con dirección deportiva.',
  access_denied: 'Se ha cancelado el acceso con Google. Puedes elegir otra cuenta.',
  unavailable: 'No se ha podido iniciar sesión con Google. Vuelve a intentarlo.',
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
    content = <GoogleSignIn gateway={gateway} heading={heading} />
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

function GoogleSignIn({ gateway, heading }: { gateway: AuthGateway; heading: HeadingRef }) {
  const [googlePending, setGooglePending] = useState(false)
  const [googleError, setGoogleError] = useState<keyof typeof googleMessages | undefined>(gateway.googleReturnError)

  return (
    <>
      <h1 tabIndex={-1} ref={heading}>Iniciar sesión</h1>
      <p>Elige la cuenta de Google que registró el club.</p>
      <button className="google-login" type="button" disabled={googlePending} onClick={async () => {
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
    </>
  )
}
