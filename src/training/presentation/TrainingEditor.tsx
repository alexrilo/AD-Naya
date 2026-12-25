import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useLocalDraft } from '../../shared/presentation/useLocalDraft'
import type { FormEvent } from 'react'
import {
  MAX_EXERCISE_DESCRIPTION_LENGTH, MAX_EXERCISE_NAME_LENGTH, saveTrainingPlan,
} from '../application/saveTrainingPlan'
import type { SaveTrainingError } from '../application/saveTrainingPlan'
import type { ExerciseInput, TrainingGateway, TrainingPlanInput } from '../application/trainingGateway'
import type { RosterPlayer, TacticalBoard } from '../../shared/application/tacticalBoard'

const errorMessage: Record<SaveTrainingError, string> = {
  'invalid-date': 'Introduce una fecha de entrenamiento válida.',
  'invalid-exercise': 'Introduce un nombre para cada ejercicio y revisa la longitud de las descripciones.',
  conflict: 'Alguien guardó cambios en este plan. Recarga la página y vuelve a abrirlo.',
  forbidden: 'Tu cuenta no tiene permiso para guardar este entrenamiento.',
  unavailable: 'No se ha podido guardar el plan. Vuelve a intentarlo.',
}

const BoardDesigner = lazy(() => import('../../tactics/presentation/BoardDesigner'))

export function TrainingEditor({ plan, players, userId, gateway, onCancel, onSaved }: {
  userId: string
  plan: TrainingPlanInput
  players: RosterPlayer[]
  gateway: TrainingGateway
  onCancel: () => void
  onSaved: () => void
}) {
  const [original] = useState(() => ({
    date: plan.date, exercises: plan.exercises.map((exercise, key) => ({ ...exercise, key })),
  }))
  const draft = useLocalDraft([userId, plan.teamId, 'plan', plan.id ?? 'new'].join(':'), plan.revision, original)
  const { date, exercises } = draft.value
  const draftStatus = draft.failed ? 'Sin copia local. Guarda antes de salir.'
    : draft.value === original ? 'Borrador local' : 'Borrador guardado en este dispositivo'
  function setExercises(update: (items: typeof exercises) => typeof exercises) {
    draft.setValue((current) => ({ ...current, exercises: update(current.exercises) }))
  }
  const [openBoards, setOpenBoards] = useState<Set<number>>(() => new Set())
  const [pendingBoards, setPendingBoards] = useState<Set<number>>(() => new Set())
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<SaveTrainingError | null>(null)
  const form = useRef<HTMLFormElement>(null)
  const dateInput = useRef<HTMLInputElement>(null)
  const addExerciseButton = useRef<HTMLButtonElement>(null)
  const nextExerciseKey = useRef(Math.max(-1, ...exercises.map(({ key }) => key)) + 1)
  const newExerciseFocus = useRef<number | null>(null)

  useEffect(() => { dateInput.current?.focus() }, [])

  useEffect(() => {
    if (error === 'invalid-date' || error === 'invalid-exercise') {
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    }
  }, [error])

  function addExercise() {
    const key = nextExerciseKey.current++
    newExerciseFocus.current = key
    setExercises((current) => [...current, {
      key, id: null, name: '', description: '', board: { players: [], arrows: [] },
    }])
    setError(null)
  }

  function changeExercise(key: number, field: 'name' | 'description', value: string) {
    setExercises((current) => current.map((exercise) => (
      exercise.key === key ? { ...exercise, [field]: value } : exercise
    )))
    setError(null)
  }

  function changeBoard(key: number, board: TacticalBoard) {
    setExercises((current) => current.map((exercise) => exercise.key === key ? { ...exercise, board } : exercise))
  }

  function toggleBoard(key: number) {
    setOpenBoards((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
    setPendingBoards((current) => {
      const next = new Set(current)
      next.delete(key)
      return next
    })
  }

  function setBoardPending(key: number, pending: boolean) {
    setPendingBoards((current) => {
      const next = new Set(current)
      if (pending) next.add(key)
      else next.delete(key)
      return next
    })
  }

  function removeExercise(index: number) {
    const key = exercises[index].key
    const remaining = exercises[index + 1] ?? exercises[index - 1]
    const focusTarget = remaining
      ? form.current?.querySelector<HTMLInputElement>(`#exercise-name-${remaining.key}`)
      : addExerciseButton.current

    setExercises((current) => current.filter((exercise) => exercise.key !== key))
    setOpenBoards((current) => { const next = new Set(current); next.delete(key); return next })
    setPendingBoards((current) => { const next = new Set(current); next.delete(key); return next })
    setError(null)
    focusTarget?.focus()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || pendingBoards.size) return

    setError(null)
    setPending(true)
    const inputExercises: ExerciseInput[] = exercises.map(({ id, name, description, board }) => ({ id, name, description, board }))
    const result = await saveTrainingPlan(gateway, { ...plan, date, exercises: inputExercises })
    setPending(false)

    if (result) setError(result)
    else {
      draft.clear()
      onSaved()
    }
  }

  return (
    <form className="workspace-editor training-editor" ref={form} onSubmit={submit}
      aria-labelledby="training-editor-title" noValidate aria-busy={pending}>
      <h2 id="training-editor-title">{plan.id ? 'Editar plan' : 'Nuevo plan'}</h2>
      {draft.recovered && <p role="status">Borrador recuperado. Pulsa Guardar plan para publicarlo o Cancelar para descartarlo.</p>}
      {draft.failed && <p role="alert">{draftStatus}</p>}
      <fieldset className="workspace-editor-fields" disabled={pending}>
        <div className="form-field">
          <label htmlFor="training-date">Fecha</label>
          <input
            ref={dateInput} id="training-date" type="date" name="date" value={date}
            min="0001-01-01" max="9999-12-31" required
            aria-invalid={error === 'invalid-date'}
            aria-describedby={error === 'invalid-date' ? 'training-save-error' : undefined}
            onChange={(event) => {
              const value = event.target.value
              draft.setValue((current) => ({ ...current, date: value }))
              setError(null)
            }}
          />
        </div>
        {exercises.map((exercise, index) => {
          const invalidName = error === 'invalid-exercise' && (
            !exercise.name.trim() || exercise.name.trim().length > MAX_EXERCISE_NAME_LENGTH
          )
          const invalidDescription = error === 'invalid-exercise'
            && exercise.description.trim().length > MAX_EXERCISE_DESCRIPTION_LENGTH

          return (
            <fieldset key={exercise.key} className="training-exercise-fields">
              <legend>Ejercicio {index + 1}</legend>
              <div className="form-field">
                <label htmlFor={`exercise-name-${exercise.key}`}>Nombre</label>
                <input
                  ref={(input) => {
                    if (input && newExerciseFocus.current === exercise.key) {
                      input.focus()
                      newExerciseFocus.current = null
                    }
                  }}
                  id={`exercise-name-${exercise.key}`} value={exercise.name}
                  autoComplete="off" maxLength={MAX_EXERCISE_NAME_LENGTH} required
                  aria-invalid={invalidName}
                  aria-describedby={invalidName ? 'training-save-error' : undefined}
                  onChange={(event) => changeExercise(exercise.key, 'name', event.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor={`exercise-description-${exercise.key}`}>Descripción (opcional)</label>
                <textarea
                  id={`exercise-description-${exercise.key}`} value={exercise.description}
                  rows={3} maxLength={MAX_EXERCISE_DESCRIPTION_LENGTH}
                  aria-invalid={invalidDescription}
                  aria-describedby={invalidDescription ? 'training-save-error' : undefined}
                  onChange={(event) => changeExercise(exercise.key, 'description', event.target.value)}
                />
              </div>
              <button type="button" className="secondary-button training-board-toggle"
                aria-expanded={openBoards.has(exercise.key)} aria-controls={`training-board-${exercise.key}`}
                onClick={() => toggleBoard(exercise.key)}>
                {openBoards.has(exercise.key) ? 'Ocultar pizarra' : exercise.board.players.length || exercise.board.arrows.length ||
                  exercise.board.equipment?.length || exercise.board.details || exercise.board.field || exercise.board.hideNames
                  ? 'Editar pizarra' : 'Configurar pizarra'}
              </button>
              {openBoards.has(exercise.key) && (
                <div id={`training-board-${exercise.key}`} className="training-board-panel">
                  <Suspense fallback={<p role="status">Abriendo pizarra…</p>}>
                    <BoardDesigner
                      board={exercise.board} players={players} status={draftStatus} instructionsId={`training-board-instructions-${exercise.key}`}
                      disabled={pending} onChange={(board) => changeBoard(exercise.key, board)}
                      onPendingChange={(value) => setBoardPending(exercise.key, value)}
                    />
                  </Suspense>
                </div>
              )}
              <button type="button" className="secondary-button training-remove"
                aria-label={`Quitar ejercicio ${index + 1}`}
                onClick={() => removeExercise(index)}>
                Quitar
              </button>
            </fieldset>
          )
        })}
        <button ref={addExerciseButton} type="button" className="secondary-button training-add-exercise"
          onClick={addExercise}>
          Añadir ejercicio
        </button>
      </fieldset>
      {error && <p id="training-save-error" className="form-error" role="alert">{errorMessage[error]}</p>}
      <div className="workspace-editor-actions">
        <button className="primary-button" type="submit" disabled={pending || pendingBoards.size > 0}>
          {pending ? 'Guardando…' : 'Guardar plan'}
        </button>
        <button className="secondary-button" type="button" disabled={pending} onClick={() => { draft.clear(); onCancel() }}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
