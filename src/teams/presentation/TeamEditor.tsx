import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { MAX_TEAM_NAME_LENGTH, saveTeam } from '../application/saveTeam'
import type { SaveTeamError } from '../application/saveTeam'
import type { Coach, TeamInput, TeamsGateway } from '../application/teamsGateway'

const errorMessage: Record<SaveTeamError, string> = {
  'invalid-name': 'Introduce un nombre de equipo de hasta 80 caracteres.',
  'duplicate-name': 'Ya existe un equipo con ese nombre. Elige otro.',
  'invalid-coach': 'Un entrenador seleccionado ya no está disponible. Recarga la página para ver la lista actual.',
  forbidden: 'Tu cuenta no tiene permiso para guardar este equipo.',
  unavailable: 'No se ha podido guardar el equipo. Vuelve a intentarlo.',
}

export function TeamEditor({ team, coaches, gateway, onCancel, onSaved }: {
  team: TeamInput
  coaches: Coach[]
  gateway: TeamsGateway
  onCancel: () => void
  onSaved: () => void
}) {
  const [name, setName] = useState(team.name)
  const [coachIds, setCoachIds] = useState(team.coachIds)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<SaveTeamError | null>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const nameError = error === 'invalid-name' || error === 'duplicate-name'

  useEffect(() => { nameInput.current?.focus() }, [nameError])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    setError(null)
    setPending(true)
    const result = await saveTeam(gateway, { id: team.id, name, coachIds })
    setPending(false)

    if (result) setError(result)
    else onSaved()
  }

  return (
    <form className="workspace-editor" aria-labelledby="team-editor-title" onSubmit={submit}
      noValidate aria-busy={pending}>
      <h2 id="team-editor-title">{team.id ? 'Editar equipo' : 'Nuevo equipo'}</h2>
      <fieldset className="workspace-editor-fields" disabled={pending}>
        <div className="form-field">
          <label htmlFor="team-name">Nombre del equipo</label>
          <input
            ref={nameInput} id="team-name" name="name" value={name}
            autoComplete="off" maxLength={MAX_TEAM_NAME_LENGTH} required
            aria-invalid={nameError}
            aria-describedby={nameError ? 'team-save-error' : undefined}
            onChange={(event) => {
              setName(event.target.value)
              setError(null)
            }}
          />
        </div>
        <fieldset className="coach-options">
          <legend>Entrenadores</legend>
          {coaches.length === 0 && <p>Todavía no hay entrenadores registrados.</p>}
          {coaches.map((coach) => (
            <label key={coach.id} className="coach-choice">
              <input
                type="checkbox" checked={coachIds.includes(coach.id)}
                onChange={(event) => {
                  const checked = event.target.checked
                  setCoachIds((selected) => checked
                    ? [...selected, coach.id]
                    : selected.filter((id) => id !== coach.id))
                  setError(null)
                }}
              />
              {coach.name}
            </label>
          ))}
        </fieldset>
      </fieldset>
      {error && <p id="team-save-error" className="form-error" role="alert">{errorMessage[error]}</p>}
      <div className="workspace-editor-actions">
        <button className="primary-button" type="submit" disabled={pending}>
          {pending ? 'Guardando…' : 'Guardar equipo'}
        </button>
        <button className="secondary-button" type="button" disabled={pending} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
