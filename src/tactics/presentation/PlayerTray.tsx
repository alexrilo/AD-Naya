import { useRef, useState, type RefObject } from 'react'
import type { Point, RosterPlayer } from '../../shared/application/tacticalBoard'
import { pitchPoint } from '../application/pitchView'

export function PlayerTray({ available, pitchRef, place }: {
  available: RosterPlayer[]
  pitchRef: RefObject<HTMLDivElement | null>
  place: (id: string, point?: Point) => void
}) {
  const drag = useRef<{ id: number; start: Point } | null>(null)
  const [ghost, setGhost] = useState<{ point: Point; label: string }>()
  const skipClick = useRef(false)

  function cancel() {
    drag.current = null
    setGhost(undefined)
  }

  return <details className="player-tray">
    <summary>Arrastrar desde la plantilla</summary>
    <p>Arrastra el dorsal al campo o toca el nombre.</p>
    <div className="player-options">
      {available.map((player) => {
        const label = player.jerseyNumber ?? player.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('')
        return <button type="button" className="roster-chip" key={player.id}
          aria-label={'Colocar a ' + player.name} title={player.name}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return
            skipClick.current = false
            drag.current = { id: event.pointerId, start: { x: event.clientX, y: event.clientY } }
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onPointerMove={(event) => {
            if (drag.current?.id !== event.pointerId) return
            const { start } = drag.current
            if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 6 && !skipClick.current) return
            skipClick.current = true
            setGhost({ point: { x: event.clientX, y: event.clientY }, label })
          }}
          onPointerUp={(event) => {
            if (drag.current?.id !== event.pointerId) return
            cancel()
            const pitch = pitchRef.current
            if (!skipClick.current || !pitch) return
            const viewport = pitch.parentElement!.getBoundingClientRect()
            const point = pitchPoint(pitch.getBoundingClientRect(), event.clientX, event.clientY)
            if (point && pitchPoint(viewport, event.clientX, event.clientY)) place(player.id, point)
          }}
          onPointerCancel={cancel} onLostPointerCapture={cancel}
          onClick={(event) => {
            if (!skipClick.current || event.detail === 0) place(player.id)
            skipClick.current = false
          }}>
          <b>{label}</b><span>{player.name}</span>
        </button>
      })}
    </div>
    {ghost && <b aria-hidden="true" className="roster-ghost"
      style={{ left: ghost.point.x, top: ghost.point.y }}>{ghost.label}</b>}
  </details>
}
