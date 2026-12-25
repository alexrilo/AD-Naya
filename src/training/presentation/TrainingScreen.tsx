import { useEffect, useRef, useState } from 'react'
import type { AuthGateway, AuthUser } from '../../auth/application/authGateway'
import { attendanceHref, tacticalBoardHref, teamsHref } from '../../shared/presentation/teamRoutes'
import { Workspace } from '../../shared/presentation/Workspace'
import type { TeamTrainingPlans, TrainingGateway, TrainingPlanInput } from '../application/trainingGateway'
import { PrintExercises } from '../../tactics/presentation/PrintExercises'
import { TrainingEditor } from './TrainingEditor'
import './training.css'

const dateFormat = new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeZone: 'UTC' })

export function TrainingScreen({ teamId, gateway, user, signOut }: {
  teamId: string
  gateway: TrainingGateway
  user: AuthUser
  signOut: AuthGateway['signOut']
}) {
  const [training, setTraining] = useState<TeamTrainingPlans>()
  const [loadVersion, setLoadVersion] = useState(0)
  const [draft, setDraft] = useState<TrainingPlanInput | null>(null)
  const [notice, setNotice] = useState('')
  const pageHeading = useRef<HTMLHeadingElement>(null)
  const editorTrigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let active = true
    void gateway.load(teamId, user.id).then((result) => {
      if (active) setTraining(result)
    })
    return () => { active = false }
  }, [gateway, teamId, user.id, loadVersion])

  useEffect(() => { pageHeading.current?.focus() }, [])

  useEffect(() => {
    if (!draft && editorTrigger.current) {
      editorTrigger.current.focus()
      editorTrigger.current = null
    }
  }, [draft])

  function reload() {
    setTraining(undefined)
    setLoadVersion((version) => version + 1)
  }

  function openEditor(plan: TrainingPlanInput, trigger: HTMLButtonElement) {
    editorTrigger.current = trigger
    setNotice('')
    setDraft(plan)
  }

  const ready = training?.status === 'ready' ? training : undefined

  return (
    <Workspace user={user} signOut={signOut} role={ready?.role}>
      <a className="workspace-back" href={teamsHref}>Volver a equipos</a>
      <div className="workspace-heading" data-editor-open={draft ? '' : undefined}>
        <h1 ref={pageHeading} tabIndex={-1}>{ready ? `Entrenamientos de ${ready.team.name}` : 'Entrenamientos'}</h1>
        {ready && (
          <button type="button" className="primary-button" disabled={Boolean(draft)}
            onClick={(event) => openEditor({
              id: null, revision: null, teamId, date: '', exercises: [],
            }, event.currentTarget)}>
            Nuevo plan
          </button>
        )}
      </div>
      <div role="status" className="workspace-status">{notice}</div>
      {!training && <p role="status" className="workspace-message">Cargando entrenamientos…</p>}
      {training?.status === 'not-found' && (
        <section className="workspace-message">
          <h2>Entrenamientos no disponibles</h2>
          <p>Vuelve a Equipos para abrir los entrenamientos de un equipo al que tengas acceso.</p>
        </section>
      )}
      {training?.status === 'setup-required' && (
        <section className="workspace-message">
          <h2>Configuración de entrenamientos pendiente</h2>
          <p>Los planes estarán disponibles cuando el club termine de configurarlos.</p>
          <button type="button" className="secondary-button" onClick={reload}>Volver a comprobar</button>
        </section>
      )}
      {training?.status === 'unavailable' && (
        <section className="workspace-message">
          <h2>No se han podido cargar los entrenamientos</h2>
          <p role="alert">Comprueba tu conexión y vuelve a intentarlo.</p>
          <button type="button" className="secondary-button" onClick={reload}>Reintentar</button>
        </section>
      )}
      {ready && (
        <div className="workspace-content">
          {draft && (
            <TrainingEditor
              key={draft.id ?? 'new'}
              plan={draft} userId={user.id}
              players={ready.players}
              gateway={gateway}
              onCancel={() => setDraft(null)}
              onSaved={() => {
                setNotice(draft.id ? 'Cambios guardados.' : 'Plan guardado.')
                editorTrigger.current = null
                setDraft(null)
                pageHeading.current?.focus()
                reload()
              }}
            />
          )}
          {ready.plans.length === 0 && !draft && (
            <section className="workspace-message">
              <h2>Aún no hay planes guardados</h2>
              <p>Pulsa Nuevo plan para preparar el primer entrenamiento.</p>
            </section>
          )}
          {ready.plans.length > 0 && (
            <ul className="workspace-list" role="list" aria-label="Planes guardados">
              {ready.plans.map((plan) => {
                const formattedDate = dateFormat.format(new Date(`${plan.date}T00:00:00Z`))
                const count = plan.exercises.length

                return (
                  <li className="workspace-row training-plan" key={plan.id}>
                    <div className="workspace-row-detail">
                      <h2><time dateTime={plan.date}>{formattedDate}</time></h2>
                      <p>
                        {count === 1 ? '1 ejercicio' : `${count} ejercicios`}
                        {plan.createdBy === user.id && ' · Creado por ti'}
                      </p>
                      {count > 0 && (
                        <details className="training-details">
                          <summary>
                            <span className="training-show-exercises">Ver ejercicios</span>
                            <span className="training-hide-exercises">Ocultar ejercicios</span>
                          </summary>
                          <ol>
                            {plan.exercises.map((exercise) => (
                              <li key={exercise.id}>
                                <strong>{exercise.name}</strong>
                                {exercise.description && <p>{exercise.description}</p>}
                                <a className="workspace-back training-board-link"
                                  href={tacticalBoardHref(teamId, exercise.id)}
                                  aria-label={`Pizarra de ${exercise.name}`}>
                                  Abrir pizarra
                                </a>
                              </li>
                            ))}
                          </ol>
                          {!draft && <PrintExercises team={ready.team.name} date={formattedDate}
                            players={ready.players} exercises={plan.exercises} />}
                        </details>
                      )}
                    </div>
                    <div className="workspace-row-actions">
                      {!draft && <a className="secondary-button" href={attendanceHref(teamId, plan.id)}
                        aria-label={`Asistencia del ${formattedDate}`}>Asistencia</a>}
                      <button type="button" className="secondary-button"
                        aria-label={`Editar el plan del ${formattedDate}`} disabled={Boolean(draft)}
                        onClick={(event) => openEditor({
                          id: plan.id, revision: plan.revision, teamId, date: plan.date, exercises: plan.exercises,
                        }, event.currentTarget)}>
                        Editar
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </Workspace>
  )
}
