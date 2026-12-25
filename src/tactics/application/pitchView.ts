import { boundPoint, type Point } from './editBoard'

export const fit = { scale: 1, x: 0, y: 0 }

// Coordinates are fractions of the viewport, independent of screen rotation.
export function zoomAt(view: typeof fit, ratio: number, anchor: Point, destination = anchor) {
  const scale = Math.max(1, Math.min(3, view.scale * ratio))
  if (scale === 1) return fit
  const offset = (axis: keyof Point) => Math.min(0, Math.max(1 - scale,
    destination[axis] - (anchor[axis] - view[axis]) * scale / view.scale))
  return { scale, x: offset('x'), y: offset('y') }
}

export function pitchPoint(rect: { left: number; top: number; width: number; height: number }, x: number, y: number) {
  if (!rect.width || !rect.height) return null
  const point = { x: (x - rect.left) / rect.width * 100, y: (y - rect.top) / rect.height * 100 }
  return point.x < 0 || point.x > 100 || point.y < 0 || point.y > 100 ? null : boundPoint(point)
}
