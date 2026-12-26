import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { RosterGateway } from '../../rosters/application/rosterGateway'
import type { RosterPlayer } from '../../shared/application/tacticalBoard'
import type { MatchDraft, MatchesGateway, MatchPlayerStats } from '../application/matchesGateway'
import { applyReportDetails, applyReportStats } from '../application/matchReport'
import { emptyMatchStats, MAX_MATCH_NOTE_LENGTH, MAX_MATCH_NUMBER, MAX_OPPONENT_LENGTH,
  saveMatch, sumPlayerGoals, validMatchOpponent, validMatchRound, validMatchScore } from '../application/saveMatch'

const errorMessages = {
  'invalid-match': 'Introduce una jornada válida y el nombre del rival.',
  'invalid-player': 'Revisa los valores de la ficha de cada jugador.',
  'invalid-score': 'Introduce los goles del equipo y del rival.',
  'goals-mismatch': 'Los goles de los jugadores deben sumar los goles del equipo en el marcador.',
  conflict: 'El partido ya se guardó o cambió mientras lo editabas. Vuelve a la lista para abrir la versión guardada.',
  forbidden: 'Tu cuenta no tiene acceso para guardar este partido.',
  unavailable: 'No se ha podido guardar el partido. Vuelve a intentarlo.',
}

const counters = [
  { field: 'minutes', label: 'Minutos', max: MAX_MATCH_NUMBER },
  { field: 'goals', label: 'Goles', max: MAX_MATCH_NUMBER },
  { field: 'yellowCards', label: 'Amarillas', max: 2 },
  { field: 'redCards', label: 'Rojas', max: 1 },
] as const

const ReportImport = lazy(() => import('./ReportImport'))

export function MatchEditor({ teamId, draft, initialRoster, gateway, rosterGateway, onCancel, onSaved }: {
  teamId: string
  draft: MatchDraft
  initialRoster: RosterPlayer[]
  gateway: MatchesGateway
  rosterGateway: Pick<RosterGateway, 'save'>
  onCancel: () => void
  onSaved: () => void
}) {
  const [matchFields, setMatchFields] = useState({
    round: draft.round, opponent: draft.opponent, teamGoals: draft.teamGoals, opponentGoals: draft.opponentGoals,
  })
  const { round, opponent, teamGoals, opponentGoals } = matchFields
  const [roster, setRoster] = useState(initialRoster)
  const [players, setPlayers] = useState(() => {
    const saved = new Map(draft.players.map((line) => [line.playerId, line]))
    return initialRoster.map(({ id }) => saved.get(id) ?? emptyMatchStats(id))
  })
  const [saving, setSaving] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [importApplied, setImportApplied] = useState(false)
  const [error, setError] = useState<keyof typeof errorMessages>()
  const form = useRef<HTMLFormElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const invalidRound = error === 'invalid-match' && !validMatchRound(round)
  const invalidOpponent = error === 'invalid-match' && !validMatchOpponent(opponent)
  const invalidTeamGoals = error === 'invalid-score' && !validMatchScore(teamGoals)
  const invalidOpponentGoals = error === 'invalid-score' && !validMatchScore(opponentGoals)
  const locked = saving || error === 'conflict' || error === 'forbidden'
  const playerGoals = sumPlayerGoals(players)

  useEffect(() => { heading.current?.focus() }, [])
  useEffect(() => {
    if (error === 'invalid-match' || error === 'invalid-score' || error === 'goals-mismatch') {
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    }
  }, [error])

  function changePlayer(index: number, next: MatchPlayerStats) {
    if (next.minutes === 0 && players[index].minutes > 0) next = { ...next, goals: 0, rating: null }
    setPlayers((current) => current.map((item, position) => position === index ? next : item))
    setError(undefined)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (locked || importOpen) return
    setSaving(true)
    setError(undefined)
    const result = await saveMatch(gateway, teamId, roster.map(({ id }) => id), {
      ...draft, round, opponent, teamGoals, opponentGoals, players,
    })
    if (result === 'saved') onSaved()
    else {
      setSaving(false)
      setError(result)
    }
  }

  return (
    <form className="match-editor" ref={form} onSubmit={submit} aria-labelledby="match-editor-title" aria-busy={saving}>
      <h2 id="match-editor-title" ref={heading} tabIndex={-1}>{draft.revision ? 'Ficha del partido' : 'Nuevo partido'}</h2>
      <fieldset className="match-meta" disabled={locked}>
        <div className="form-field">
          <label htmlFor="match-round">Jornada</label>
          <input id="match-round" type="number" inputMode="numeric" min={1} max={MAX_MATCH_NUMBER}
            required value={round || ''} aria-invalid={invalidRound} aria-describedby={invalidRound ? 'match-error' : undefined}
            onChange={(event) => {
              const round = Number(event.target.value)
              setMatchFields((current) => ({ ...current, round }))
              setError(undefined)
            }} />
        </div>
        <div className="form-field">
          <label htmlFor="match-opponent">Rival</label>
          <input id="match-opponent" autoComplete="off" maxLength={MAX_OPPONENT_LENGTH} required
            value={opponent} aria-invalid={invalidOpponent} aria-describedby={invalidOpponent ? 'match-error' : undefined}
            onChange={(event) => {
              const opponent = event.target.value
              setMatchFields((current) => ({ ...current, opponent }))
              setError(undefined)
            }} />
        </div>
        <div className="form-field">
          <label htmlFor="match-team-goals">Goles del equipo</label>
          <input id="match-team-goals" type="number" inputMode="numeric" min={0} max={MAX_MATCH_NUMBER}
            required value={teamGoals ?? ''} aria-invalid={invalidTeamGoals || error === 'goals-mismatch'}
            aria-describedby={invalidTeamGoals || error === 'goals-mismatch' ? 'match-goal-count match-error' : 'match-goal-count'}
            onChange={(event) => {
              const teamGoals = event.target.value === '' ? null : event.target.valueAsNumber
              setMatchFields((current) => ({ ...current, teamGoals }))
              setError(undefined)
            }} />
        </div>
        <div className="form-field">
          <label htmlFor="match-opponent-goals">Goles del rival</label>
          <input id="match-opponent-goals" type="number" inputMode="numeric" min={0} max={MAX_MATCH_NUMBER}
            required value={opponentGoals ?? ''} aria-invalid={invalidOpponentGoals}
            aria-describedby={invalidOpponentGoals ? 'match-error' : undefined}
            onChange={(event) => {
              const opponentGoals = event.target.value === '' ? null : event.target.valueAsNumber
              setMatchFields((current) => ({ ...current, opponentGoals }))
              setError(undefined)
            }} />
        </div>
      </fieldset>
      {!importOpen && (
        <button type="button" className="secondary-button match-import-trigger" disabled={locked}
          onClick={() => { setImportApplied(false); setImportOpen(true) }}>Importar acta</button>
      )}
      {importOpen && (
        <Suspense fallback={<p role="status">Abriendo la importación…</p>}>
          <ReportImport teamId={teamId} roster={roster.filter((player) => !player.departed)} rosterGateway={rosterGateway}
            disabled={locked} onClose={() => setImportOpen(false)}
            onPlayerAdded={({ id, firstName, lastName, jerseyNumber }) => {
              setRoster((current) => [...current, { id, name: `${firstName} ${lastName}`, jerseyNumber }])
              setPlayers((current) => [...current, emptyMatchStats(id)])
            }}
            onApply={(rows, details) => {
              setMatchFields((current) => applyReportDetails(current, details))
              setPlayers((current) => applyReportStats(current, rows))
              setError(undefined)
              setImportApplied(true)
              setImportOpen(false)
            }} />
        </Suspense>
      )}
      {importApplied && (
        <p className="workspace-status" role="status">
          Datos del acta añadidos a la ficha. Revisa los minutos y el marcador antes de guardar.
        </p>
      )}
      <h3>Estadísticas por jugador</h3>
      <p id="match-goal-count" className="match-goal-count" role="status">
        {teamGoals === null
          ? `${playerGoals} ${playerGoals === 1 ? 'gol anotado' : 'goles anotados'} en las fichas`
          : `${playerGoals} de ${teamGoals} goles del equipo anotados en las fichas`}
      </p>
      {roster.length > 0
        ? <p className="match-hint">Deja en 0 los minutos de quien no haya jugado. Si ha jugado, puedes ponerle una nota del 1 al 10.</p>
        : <p className="match-hint">El equipo aún no tiene jugadores. Puedes añadirlos desde la plantilla o al importar un acta.</p>}
      {roster.map((player, index) => {
        const stats = players[index]
        return (
          <fieldset className="match-player" key={player.id} disabled={locked}>
            <legend>{player.name}{player.jerseyNumber !== null && <small> · Dorsal {player.jerseyNumber}</small>}
              {player.departed && <small> · Fuera de la plantilla</small>}</legend>
            <div className="match-stats">
              {counters.map(({ field, label, max }) => {
                const id = `${player.id}-${field}`
                return (
                  <div className="form-field" key={field}>
                    <label htmlFor={id}>{label}</label>
                    <input id={id} type="number" inputMode="numeric" min={0} max={max} placeholder="0"
                      disabled={field === 'goals' && stats.minutes <= 0} value={stats[field] || ''}
                      onChange={(event) => changePlayer(index, { ...stats, [field]: Number(event.target.value) })} />
                  </div>
                )
              })}
              <div className="form-field">
                <label htmlFor={`${player.id}-rating`}>Nota</label>
                <select id={`${player.id}-rating`} disabled={stats.minutes <= 0} value={stats.rating ?? ''}
                  onChange={(event) => changePlayer(index, { ...stats, rating: event.target.value ? Number(event.target.value) : null })}>
                  <option value="">Sin nota</option>
                  {Array.from({ length: 10 }, (_, offset) => offset + 1).map((value) =>
                    <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
              <div className="form-field match-note">
                <label htmlFor={`${player.id}-note`}>Observación (opcional)</label>
                <textarea id={`${player.id}-note`} rows={1} value={stats.note} maxLength={MAX_MATCH_NOTE_LENGTH}
                  onChange={(event) => changePlayer(index, { ...stats, note: event.target.value })} />
              </div>
            </div>
          </fieldset>
        )
      })}
      <div className="match-actions workspace-editor-actions">
        {error && <p className="form-error" id="match-error" role="alert">{errorMessages[error]}</p>}
        <button type="submit" className="primary-button" disabled={locked || importOpen}>{saving ? 'Guardando…' : 'Guardar partido'}</button>
        <button type="button" className="secondary-button" disabled={saving} onClick={onCancel}>
          {error === 'conflict' ? 'Volver a la lista' : 'Cancelar'}
        </button>
      </div>
    </form>
  )
}
