import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { MAX_COACH_EMAIL_LENGTH, MAX_COACH_NAME_LENGTH, MIN_COACH_PASSWORD_LENGTH, registerCoach } from '../application/registerCoach'
import type { CoachCredentials, CoachRegistrationGateway, CoachRegistrationResult } from '../application/registerCoach'

const errorMessage: Record<Exclude<CoachRegistrationResult, 'created'>, string> = {
  'invalid-name': 'Introduce el nombre del entrenador.',
  'invalid-email': 'Introduce una dirección de correo válida.',
  'invalid-password': 'Usa al menos 12 caracteres. Si Supabase la rechaza, prueba una contraseña más fuerte o más corta.',
  'duplicate-email': 'Ya existe una cuenta con ese correo. Revisa el correo o busca al entrenador al editar un equipo.',
  'setup-required': 'El alta de entrenadores está pendiente de configurar en Supabase.',
  'google-disabled': 'El club aún no ha activado Google. Desmarca la opción para crear una cuenta con contraseña.',
  forbidden: 'Solo dirección deportiva puede registrar entrenadores.',
  unauthenticated: 'Vuelve a iniciar sesión para registrar al entrenador.',
  unavailable: 'No se ha podido confirmar el alta. Revisa la lista de entrenadores antes de volver a intentarlo.',
}

export default function CoachEditor({ gateway, onSaved, onCancel }: {
  gateway: CoachRegistrationGateway
  onSaved: () => void
  onCancel: () => void
}) {
  const [values, setValues] = useState({ name: '', email: '', password: '' })
  const [google, setGoogle] = useState(false)
  const [visible, setVisible] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<Exclude<CoachRegistrationResult, 'created'>>()
  const form = useRef<HTMLFormElement>(null)
  const name = useRef<HTMLInputElement>(null)
  const hasEmailError = error === 'invalid-email' || error === 'duplicate-email'

  useEffect(() => { name.current?.focus() }, [])
  useEffect(() => {
    if (error) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [error])

  function change(field: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setError(undefined)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    setError(undefined)
    setPending(true)
    const credentials: CoachCredentials = google ? { google, name: values.name, email: values.email } : values
    const result = await registerCoach(gateway, credentials)
    if (result === 'created') onSaved()
    else {
      setPending(false)
      setError(result)
    }
  }

  return (
    <form className="workspace-editor" ref={form} onSubmit={submit} noValidate aria-busy={pending}
      aria-labelledby="coach-editor-title">
      <h2 id="coach-editor-title">Registrar entrenador</h2>
      <fieldset className="workspace-editor-fields" disabled={pending}>
        <div className="form-field">
          <label htmlFor="coach-name">Nombre y apellidos</label>
          <input ref={name} id="coach-name" value={values.name} maxLength={MAX_COACH_NAME_LENGTH} required
            autoComplete="section-new-coach name" aria-invalid={error === 'invalid-name'}
            aria-describedby={error === 'invalid-name' ? 'coach-error' : undefined}
            onChange={(event) => change('name', event.target.value)} />
        </div>
        <div className="form-field">
          <label htmlFor="coach-email">Correo electrónico</label>
          <input id="coach-email" type="email" value={values.email} maxLength={MAX_COACH_EMAIL_LENGTH} required
            autoComplete="section-new-coach email" aria-invalid={hasEmailError}
            aria-describedby={hasEmailError ? 'coach-error' : undefined}
            onChange={(event) => change('email', event.target.value)} />
        </div>
        <label className="coach-choice">
          <input type="checkbox" checked={google} onChange={(event) => {
            setGoogle(event.target.checked)
            setVisible(false)
            change('password', '')
          }} />
          Acceso con Google
        </label>
        {google ? <p className="coach-password-help">El entrenador elegirá esta cuenta al pulsar «Continuar con Google». No necesita contraseña inicial.</p> : <>
          <div className="form-field">
            <label htmlFor="coach-password">Contraseña inicial</label>
            <input id="coach-password" type={visible ? 'text' : 'password'} value={values.password}
              autoComplete="section-new-coach new-password" spellCheck={false} minLength={MIN_COACH_PASSWORD_LENGTH}
              required aria-invalid={error === 'invalid-password'}
              aria-describedby={error === 'invalid-password' ? 'coach-password-help coach-error' : 'coach-password-help'}
              onChange={(event) => change('password', event.target.value)} />
            <p className="coach-password-help" id="coach-password-help">Usa al menos 12 caracteres. La cuenta podrá entrar con este correo y contraseña.</p>
          </div>
          <label className="coach-choice">
            <input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} />
            Mostrar contraseña
          </label>
        </>}
      </fieldset>
      {error && <p className="form-error" id="coach-error" role="alert">{errorMessage[error]}</p>}
      <div className="workspace-editor-actions">
        <button type="submit" className="primary-button" disabled={pending}>{pending ? 'Creando…' : 'Crear cuenta'}</button>
        <button type="button" className="secondary-button" disabled={pending} onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  )
}
