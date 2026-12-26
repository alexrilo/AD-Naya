import { useState } from 'react'
import type { FormEvent } from 'react'
import type { AttendanceEntry, AttendanceGateway, AttendanceSheet, AttendanceStatus } from '../application/attendanceGateway'
import { MAX_ATTENDANCE_NOTE_LENGTH, saveAttendance } from '../application/saveAttendance'

const errorMessages = {
  conflict: 'Otra persona guardó cambios en esta lista. Carga la versión guardada para seguir editando.',
  forbidden: 'Tu cuenta ya no puede guardar la asistencia de este entrenamiento.',
  unavailable: 'No se ha podido guardar la asistencia. Vuelve a intentarlo.',
  invalid: 'Revisa las notas y las observaciones antes de guardar.',
}

export function AttendanceForm({ sheet, gateway, onReload }: {
  sheet: AttendanceSheet
  gateway: AttendanceGateway
  onReload: () => void
}) {
  const [entries, setEntries] = useState(() => {
    const saved = new Map(sheet.entries.map((entry) => [entry.playerId, entry]))
    return sheet.players.map(({ id }): AttendanceEntry =>
      saved.get(id) ?? { playerId: id, status: 'pending', rating: null, note: '' })
  })
  const [revision, setRevision] = useState(sheet.revision)
  const [phase, setPhase] = useState<'idle' | 'edited' | 'saving' | 'saved' | keyof typeof errorMessages>('idle')
  const present = entries.filter(({ status }) => status === 'present').length
  const absent = entries.filter(({ status }) => status === 'absent').length
  const pending = entries.length - present - absent
  const counts = [
    `${present} ${present === 1 ? 'presente' : 'presentes'}`,
    `${absent} ${absent === 1 ? 'ausente' : 'ausentes'}`,
    `${pending} ${pending === 1 ? 'pendiente' : 'pendientes'}`,
  ].join(' · ')

  function change(index: number, entry: AttendanceEntry) {
    setEntries((current) => current.map((item, position) => position === index ? entry : item))
    if (phase !== 'conflict' && phase !== 'forbidden') setPhase('edited')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (phase !== 'edited' && phase !== 'unavailable' && phase !== 'invalid') return

    setPhase('saving')
    const result = await saveAttendance(gateway, { ...sheet, revision }, entries)
    if (result.status === 'saved') setRevision(result.revision)
    setPhase(result.status)
  }

  const error = phase in errorMessages ? errorMessages[phase as keyof typeof errorMessages] : ''
  const locked = phase === 'saving' || phase === 'conflict' || phase === 'forbidden'

  return (
    <form className="attendance-form" aria-label="Pase de lista" aria-busy={phase === 'saving'} onSubmit={submit}>
      <div className="attendance-summary">
        <p>{counts}</p>
        <p>La nota del 1 al 10 es opcional y solo se puede añadir a los presentes.</p>
      </div>
      {sheet.players.map((player, index) => {
        const entry = entries[index]
        return (
          <fieldset className="attendance-player" key={player.id} disabled={locked}>
            <legend>{player.name}{player.jerseyNumber !== null && <small> · Dorsal {player.jerseyNumber}</small>}
              {player.departed && <small> · Fuera de la plantilla</small>}</legend>
            <div className="attendance-fields">
              <div className="form-field">
                <label htmlFor={`attendance-status-${player.id}`}>Asistencia</label>
                <select id={`attendance-status-${player.id}`} value={entry.status} onChange={(event) => {
                  const status = event.target.value as AttendanceStatus
                  change(index, { ...entry, status, rating: status === 'present' ? entry.rating : null })
                }}>
                  <option value="pending">Pendiente</option>
                  <option value="present">Presente</option>
                  <option value="absent">Ausente</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor={`attendance-rating-${player.id}`}>Nota</label>
                <select id={`attendance-rating-${player.id}`} value={entry.rating ?? ''}
                  disabled={entry.status !== 'present'}
                  onChange={(event) => change(index, { ...entry, rating: event.target.value ? Number(event.target.value) : null })}>
                  <option value="">Sin nota</option>
                  {Array.from({ length: 10 }, (_, offset) => offset + 1).map((value) =>
                    <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
              <div className="form-field attendance-note">
                <label htmlFor={`attendance-note-${player.id}`}>Observación (opcional)</label>
                <textarea id={`attendance-note-${player.id}`} rows={1} value={entry.note}
                  maxLength={MAX_ATTENDANCE_NOTE_LENGTH}
                  onChange={(event) => change(index, { ...entry, note: event.target.value })} />
              </div>
            </div>
          </fieldset>
        )
      })}
      <div className="attendance-actions">
        <button type="submit" className="primary-button" disabled={locked || phase === 'idle' || phase === 'saved'}>
          {phase === 'saving' ? 'Guardando…' : 'Guardar asistencia'}
        </button>
        <p className="workspace-status" role="status">
          {phase === 'saved' && 'Asistencia guardada.'}
          {phase === 'edited' && 'Cambios sin guardar'}
        </p>
        {error && <p role="alert" className="form-error">{error}</p>}
        {phase === 'conflict' && (
          <button type="button" className="secondary-button" onClick={onReload}>Cargar versión guardada</button>
        )}
      </div>
    </form>
  )
}
