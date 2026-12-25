import { useEffect, useRef, useState } from 'react'
import type { AuthGateway, AuthUser } from '../../auth/application/authGateway'
import { playerHistoryHref, teamPageHref, teamsHref } from '../../shared/presentation/teamRoutes'
import { Workspace } from '../../shared/presentation/Workspace'
import type { TeamDetails, TeamDetailsGateway } from '../application/teamDetailsGateway'
import './team-details.css'

export default function TeamDetailsScreen({ teamId, user, signOut, gateway }: {
  teamId: string
  user: AuthUser
  signOut: AuthGateway['signOut']
  gateway: TeamDetailsGateway
}) {
  const [details, setDetails] = useState<TeamDetails>()
  const [attempt, setAttempt] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => { heading.current?.focus() }, [])
  useEffect(() => {
    let active = true
    void gateway.load(teamId, user.id).then((result) => { if (active) setDetails(result) })
    return () => { active = false }
  }, [gateway, teamId, user.id, attempt])

  function reload() {
    setDetails(undefined)
    setAttempt((value) => value + 1)
  }

  const ready = details?.status === 'ready' ? details : undefined

  return (
    <Workspace user={user} signOut={signOut} role={ready?.role}>
      <a className="workspace-back" href={teamsHref}>Volver a equipos</a>
      <div className="workspace-heading">
        <h1 ref={heading} tabIndex={-1}>{ready?.team.name ?? 'Ficha del equipo'}</h1>
      </div>
      {!details && <p className="workspace-message" role="status">Cargando ficha…</p>}
      {details?.status === 'not-found' && <p className="workspace-message">Ficha de equipo no disponible.</p>}
      {details?.status === 'setup-required' && <section className="workspace-message">
        <h2>Configuración de la ficha pendiente</h2>
        <p>La ficha estará disponible cuando el club termine de configurarla.</p>
        <button type="button" className="secondary-button" onClick={reload}>Volver a comprobar</button>
      </section>}
      {details?.status === 'unavailable' && <section className="workspace-message">
        <h2>No se ha podido cargar la ficha</h2>
        <p role="alert">Comprueba tu conexión y vuelve a intentarlo.</p>
        <button type="button" className="secondary-button" onClick={reload}>Reintentar</button>
      </section>}
      {ready && <>
        <nav className="team-details-nav" aria-label="Gestión del equipo">
          <a className="secondary-button" href={teamPageHref(teamId, 'plantilla')}>Gestionar plantilla</a>
          <a className="secondary-button" href={teamPageHref(teamId, 'entrenamientos')}>Entrenamientos</a>
          <a className="secondary-button" href={teamPageHref(teamId, 'partidos')}>Partidos</a>
        </nav>
        <div className="team-details-grid">
          <section aria-labelledby="team-details-coaches">
            <h2 id="team-details-coaches">Entrenadores asignados</h2>
            {ready.coaches.length === 0
              ? <p className="team-details-empty">Este equipo aún no tiene entrenadores asignados.</p>
              : <ul className="workspace-list" role="list">
                  {ready.coaches.map(({ id, name }) => <li className="team-coach-row" key={id}>{name}</li>)}
                </ul>}
          </section>
          <section aria-labelledby="team-details-roster">
            <h2 id="team-details-roster">Plantilla</h2>
            {ready.players.length === 0
              ? <p className="team-details-empty">Este equipo aún no tiene jugadores.</p>
              : <ul className="workspace-list" role="list">
                  {ready.players.map(({ id, firstName, lastName, jerseyNumber, email }) => (
                    <li className="workspace-row" key={id}>
                      <div className="workspace-row-detail">
                        <h3>{firstName} {lastName}</h3>
                        {jerseyNumber !== null && <p>Dorsal {jerseyNumber}</p>}
                        {email && <p>{email}</p>}
                      </div>
                      <a className="secondary-button" href={playerHistoryHref(teamId, id)}
                        aria-label={`Historial de ${firstName} ${lastName}`}>Historial</a>
                    </li>
                  ))}
                </ul>}
          </section>
        </div>
      </>}
    </Workspace>
  )
}
