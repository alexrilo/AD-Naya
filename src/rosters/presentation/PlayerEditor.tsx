import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { Player, PlayerInput, RosterGateway } from '../application/rosterGateway'
import { MAX_PLAYER_EMAIL_LENGTH, MAX_PLAYER_NAME_LENGTH, savePlayer } from '../application/savePlayer'
import type { SavePlayerError } from '../application/savePlayer'
import './roster.css'

const errorMessage: Record<SavePlayerError, string> = {
  'invalid-first-name': 'Introduce un nombre de hasta 100 caracteres.',
  'invalid-last-name': 'Introduce los apellidos con un máximo de 100 caracteres.',
  'invalid-jersey-number': 'Introduce un dorsal de hasta tres cifras.',
  'invalid-medical-date': 'Introduce una fecha de caducidad válida o deja el campo vacío.',
  'invalid-email': 'Introduce un correo válido, como nombre@ejemplo.es, o deja el campo vacío.',
  forbidden: 'Tu cuenta no tiene permiso para guardar este jugador. Vuelve a Equipos para comprobar tus asignaciones.',
  unavailable: 'No se ha podido guardar el jugador. Vuelve a intentarlo.',
}

export function PlayerEditor({ player, gateway, onCancel, onSaved, title, description, manageMedical = false }: {
  player: PlayerInput
  gateway: Pick<RosterGateway, 'save'>
  onCancel: () => void
  onSaved: (player: Player) => void
  manageMedical?: boolean
  title?: string
  description?: string
}) {
  const [firstName, setFirstName] = useState(player.firstName)
  const [lastName, setLastName] = useState(player.lastName)
  const [jerseyNumber, setJerseyNumber] = useState(player.jerseyNumber ?? '')
  const [email, setEmail] = useState(player.email ?? '')
  const [expiresOn, setExpiresOn] = useState(player.medicalExpiresOn ?? '')
  const expiryInput = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<SavePlayerError | null>(null)
  const firstNameInput = useRef<HTMLInputElement>(null)
  const lastNameInput = useRef<HTMLInputElement>(null)
  const emailInput = useRef<HTMLInputElement>(null)
  const jerseyNumberInput = useRef<HTMLInputElement>(null)

  useEffect(() => { firstNameInput.current?.focus() }, [])

  useEffect(() => {
    if (error === 'invalid-medical-date') expiryInput.current?.focus()
    if (error === 'invalid-email') emailInput.current?.focus()
    if (error === 'invalid-first-name') firstNameInput.current?.focus()
    if (error === 'invalid-last-name') lastNameInput.current?.focus()
    if (error === 'invalid-jersey-number') jerseyNumberInput.current?.focus()
  }, [error])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    if (manageMedical && expiryInput.current?.validity.badInput) {
      setError('invalid-medical-date')
      return
    }
    setError(null)
    setPending(true)
    const result = await savePlayer(gateway, {
      id: player.id, teamId: player.teamId, firstName, lastName, jerseyNumber, email,
      ...(manageMedical && { medicalExpiresOn: expiresOn }),
    })
    setPending(false)

    if (typeof result === 'string') setError(result)
    else onSaved(result)
  }

  return (
    <form className="workspace-editor" aria-labelledby="player-editor-title" onSubmit={submit}
      noValidate aria-busy={pending}>
      <h2 id="player-editor-title">{title ?? (player.id ? 'Editar jugador' : 'Añadir jugador')}</h2>
      {description && <p id="player-editor-description">{description}</p>}
      <fieldset className="workspace-editor-fields" disabled={pending}>
        <div className="form-field">
          <label htmlFor="player-first-name">Nombre</label>
          <input
            ref={firstNameInput} id="player-first-name" name="firstName" value={firstName}
            autoComplete="off" autoCapitalize="words" maxLength={MAX_PLAYER_NAME_LENGTH} required
            aria-invalid={error === 'invalid-first-name'}
            aria-describedby={error === 'invalid-first-name' ? 'player-save-error' : undefined}
            onChange={(event) => {
              setFirstName(event.target.value)
              setError(null)
            }}
          />
        </div>
        <div className="form-field">
          <label htmlFor="player-last-name">Apellidos</label>
          <input
            ref={lastNameInput} id="player-last-name" name="lastName" value={lastName}
            autoComplete="off" autoCapitalize="words" maxLength={MAX_PLAYER_NAME_LENGTH} required
            aria-invalid={error === 'invalid-last-name'}
            aria-describedby={error === 'invalid-last-name' ? 'player-save-error' : undefined}
            onChange={(event) => {
              setLastName(event.target.value)
              setError(null)
            }}
          />
        </div>
        <div className="form-field roster-jersey-field">
          <label htmlFor="player-jersey-number">Dorsal (opcional)</label>
          <input
            ref={jerseyNumberInput} id="player-jersey-number" name="jerseyNumber" value={jerseyNumber}
            type="text" inputMode="numeric" autoComplete="off"
            aria-invalid={error === 'invalid-jersey-number'}
            aria-describedby={error === 'invalid-jersey-number' ? 'player-save-error' : undefined}
            onChange={(event) => {
              setJerseyNumber(event.target.value)
              setError(null)
            }}
          />
        </div>
        <div className="form-field">
          <label htmlFor="player-email">Correo electrónico (opcional)</label>
          <input
            ref={emailInput} id="player-email" name="email" type="email" value={email}
            inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false}
            maxLength={MAX_PLAYER_EMAIL_LENGTH}
            aria-invalid={error === 'invalid-email'}
            aria-describedby={error === 'invalid-email' ? 'player-save-error' : undefined}
            onChange={(event) => {
              setEmail(event.target.value)
              setError(null)
            }}
          />
        </div>
        {manageMedical && (
          <div className="form-field roster-medical-field">
            <label htmlFor="player-medical-date">Caducidad del reconocimiento médico (opcional)</label>
            <input ref={expiryInput} type="date" id="player-medical-date" value={expiresOn}
              min="0001-01-01" max="9999-12-31"
              aria-invalid={error === 'invalid-medical-date'}
              aria-describedby={error === 'invalid-medical-date' ? 'player-save-error' : 'medical-visibility'}
              onChange={(event) => {
                setExpiresOn(event.target.value)
                setError(null)
              }} />
            <small id="medical-visibility">Solo visible para dirección deportiva.</small>
            {expiresOn && <button className="secondary-button" type="button" onClick={() => {
              setExpiresOn('')
              setError(null)
              expiryInput.current?.focus()
            }}>Quitar fecha</button>}
          </div>
        )}
      </fieldset>
      {error && <p id="player-save-error" className="form-error" role="alert">{errorMessage[error]}</p>}
      <div className="workspace-editor-actions">
        <button className="primary-button" type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Guardar jugador'}
        </button>
        <button className="secondary-button" type="button" disabled={pending} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
