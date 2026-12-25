import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { AuthGateway, AuthUser } from '../../auth/application/authGateway'
import { teamDetailsHref, teamPageHref } from '../../shared/presentation/teamRoutes'
import { Workspace } from '../../shared/presentation/Workspace'
import type { TeamInput, TeamsDashboard, TeamsGateway } from '../application/teamsGateway'
import { TeamEditor } from './TeamEditor'
import './teams.css'

const CoachEditor = lazy(() => import('./CoachEditor'))

export function TeamsScreen({ gateway, user, signOut }: {
  gateway: TeamsGateway
  user: AuthUser
  signOut: AuthGateway['signOut']
}) {
  const [dashboard, setDashboard] = useState<TeamsDashboard>()
  const [loadVersion, setLoadVersion] = useState(0)
  const [draft, setDraft] = useState<TeamInput | null>(null)
  const [creatingCoach, setCreatingCoach] = useState(false)
  const [notice, setNotice] = useState('')
  const editorTrigger = useRef<HTMLButtonElement>(null)
  const pageHeading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    let active = true
    void gateway.load(user.id).then((result) => {
      if (active) setDashboard(result)
    })
    return () => { active = false }
  }, [gateway, user.id, loadVersion])

  useEffect(() => { pageHeading.current?.focus() }, [])

  useEffect(() => {
    if (!draft && !creatingCoach && editorTrigger.current) {
      editorTrigger.current.focus()
      editorTrigger.current = null
    }
  }, [draft, creatingCoach])

  function reload() {
    setDashboard(undefined)
    setLoadVersion((version) => version + 1)
  }

  function openEditor(team: TeamInput, trigger: HTMLButtonElement) {
    editorTrigger.current = trigger
    setNotice('')
    setDraft(team)
  }

  function closeEditor() {
    setDraft(null)
  }

  const ready = dashboard?.status === 'ready' ? dashboard : undefined
  const isDirector = ready?.role === 'director'
  const teamLabel = ready?.role === 'coach' ? 'Mis equipos' : 'Equipos'
  const coachNames = new Map(ready?.coaches.map(({ id, name }) => [id, name]))

  return (
    <Workspace user={user} signOut={signOut} role={ready?.role}>
        <div className="workspace-heading">
          <h1 ref={pageHeading} tabIndex={-1}>{teamLabel}</h1>
          {isDirector && (
            <div className="teams-heading-actions">
              <button type="button" className="secondary-button" disabled={Boolean(draft) || creatingCoach}
                onClick={(event) => {
                  editorTrigger.current = event.currentTarget
                  setNotice('')
                  setCreatingCoach(true)
                }}>
                Registrar entrenador
              </button>
              <button type="button" className="primary-button" disabled={Boolean(draft) || creatingCoach}
                onClick={(event) => openEditor({ id: null, name: '', coachIds: [] }, event.currentTarget)}>
                Nuevo equipo
              </button>
            </div>
          )}
        </div>
        <div role="status" className="workspace-status">{notice}</div>
        {!dashboard && <p role="status" className="workspace-message">Cargando equipos…</p>}
        {dashboard?.status === 'setup-required' && (
          <section className="workspace-message">
            <h2>Configuración de equipos pendiente</h2>
            <p>La gestión de equipos estará disponible cuando el club termine de configurarla.</p>
            <button type="button" className="secondary-button" onClick={reload}>Volver a comprobar</button>
          </section>
        )}
        {dashboard?.status === 'unassigned' && (
          <section className="workspace-message">
            <h2>Acceso pendiente</h2>
            <p>Tu cuenta está activa. Pide al club que te asigne un perfil para acceder a los equipos.</p>
            <button type="button" className="secondary-button" onClick={reload}>Volver a comprobar</button>
          </section>
        )}
        {dashboard?.status === 'unavailable' && (
          <section className="workspace-message">
            <h2>No se han podido cargar los equipos</h2>
            <p role="alert">Comprueba tu conexión y vuelve a intentarlo.</p>
            <button type="button" className="secondary-button" onClick={reload}>Reintentar</button>
          </section>
        )}
        {ready && (
          <div className="workspace-content">
            {isDirector && creatingCoach && (
              <Suspense fallback={<p className="workspace-editor" role="status">Abriendo el formulario…</p>}>
                <CoachEditor gateway={gateway}
                  onCancel={() => setCreatingCoach(false)}
                  onSaved={() => {
                    editorTrigger.current = null
                    setCreatingCoach(false)
                    setNotice('Entrenador registrado. Edita un equipo para asignarlo.')
                    pageHeading.current?.focus()
                    reload()
                  }}
                />
              </Suspense>
            )}
            {isDirector && draft && (
              <TeamEditor
                key={draft.id ?? 'new'}
                team={draft}
                gateway={gateway}
                coaches={ready.coaches}
                onCancel={closeEditor}
                onSaved={() => {
                  setNotice(draft.id ? 'Cambios guardados.' : 'Equipo creado.')
                  editorTrigger.current = null
                  setDraft(null)
                  pageHeading.current?.focus()
                  reload()
                }}
              />
            )}
            {ready.teams.length === 0 ? (
              <section className="workspace-message">
                <h2>{isDirector ? 'Aún no hay equipos' : 'Aún no tienes equipos asignados'}</h2>
                <p>{isDirector
                  ? 'Usa Nuevo equipo para registrar el primero.'
                  : 'Tus equipos aparecerán aquí cuando te los asigne la dirección deportiva.'}</p>
              </section>
            ) : (
              <ul className="workspace-list" role="list" aria-label={teamLabel}>
                {ready.teams.map((team) => (
                  <li className="workspace-row teams-row" key={team.id}>
                    <div className="workspace-row-detail">
                      <h2><a className="team-name-link" href={teamDetailsHref(team.id)}>{team.name}</a></h2>
                      {isDirector && (
                        <p>{team.coachIds.map((id) => coachNames.get(id)).filter(Boolean).join(', ')
                          || 'Sin entrenadores asignados'}</p>
                      )}
                    </div>
                    <div className="workspace-row-actions teams-row-actions">
                      <a className="secondary-button" href={teamPageHref(team.id, 'plantilla')}
                        aria-label={`Plantilla de ${team.name}`}>
                        Plantilla
                      </a>
                      <a className="secondary-button" href={teamPageHref(team.id, 'entrenamientos')}
                        aria-label={`Entrenamientos de ${team.name}`}>
                        Entrenamientos
                      </a>
                      <a className="secondary-button" href={teamPageHref(team.id, 'partidos')}
                        aria-label={`Partidos de ${team.name}`}>
                        Partidos
                      </a>
                      {isDirector && (
                        <button type="button" className="secondary-button"
                          aria-label={`Editar ${team.name}`} disabled={Boolean(draft) || creatingCoach}
                          onClick={(event) => openEditor(team, event.currentTarget)}>
                          Editar
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
    </Workspace>
  )
}
