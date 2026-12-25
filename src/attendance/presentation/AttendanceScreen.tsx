import { useEffect, useRef, useState } from 'react'
import type { AuthGateway, AuthUser } from '../../auth/application/authGateway'
import { teamPageHref } from '../../shared/presentation/teamRoutes'
import { Workspace } from '../../shared/presentation/Workspace'
import type { AttendanceGateway, AttendanceLoadResult } from '../application/attendanceGateway'
import { AttendanceForm } from './AttendanceForm'
import './attendance.css'

const dateFormat = new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeZone: 'UTC' })

export default function AttendanceScreen({ teamId, planId, user, signOut, gateway }: {
  teamId: string
  planId: string
  user: AuthUser
  signOut: AuthGateway['signOut']
  gateway: AttendanceGateway
}) {
  const [result, setResult] = useState<AttendanceLoadResult>()
  const [attempt, setAttempt] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)

  function reload() {
    setResult(undefined)
    setAttempt((value) => value + 1)
  }

  useEffect(() => { heading.current?.focus() }, [])

  useEffect(() => {
    let active = true
    void gateway.load(teamId, planId, user.id).then((response) => {
      if (active) setResult(response)
    })
    return () => { active = false }
  }, [gateway, teamId, planId, user.id, attempt])

  const sheet = result?.status === 'ready' ? result.sheet : undefined

  return (
    <Workspace user={user} signOut={signOut} role={sheet?.role}>
      <a className="workspace-back" href={teamPageHref(teamId, 'entrenamientos')}>Volver a entrenamientos</a>
      <div className="workspace-heading">
        <div className="attendance-heading">
          <h1 ref={heading} tabIndex={-1}>Asistencia al entrenamiento</h1>
          {sheet && <p>{sheet.teamName} · <time dateTime={sheet.date}>{dateFormat.format(new Date(`${sheet.date}T00:00:00Z`))}</time></p>}
        </div>
      </div>
      {!result && <p role="status" className="workspace-message">Cargando la lista…</p>}
      {result?.status === 'not-found' && <p className="workspace-message">Asistencia no disponible para este entrenamiento.</p>}
      {result?.status === 'setup-required' && (
        <section className="workspace-message">
          <h2>Configuración de asistencia pendiente</h2>
          <p>La lista estará disponible cuando el club termine de configurarla.</p>
          <button type="button" className="secondary-button" onClick={reload}>Volver a comprobar</button>
        </section>
      )}
      {result?.status === 'unavailable' && (
        <section className="workspace-message">
          <h2>No se ha podido cargar la lista</h2>
          <p role="alert">Comprueba tu conexión y vuelve a intentarlo.</p>
          <button type="button" className="secondary-button" onClick={reload}>Reintentar</button>
        </section>
      )}
      {sheet && (sheet.players.length > 0
        ? <AttendanceForm sheet={sheet} gateway={gateway} onReload={reload} />
        : <section className="workspace-message">
            <h2>El equipo aún no tiene jugadores</h2>
            <a className="workspace-back" href={teamPageHref(teamId, 'plantilla')}>Ir a la plantilla</a>
          </section>)}
    </Workspace>
  )
}
