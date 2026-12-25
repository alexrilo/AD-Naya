import { useEffect, useState } from 'react'
import type { AuthGateway, AuthUser } from '../../auth/application/authGateway'
import { teamPageHref } from '../../shared/presentation/teamRoutes'
import { Workspace } from '../../shared/presentation/Workspace'
import type { TacticsGateway } from '../application/tacticsGateway'
import { TacticalBoardEditor } from './TacticalBoardEditor'
import './tactics.css'

export default function TacticalBoardScreen({ teamId, exerciseId, user, signOut, gateway }: {
  teamId: string
  exerciseId: string
  user: AuthUser
  signOut: AuthGateway['signOut']
  gateway: TacticsGateway
}) {
  const [board, setBoard] = useState<Awaited<ReturnType<TacticsGateway['load']>>>()
  const [loadVersion, setLoadVersion] = useState(0)

  useEffect(() => {
    let active = true
    void gateway.load(teamId, exerciseId, user.id).then((result) => {
      if (active) setBoard(result)
    })
    return () => { active = false }
  }, [gateway, teamId, exerciseId, user.id, loadVersion])

  function reload() {
    setBoard(undefined)
    setLoadVersion((version) => version + 1)
  }

  const ready = board?.status === 'ready' ? board : undefined

  return (
    <Workspace user={user} signOut={signOut} role={ready?.role}>
      <a className="workspace-back" href={teamPageHref(teamId, 'entrenamientos')}>Volver a entrenamientos</a>
      {ready ? <TacticalBoardEditor userId={user.id} teamId={teamId} data={ready} gateway={gateway} /> : (
        <div className="workspace-heading"><h1>Pizarra táctica</h1></div>
      )}
      {!board && <p className="workspace-message" role="status">Cargando pizarra…</p>}
      {board?.status === 'not-found' && (
        <section className="workspace-message">
          <h2>Pizarra no disponible</h2>
          <p>Vuelve a entrenamientos para elegir un ejercicio al que tengas acceso.</p>
        </section>
      )}
      {board?.status === 'setup-required' && (
        <section className="workspace-message">
          <h2>Configuración de la pizarra pendiente</h2>
          <p>El campo estará disponible cuando el club termine de configurarlo.</p>
          <button type="button" className="secondary-button" onClick={reload}>Volver a comprobar</button>
        </section>
      )}
      {board?.status === 'unavailable' && (
        <section className="workspace-message">
          <h2>No se ha podido cargar la pizarra</h2>
          <p role="alert">Comprueba tu conexión y vuelve a intentarlo.</p>
          <button type="button" className="secondary-button" onClick={reload}>Reintentar</button>
        </section>
      )}
    </Workspace>
  )
}
