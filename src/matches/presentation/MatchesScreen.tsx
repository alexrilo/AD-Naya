import { useEffect, useRef, useState } from 'react'
import type { AuthGateway, AuthUser } from '../../auth/application/authGateway'
import type { RosterGateway } from '../../rosters/application/rosterGateway'
import { teamsHref } from '../../shared/presentation/teamRoutes'
import { Workspace } from '../../shared/presentation/Workspace'
import type { MatchDetails, MatchesGateway, TeamMatches } from '../application/matchesGateway'
import { MatchEditor } from './MatchEditor'
import './matches.css'

export default function MatchesScreen({ teamId, user, signOut, gateway, rosterGateway }: {
  teamId: string
  user: AuthUser
  signOut: AuthGateway['signOut']
  gateway: MatchesGateway
  rosterGateway: Pick<RosterGateway, 'save'>
}) {
  const [result, setResult] = useState<TeamMatches>()
  const [attempt, setAttempt] = useState(0)
  const [editor, setEditor] = useState<MatchDetails | 'loading'>()
  const [notice, setNotice] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const editingRequest = useRef(0)

  useEffect(() => { heading.current?.focus() }, [])
  useEffect(() => {
    let active = true
    void gateway.load(teamId, user.id).then((response) => { if (active) setResult(response) })
    return () => { active = false }
  }, [gateway, teamId, user.id, attempt])
  useEffect(() => () => { editingRequest.current++ }, [])

  const ready = result?.status === 'ready' ? result : undefined

  function reload() {
    setResult(undefined)
    setAttempt((value) => value + 1)
  }

  async function openMatch(matchId: string) {
    if (!ready) return
    const request = ++editingRequest.current
    setNotice('')
    setEditor('loading')
    const response = await gateway.loadMatch(teamId, matchId, ready.players)
    if (request === editingRequest.current) setEditor(response)
  }

  function closeEditor() {
    editingRequest.current++
    setEditor(undefined)
    heading.current?.focus()
    reload()
  }

  return (
    <Workspace user={user} signOut={signOut} role={ready?.role}>
      <a className="workspace-back" href={teamsHref}>Volver a equipos</a>
      <div className="workspace-heading" data-editor-open={editor ? '' : undefined}>
        <h1 ref={heading} tabIndex={-1}>{ready ? `Partidos de ${ready.teamName}` : 'Partidos'}</h1>
        {ready && !editor && <button type="button" className="primary-button" onClick={() => {
          setNotice('')
          setEditor({ status: 'ready', roster: ready.players, match: {
            id: crypto.randomUUID(), revision: 0, round: 0, opponent: '', teamGoals: null, opponentGoals: null, players: [],
          } })
        }}>Nuevo partido</button>}
      </div>
      <div className="workspace-status" role="status">{notice}</div>
      {!result && <p className="workspace-message" role="status">Cargando partidos…</p>}
      {result?.status === 'not-found' && <p className="workspace-message">Partidos no disponibles para este equipo.</p>}
      {result?.status === 'setup-required' && <section className="workspace-message">
        <h2>Configuración de partidos pendiente</h2>
        <p>Los partidos estarán disponibles cuando el club termine de configurarlos.</p>
        <button type="button" className="secondary-button" onClick={reload}>Volver a comprobar</button>
      </section>}
      {result?.status === 'unavailable' && <section className="workspace-message">
        <h2>No se han podido cargar los partidos</h2>
        <button type="button" className="secondary-button" onClick={reload}>Reintentar</button>
      </section>}
      {editor === 'loading' && <p className="workspace-message" role="status">Abriendo el partido…</p>}
      {editor && editor !== 'loading' && editor.status !== 'ready' && <section className="workspace-message">
        <p role="alert">{editor.status === 'not-found' ? 'Este partido ya no está disponible.' : 'No se ha podido abrir el partido.'}</p>
        <button type="button" className="secondary-button" onClick={closeEditor}>Volver a la lista</button>
      </section>}
      {ready && editor && editor !== 'loading' && editor.status === 'ready' && (
        <MatchEditor teamId={teamId} draft={editor.match} initialRoster={editor.roster} gateway={gateway}
          rosterGateway={rosterGateway}
          onCancel={closeEditor} onSaved={() => { setNotice('Partido guardado.'); closeEditor() }} />
      )}
      {ready && !editor && (ready.matches.length > 0
        ? <ul className="workspace-list" role="list" aria-label="Partidos guardados">
            {ready.matches.map((match) => (
              <li className="workspace-row" key={match.id}>
                <div className="workspace-row-detail">
                  <h2>{match.opponent}</h2>
                  <p>
                    Jornada {match.round} · {match.teamGoals === null ? 'Sin resultado' : `AD Naya ${match.teamGoals}–${match.opponentGoals}`}
                  </p>
                </div>
                <button type="button" className="secondary-button" onClick={() => { void openMatch(match.id) }}
                  aria-label={`Abrir partido contra ${match.opponent}, jornada ${match.round}`}>Abrir ficha</button>
              </li>
            ))}
          </ul>
        : <section className="workspace-message">
            <h2>Aún no hay partidos guardados</h2>
            <p>Pulsa Nuevo partido para registrar el primero.</p>
          </section>)}
    </Workspace>
  )
}
