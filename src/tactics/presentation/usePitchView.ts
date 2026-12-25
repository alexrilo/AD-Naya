import { useRef, useState, type PointerEvent } from 'react'
import { fit, zoomAt } from '../application/pitchView'
import type { Point } from '../application/editBoard'

const centre = { x: 0.5, y: 0.5 }

function measure(points: Map<number, Point>, rect: DOMRect) {
  const [a, b] = Array.from(points.values())
  return {
    distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
    centre: { x: ((a.x + b.x) / 2 - rect.left) / rect.width, y: ((a.y + b.y) / 2 - rect.top) / rect.height },
  }
}

export function usePitchView() {
  const [view, setView] = useState(fit)
  const touches = useRef(new Map<number, Point>())
  const gesture = useRef<{ view: typeof fit; start: ReturnType<typeof measure> } | null>(null)

  function down(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'touch') return
    const points = touches.current
    points.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (points.size === 2) {
      gesture.current = { view, start: measure(points, event.currentTarget.getBoundingClientRect()) }
      for (const id of points.keys()) event.currentTarget.setPointerCapture(id)
    }
    if (gesture.current) event.stopPropagation()
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const points = touches.current
    if (!points.has(event.pointerId)) return
    points.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (!gesture.current) return
    event.stopPropagation()
    if (points.size !== 2) return
    const { start, view: initial } = gesture.current
    const now = measure(points, event.currentTarget.getBoundingClientRect())
    setView(zoomAt(initial, now.distance / start.distance, start.centre, now.centre))
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    if (!touches.current.delete(event.pointerId)) return
    if (gesture.current) event.stopPropagation()
    if (!touches.current.size) gesture.current = null
  }

  return {
    view,
    reset: () => setView(fit),
    zoom: (ratio: number) => setView((current) => zoomAt(current, ratio, centre)),
    handlers: { onPointerDownCapture: down, onPointerMoveCapture: move, onPointerUpCapture: end, onPointerCancelCapture: end },
  }
}
