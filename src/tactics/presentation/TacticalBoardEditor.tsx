import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocalDraft } from '../../shared/presentation/useLocalDraft'
import type { ExerciseBoard, TacticsGateway } from '../application/tacticsGateway'
import { PrintExercises } from './PrintExercises'
import BoardDesigner from './BoardDesigner'

const saveErrors = {
  stale: 'La pizarra cambió o ya no está disponible. Recarga la página para volver a abrirla.',
  'invalid-players': 'Comprueba la plantilla del equipo y recarga la pizarra antes de guardar.',
  unavailable: 'No se ha podido guardar la pizarra. Vuelve a intentarlo.',
}

export function TacticalBoardEditor({ teamId, userId, data, gateway }: {
  userId: string
  teamId: string
  data: ExerciseBoard
  gateway: TacticsGateway
}) {
  const [storedBoard, setStoredBoard] = useState(data.board)
  const [revision, setRevision] = useState(data.revision)
  const draft = useLocalDraft([userId, teamId, 'board', data.exercise.id].join(':'), revision, storedBoard)
  const { value: board, setValue: setBoard } = draft
  const [pending, setPending] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])

  const dirty = board !== storedBoard
  const status = saving ? 'Guardando…' : dirty ? 'Cambios sin guardar' : notice
  const warning = error || (draft.failed && dirty ? 'Sin copia local. Guarda antes de salir.' : '')

  const save = useCallback(async () => {
    if (saving || !dirty || pending) return

    setSaving(true)
    setError('')
    setNotice('')
    const result = await gateway.save(data.exercise.id, revision, board)
      .catch(() => ({ status: 'unavailable' as const }))
    setSaving(false)

    if (result.status === 'saved') {
      setRevision(result.revision)
      setStoredBoard(board)
      setNotice('Pizarra guardada.')
    } else {
      setError(saveErrors[result.status])
    }
  }, [saving, dirty, pending, gateway, data.exercise.id, revision, board])

  useEffect(() => {
    if (!dirty || saving || pending || error) return
    const timer = window.setTimeout(() => { void save() }, 1800)
    return () => window.clearTimeout(timer)
  }, [dirty, saving, pending, error, save])

  return (
    <>
      <div className="workspace-heading">
        <div className="tactics-heading-detail">
          <h1 ref={heading} tabIndex={-1}>Pizarra de {data.exercise.name}</h1>
          <p>{data.teamName}</p>
        </div>
        <div className="board-save-actions">
          <PrintExercises team={data.teamName} players={data.players} exercises={[{ ...data.exercise, board }]} />
          <button className="primary-button" type="button" disabled={saving || !dirty || pending} onClick={save}>
            {saving ? 'Guardando…' : 'Guardar pizarra'}
          </button>
        </div>
      </div>
      <div className="tactics-feedback">
        <p role="status">{status}</p>
        {warning && <p className="form-error" role="alert">{warning}</p>}
      </div>
      {data.exercise.description && <p className="tactics-description">{data.exercise.description}</p>}
      <BoardDesigner teamId={teamId} board={board} players={data.players}
        instructionsId="tactics-instructions" disabled={false}
        status={warning || status || 'Guardado automático'} retry={error && !saving ? save : undefined} onPendingChange={setPending}
        onChange={(next) => { setError(''); setBoard(next) }} />
    </>
  )
}
