import { useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent, RefObject } from 'react'
import { equipmentLabels } from './boardLabels'
import { boundPoint } from '../application/editBoard'
import type { ArrowKind, BoardArrow, Point, TacticalBoard } from '../application/editBoard'
import type { TacticalPlayer } from '../application/tacticsGateway'

export type PitchTool = 'move' | ArrowKind

const keyboardMoves: Record<string, Point> = {
  ArrowUp: { x: 0, y: -3 },
  ArrowDown: { x: 0, y: 3 },
  ArrowLeft: { x: -3, y: 0 },
  ArrowRight: { x: 3, y: 0 },
}

function ArrowLine({ arrow, number }: { arrow: Omit<BoardArrow, 'id'>; number?: number }) {
  const horizontal = arrow.to.x - arrow.from.x
  // Measure both axes in units of field width so arrows match the 3:2 pitch.
  const vertical = (arrow.to.y - arrow.from.y) * 2 / 3
  const length = Math.hypot(horizontal, vertical)
  if (length < 1) return null

  const angle = Math.atan2(vertical, horizontal)
  const midX = (arrow.to.x + arrow.from.x) / 2
  const midY = (arrow.to.y + arrow.from.y) / 2
  const offsetX = Math.sin(angle) * 15
  const offsetY = -Math.cos(angle) * 15

  return (
    <>
      <span
        className="pitch-arrow"
        data-kind={arrow.kind}
        data-draft={number === undefined || undefined}
        style={{
          left: `${arrow.from.x}%`,
          top: `${arrow.from.y}%`,
          width: `${length}%`,
          transform: `rotate(${angle}rad)`,
        }}
      />
      {number !== undefined && (
        <span className="pitch-arrow-number" data-kind={arrow.kind}
          style={{
            left: `clamp(0.75rem, calc(${midX}% + ${offsetX}px), calc(100% - 0.75rem))`,
            top: `clamp(0.75rem, calc(${midY}% + ${offsetY}px), calc(100% - 0.75rem))`,
          }}>
          {number}
        </span>
      )}
    </>
  )
}

export function TacticalPitch({
  pitchRef, view, board, playersById, tool, start, selectedId, busy, instructionsId = 'tactics-instructions',
  onSelect, onMove, onArrowPoint, onCancelArrow, onDragEnd,
}: {
  view?: { x: number; y: number; scale: number }
  pitchRef: RefObject<HTMLDivElement | null>
  board: TacticalBoard
  playersById: Map<string, TacticalPlayer>
  tool: PitchTool
  start: Point | null
  selectedId: string
  busy: boolean
  instructionsId?: string
  onSelect: (id: string) => void
  onDragEnd?: () => void
  onMove: (id: string, point: Point) => void
  onArrowPoint: (point: Point) => void
  onCancelArrow: () => void
}) {
  const drag = useRef<{ pointerId: number; offset: Point } | null>(null)
  const [cursor, setCursor] = useState<Point | null>(null)

  function readPoint(clientX: number, clientY: number) {
    const bounds = pitchRef.current?.getBoundingClientRect()
    if (!bounds || !bounds.width || !bounds.height) return null

    return boundPoint({
      x: (clientX - bounds.left) / bounds.width * 100,
      y: (clientY - bounds.top) / bounds.height * 100,
    })
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>, player: Point & { playerId: string }) {
    if (busy || tool !== 'move' || event.button !== 0 || !event.isPrimary) return

    const point = readPoint(event.clientX, event.clientY)
    if (!point) return

    onSelect(player.playerId)
    drag.current = { pointerId: event.pointerId, offset: { x: player.x - point.x, y: player.y - point.y } }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>, playerId: string) {
    if (busy || drag.current?.pointerId !== event.pointerId) return

    const point = readPoint(event.clientX, event.clientY)
    if (point) {
      onMove(playerId, { x: point.x + drag.current.offset.x, y: point.y + drag.current.offset.y })
    }
  }

  function moveByKeyboard(event: KeyboardEvent<HTMLButtonElement>, player: Point & { playerId: string }) {
    const step = keyboardMoves[event.key]
    if (busy || tool !== 'move' || !step) return

    event.preventDefault()
    onSelect(player.playerId)
    onMove(player.playerId, { x: player.x + step.x, y: player.y + step.y })
  }

  function markByKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || busy || tool === 'move') return

    const point = cursor ?? { x: 50, y: 50 }
    const step = keyboardMoves[event.key]
    if (step) {
      event.preventDefault()
      setCursor(boundPoint({ x: point.x + step.x, y: point.y + step.y }))
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onArrowPoint(point)
    } else if (event.key === 'Escape') {
      onCancelArrow()
    }
  }

  function endDrag() {
    if (drag.current) onDragEnd?.()
    drag.current = null
  }

  const keyboardCursor = cursor ?? { x: 50, y: 50 }

  return (
    <div
      ref={pitchRef}
      className="tactical-pitch"
      style={view ? { transform: 'translate(' + view.x * 100 + '%, ' + view.y * 100 + '%) scale(' + view.scale + ')' } : undefined}
      data-tool={tool}
      data-field={board.field ?? 'full'}
      role="group"
      tabIndex={0}
      aria-label="Campo táctico"
      aria-describedby={instructionsId}
      onKeyDown={markByKeyboard}
      onClick={() => {
        if (!busy && tool === 'move') onSelect('')
      }}
      onPointerUp={(event) => {
        if (busy || tool === 'move' || !event.isPrimary || event.button !== 0) return

        const point = readPoint(event.clientX, event.clientY)
        if (point) {
          setCursor(null)
          onArrowPoint(point)
        }
      }}
      onPointerMove={(event) => {
        if (!busy && start && tool !== 'move' && event.pointerType !== 'touch') {
          setCursor(readPoint(event.clientX, event.clientY))
        }
      }}
      onPointerLeave={() => setCursor(null)}
    >
      <div className="pitch-lines" aria-hidden="true">
        <span className="pitch-halfway" />
        <span className="pitch-circle" />
        <span className="pitch-area pitch-area-left" />
        <span className="pitch-area pitch-area-right" />
        <span className="pitch-goal-area pitch-area-left" />
        <span className="pitch-goal-area pitch-area-right" />
      </div>
      <div className="pitch-overlay" aria-hidden="true">
        {board.arrows.map((arrow, index) => <ArrowLine key={arrow.id} arrow={arrow} number={index + 1} />)}
        {start && tool !== 'move' && (
          <>
            <span className="pitch-arrow-start" style={{ left: `${start.x}%`, top: `${start.y}%` }} />
            {cursor && <ArrowLine arrow={{ kind: tool, from: start, to: cursor }} />}
          </>
        )}
        {tool !== 'move' && (
          <span className="pitch-keyboard-cursor"
            style={{ left: `${keyboardCursor.x}%`, top: `${keyboardCursor.y}%` }} />
        )}
      </div>
      {[
        ...board.players.map((marker) => ({ marker, item: undefined })),
        ...(board.equipment ?? []).map((item) => ({ marker: { ...item, playerId: item.id }, item })),
      ].map(({ marker, item }) => {
        const player = item ? undefined : playersById.get(marker.playerId)
        if (!player && !item) return null
        const id = marker.playerId
        const name = item ? equipmentLabels[item.kind] : player!.name
        const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('')
        const token = !item || item.kind === 'token'
        const caption = marker.label?.trim() || player?.name
        const zone = item?.kind === 'zone'
        return (
          <button
            type="button" className="pitch-player" key={id}
            data-kind={item?.kind ?? 'player'} data-color={marker.color ?? 'red'}
            style={{ left: `${marker.x}%`, top: marker.y + '%',
              width: zone ? item.width + '%' : undefined, height: zone ? item.height + '%' : undefined }}
            data-label-side={marker.x < 16 ? 'left' : marker.x > 84 ? 'right' : undefined}
            data-label-above={marker.y > 82 || undefined}
            title={name} aria-label={name} aria-pressed={selectedId === id}
            disabled={busy}
            onPointerDown={(event) => startDrag(event, marker)}
            onPointerMove={(event) => moveDrag(event, id)}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onLostPointerCapture={endDrag}
            onKeyDown={(event) => moveByKeyboard(event, marker)}
            onClick={(event) => {
              if (tool === 'move') {
                event.stopPropagation()
                onSelect(id)
              } else if (event.detail === 0) {
                event.stopPropagation()
                onArrowPoint(marker)
              }
            }}
          >
            {token ? <span className="pitch-token" aria-hidden="true">
              {marker.number?.trim() || player?.jerseyNumber || (player ? initials : '•')}
            </span> : <span aria-hidden="true" className="board-symbol" data-symbol={item.kind}
              style={{ transform: 'rotate(' + (item.rotation ?? 0) + 'deg)' }}>
              {item.kind === 'text' && (caption || 'Texto')}
            </span>}
            {caption && item?.kind !== 'text' && !(token && board.hideNames) &&
              <span className="pitch-player-name" aria-hidden="true">{caption}</span>}
          </button>
        )
      })}
    </div>
  )
}
