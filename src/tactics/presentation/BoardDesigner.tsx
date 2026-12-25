import { useRef, useState } from 'react'
import type { EquipmentKind, Point, RosterPlayer, TacticalBoard } from '../../shared/application/tacticalBoard'
import { teamPageHref } from '../../shared/presentation/teamRoutes'
import { addBoardArrow, addBoardPlayer, addEquipment, moveMarker } from '../application/editBoard'
import { TacticalPitch, type PitchTool } from './TacticalPitch'
import { MarkerSettings } from './MarkerSettings'
import { detailKeys, detailLabels, equipmentLabels } from './boardLabels'
import { useWideBoard } from './useWideBoard'
import { usePitchView } from './usePitchView'
import { PlayerTray } from './PlayerTray'
import { BoardIcon } from './BoardIcon'
import './tactics.css'
import './tablet.css'

const tools = { move: 'Mover', pass: 'Dibujar pase', movement: 'Dibujar movimiento' }

export default function BoardDesigner({ board, players, instructionsId, disabled, teamId, status, retry, onChange, onPendingChange }: {
  board: TacticalBoard
  players: RosterPlayer[]
  instructionsId: string
  disabled: boolean
  teamId?: string
  status: string
  retry?: () => void
  onChange: (board: TacticalBoard) => void
  onPendingChange: (pending: boolean) => void
}) {
  const screen = useWideBoard()
  const { view, reset, zoom, handlers } = usePitchView()
  const [tool, setTool] = useState<PitchTool>('move')
  const [start, setStart] = useState<Point | null>(null)
  const [playerToAdd, setPlayerToAdd] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const pitchRef = useRef<HTMLDivElement>(null)
  const moveTool = useRef<HTMLButtonElement>(null)
  const controls = useRef<HTMLElement>(null)
  const [past, setPast] = useState<TacticalBoard[]>([])
  const [future, setFuture] = useState<TacticalBoard[]>([])
  const editGroup = useRef<string | undefined>(undefined)
  const playersById = new Map(players.map((player) => [player.id, player]))
  const placedIds = new Set(board.players.map(({ playerId }) => playerId))
  const available = players.filter(({ id }) => !placedIds.has(id))

  function selectMarker(id: string) {
    setSelectedId(id)
    if (id && screen.wide && controls.current) controls.current.scrollTop = 0
  }

  function change(next: TacticalBoard, group?: string) {
    if (disabled || next === board) return
    if (!group || group !== editGroup.current) setPast((items) => [...items.slice(-49), board])
    editGroup.current = group
    setFuture([])
    onChange(next)
  }

  function chooseTool(next: PitchTool) {
    setTool(next)
    setStart(null)
    onPendingChange(false)
    if (next !== 'move') setSelectedId('')
  }

  function travel(undo: boolean) {
    const stack = undo ? past : future
    const next = stack.at(-1)
    if (!next) return
    if (undo) {
      setPast(stack.slice(0, -1))
      setFuture([...future, board])
    } else {
      setFuture(stack.slice(0, -1))
      setPast([...past, board])
    }
    editGroup.current = undefined
    chooseTool('move')
    setSelectedId('')
    setPlayerToAdd('')
    onChange(next)
  }

  function place(id: string, kind?: EquipmentKind, point?: Point) {
    if (!id) return
    const next = kind ? addEquipment(board, id, kind) : addBoardPlayer(board, id)
    if (!point) reset()
    change(point ? moveMarker(next, id, point) : next)
    selectMarker(id)
    setPlayerToAdd('')
    chooseTool('move')
    const pitch = pitchRef.current
    if (pitch && pitch.getBoundingClientRect().top < 0) pitch.scrollIntoView({ block: 'center' })
  }

  function markArrow(point: Point) {
    if (disabled || tool === 'move') return
    if (!start) {
      setStart(point)
      onPendingChange(true)
      return
    }
    const next = addBoardArrow(board, { id: crypto.randomUUID(), kind: tool, from: start, to: point })
    if (next === board) return
    change(next)
    chooseTool(tool)
  }

  const inspector = (
    <MarkerSettings board={board} id={selectedId} player={playersById.get(selectedId)}
      available={available} disabled={disabled} onChange={change}
      onSelect={(id) => {
        setSelectedId(id)
        setPlayerToAdd('')
        if (!id) pitchRef.current?.focus()
      }} />
  )
  const fullLabel = screen.wide ? 'Salir de pantalla completa' : 'Pantalla completa'
  return (
    <div className="tactics-layout training-board-layout" aria-busy={disabled}
      ref={screen.root} data-wide={screen.wide || undefined} role={screen.wide ? 'dialog' : undefined}
      aria-label={screen.wide ? 'Pizarra del ejercicio' : undefined} aria-modal={screen.wide || undefined}
      onBlur={() => { editGroup.current = undefined }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault()
      }}>
      <section className="tactics-canvas" aria-label="Pizarra del ejercicio">
        <fieldset className="tactics-tool-list" aria-label="Herramientas del campo" disabled={disabled}>
          {(Object.keys(tools) as PitchTool[]).map((key) =>
            <button type="button" key={key} className="secondary-button tactics-tool"
              ref={key === 'move' ? moveTool : undefined} aria-pressed={tool === key}
              aria-label={key === 'move' ? 'Mover jugadores' : tools[key]} data-tool={key}
              onClick={() => chooseTool(key)} onPointerUp={(event) => {
                if (event.pointerType === 'touch' && event.isPrimary &&
                  event.currentTarget.contains(document.elementFromPoint(event.clientX, event.clientY))) chooseTool(key)
              }} title={tools[key]}><BoardIcon name={key} />
                <span>{key === 'move' ? 'Mover' : key === 'pass' ? 'Pase' : 'Movimiento'}</span>
            </button>)}
          <div className="board-history">
            <button type="button" className="secondary-button" disabled={!past.length}
              aria-label="Deshacer" title="Deshacer" onClick={() => travel(true)}><BoardIcon name="undo" /></button>
            <button type="button" className="secondary-button" disabled={!future.length}
              aria-label="Rehacer" title="Rehacer" onClick={() => travel(false)}><BoardIcon name="redo" /></button>
          </div>
          <button type="button" className="secondary-button board-expand" ref={screen.toggle}
            title={fullLabel} aria-label={fullLabel} onClick={screen.onToggle}>
            <BoardIcon name={screen.wide ? 'collapse' : 'expand'} />
            <span>{screen.wide ? 'Salir' : fullLabel}</span>
          </button>
        </fieldset>
        <div className="pitch-window" {...handlers}>
          <TacticalPitch view={view} pitchRef={pitchRef} board={board} playersById={playersById} tool={tool}
            start={start} selectedId={selectedId} busy={disabled} instructionsId={instructionsId}
            onSelect={selectMarker} onMove={(id, point) => change(moveMarker(board, id, point), 'move-' + id)}
            onDragEnd={() => { editGroup.current = undefined }}
            onArrowPoint={markArrow} onCancelArrow={() => chooseTool('move')} />
        </div>
        <div className="board-view-row">
          <div className="board-zoom">
            <button type="button" aria-label="Alejar" title="Alejar" disabled={view.scale <= 1}
              onClick={() => zoom(0.8)}><BoardIcon name="minus" /></button>
            <button type="button" title="Ajustar campo" aria-label="Ajustar campo" onClick={reset}>
              {Math.round(view.scale * 100)} %
            </button>
            <button type="button" aria-label="Acercar" title="Acercar" disabled={view.scale >= 3}
              onClick={() => zoom(1.25)}><BoardIcon name="plus" /></button>
          </div>
          <p id={instructionsId} role="status">
            {tool === 'move' ? 'Arrastra una ficha o selecciónala para personalizarla.'
              : 'Marca el ' + (start ? 'destino' : 'inicio') + ' de la flecha. Usa Mover para cancelar.'}
          </p>
        </div>
        {screen.wide && <div className="board-sync" role="status">{status}
          {retry && <button className="secondary-button" type="button" onClick={retry}>Reintentar</button>}
        </div>}
        {!screen.wide && inspector}
      </section>
      <aside ref={controls} className="tactics-controls" aria-label="Herramientas de la pizarra">
        {screen.wide && inspector}
        <fieldset disabled={disabled}>
          <legend>Jugadores · {board.players.length}/{players.length}</legend>
          {available.length ? <>
            <PlayerTray available={available} pitchRef={pitchRef} place={(id, point) => place(id, undefined, point)} />
            <select aria-label="Jugador de la plantilla" value={playerToAdd} onChange={(e) => setPlayerToAdd(e.target.value)}>
              <option value="">Jugador de la plantilla</option>
              {available.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
            <button type="button" className="secondary-button" disabled={!playerToAdd}
              onClick={() => place(playerToAdd)}>Colocar jugador</button>
          </> : players.length ? <p>Todos los jugadores están en el campo.</p>
            : <p>Añade jugadores en la {teamId ? <a href={teamPageHref(teamId, 'plantilla')}>plantilla del equipo</a> : 'plantilla del equipo'}.</p>}
        </fieldset>
        <fieldset disabled={disabled}>
          <legend>Fichas y material</legend>
          <div className="equipment-grid">
            {(Object.keys(equipmentLabels) as EquipmentKind[]).map((kind) =>
              <button type="button" key={kind} className="secondary-button"
                aria-label={'Añadir ' + equipmentLabels[kind].toLowerCase()}
                onClick={() => place(crypto.randomUUID(), kind)}>
                <span aria-hidden="true" className="board-symbol" data-symbol={kind}>{kind === 'text' && 'T'}</span>
                {equipmentLabels[kind]}
              </button>)}
          </div>
        </fieldset>
        <fieldset disabled={disabled}>
          <legend>Campo</legend>
          <select aria-label="Tipo de campo" value={board.field ?? 'full'}
            onChange={(e) => change({ ...board, field: e.target.value as TacticalBoard['field'] })}>
            <option value="full">Campo completo</option><option value="half">Medio campo</option>
            <option value="blank">Sin líneas</option>
          </select>
          <label className="board-names"><input type="checkbox" checked={!board.hideNames}
            onChange={(e) => change({ ...board, hideNames: !e.target.checked })} />Mostrar nombres</label>
        </fieldset>
        {board.arrows.length > 0 && <fieldset disabled={disabled}>
          <legend>Flechas dibujadas</legend>
          <ol className="tactics-arrow-list" aria-label="Flechas dibujadas">
            {board.arrows.map((arrow, index) => {
              const label = (arrow.kind === 'pass' ? 'Pase ' : 'Movimiento ') + (index + 1)
              return <li key={arrow.id}><span>{label}</span>
                <button type="button" className="secondary-button" aria-label={'Quitar ' + label}
                  onClick={() => {
                    change({ ...board, arrows: board.arrows.filter(({ id }) => id !== arrow.id) })
                    moveTool.current?.focus()
                  }}>Quitar</button>
              </li>
            })}
          </ol>
        </fieldset>}
      </aside>
      <details hidden={screen.wide} className="exercise-sheet">
        <summary>Ficha del ejercicio</summary>
        <div className="sheet-fields">
          {detailKeys.map((key) => {
            const props = {
              value: board.details?.[key] ?? '', disabled,
              onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                change({ ...board, details: { ...board.details, [key]: event.target.value } }, key),
            }
            return <label className="form-field" key={key}>{detailLabels[key]}
              {key === 'instructions' || key === 'rules'
                ? <textarea {...props} rows={3} maxLength={1200} />
                : <input {...props} maxLength={160} />}
            </label>
          })}
        </div>
      </details>
    </div>
  )
}
