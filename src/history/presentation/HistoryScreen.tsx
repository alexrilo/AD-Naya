import { useEffect, useRef, useState } from 'react'
import type { AuthGateway, AuthUser } from '../../auth/application/authGateway'
import { attendanceHref, teamPageHref } from '../../shared/presentation/teamRoutes'
import { Workspace } from '../../shared/presentation/Workspace'
import type { HistoryGateway, PlayerHistory } from '../application/historyGateway'
import { summarizeHistory } from '../application/summarizeHistory'
import './history.css'

const dateFormat = new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeZone: 'UTC' })
const ratingFormat = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 })
const attendanceLabels = { present: 'Presente', absent: 'Ausente', pending: 'Pendiente' }

function formatAverage(value: number | null) {
  return value === null ? 'Sin notas' : `${ratingFormat.format(value)}/10`
}

export default function HistoryScreen({ teamId, playerId, user, signOut, gateway }: {
  teamId: string
  playerId: string
  user: AuthUser
  signOut: AuthGateway['signOut']
  gateway: HistoryGateway
}) {
  const [result, setResult] = useState<PlayerHistory>()
  const [attempt, setAttempt] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => { heading.current?.focus() }, [])
  useEffect(() => {
    let active = true
    void gateway.load(teamId, playerId, user.id).then((response) => { if (active) setResult(response) })
    return () => { active = false }
  }, [gateway, teamId, playerId, user.id, attempt])

  function reload() {
    setResult(undefined)
    setAttempt((value) => value + 1)
  }

  const ready = result?.status === 'ready' ? result : undefined

  return (
    <Workspace user={user} signOut={signOut} role={ready?.role}>
      <a className="workspace-back" href={teamPageHref(teamId, 'plantilla')}>Volver a plantilla</a>
      <div className="workspace-heading">
        <div className="history-heading">
          <h1 ref={heading} tabIndex={-1}>{ready ? `Historial de ${ready.player.name}` : 'Historial del jugador'}</h1>
          {ready && <p>{ready.teamName}{ready.player.jerseyNumber !== null && ` · Dorsal ${ready.player.jerseyNumber}`}</p>}
        </div>
      </div>
      {!result && <p className="workspace-message" role="status">Cargando historial…</p>}
      {result?.status === 'not-found' && <p className="workspace-message">Historial no disponible para este jugador.</p>}
      {result?.status === 'setup-required' && <section className="workspace-message">
        <h2>Configuración del historial pendiente</h2>
        <p>El historial estará disponible cuando el club termine de configurar los entrenamientos y los partidos.</p>
        <button type="button" className="secondary-button" onClick={reload}>Volver a comprobar</button>
      </section>}
      {result?.status === 'unavailable' && <section className="workspace-message">
        <h2>No se ha podido cargar el historial</h2>
        <p role="alert">Comprueba tu conexión y vuelve a intentarlo.</p>
        <button type="button" className="secondary-button" onClick={reload}>Reintentar</button>
      </section>}
      {ready && <PlayerRecords teamId={teamId} data={ready} />}
    </Workspace>
  )
}

function PlayerRecords({ teamId, data }: { teamId: string; data: Extract<PlayerHistory, { status: 'ready' }> }) {
  const { matches, trainings } = data
  const summary = summarizeHistory(matches, trainings)
  const totals = [
    { label: 'Partidos jugados', value: summary.played },
    { label: 'Minutos', value: summary.minutes },
    { label: 'Goles', value: summary.goals },
    { label: 'Amarillas', value: summary.yellowCards },
    { label: 'Rojas', value: summary.redCards },
    { label: 'Valoración media', value: formatAverage(summary.matchAverage) },
  ]

  return (
    <>
      <section className="history-summary" aria-labelledby="history-totals">
        <h2 id="history-totals">Totales de partidos</h2>
        <dl className="history-totals">
          {totals.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      </section>
      <div className="history-sections">
        <section aria-labelledby="history-matches">
          <h2 id="history-matches">Partidos</h2>
          {matches.length === 0
            ? <p className="history-secondary">Aún no hay estadísticas de partidos para este jugador.</p>
            : <ul className="history-list" role="list">
                {matches.map((match) => (
                  <li key={match.id}>
                    <h3>{match.opponent}</h3>
                    <p className="history-secondary">
                      Jornada {match.round}
                      {match.teamGoals !== null && ` · AD Naya ${match.teamGoals}–${match.opponentGoals}`}
                    </p>
                    <p className="history-line">
                      {match.minutes} min · {match.goals} {match.goals === 1 ? 'gol' : 'goles'}
                      {' · '}{match.yellowCards} {match.yellowCards === 1 ? 'amarilla' : 'amarillas'}
                      {' · '}{match.redCards} {match.redCards === 1 ? 'roja' : 'rojas'}
                      {' · '}{match.rating === null ? 'Sin nota' : `Nota ${match.rating}/10`}
                    </p>
                    {match.note && <p className="history-note">{match.note}</p>}
                  </li>
                ))}
              </ul>}
        </section>
        <section aria-labelledby="history-trainings">
          <h2 id="history-trainings">Entrenamientos</h2>
          <p className="history-line">Valoración media · {formatAverage(summary.trainingAverage)}</p>
          {trainings.length === 0
            ? <p className="history-secondary">Aún no hay registros de asistencia para este jugador.</p>
            : <>
                <p className="history-secondary">
                  {summary.present} {summary.present === 1 ? 'presencia' : 'presencias'}
                  {' · '}{summary.absent} {summary.absent === 1 ? 'ausencia' : 'ausencias'}
                  {' · '}{summary.pending} {summary.pending === 1 ? 'pendiente' : 'pendientes'}
                </p>
                <ul className="history-list" role="list">
                  {trainings.map((training) => (
                    <li key={training.id}>
                      <h3><time dateTime={training.date}>{dateFormat.format(new Date(`${training.date}T00:00:00Z`))}</time></h3>
                      <p className="history-line">
                        {attendanceLabels[training.status]} · {training.rating === null ? 'Sin nota' : `Nota ${training.rating}/10`}
                      </p>
                      {training.note && <p className="history-note">{training.note}</p>}
                      <a className="workspace-back history-session-link" href={attendanceHref(teamId, training.id)}
                        aria-label={`Abrir asistencia del ${dateFormat.format(new Date(`${training.date}T00:00:00Z`))}`}>
                        Abrir asistencia
                      </a>
                    </li>
                  ))}
                </ul>
              </>}
        </section>
      </div>
    </>
  )
}
