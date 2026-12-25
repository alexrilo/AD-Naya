import { describe, expect, it } from 'vitest'
import { fit, zoomAt, pitchPoint } from './pitchView'

describe('ampliación de la pizarra', () => {
  const centre = { x: 0.5, y: 0.5 }
  it('keeps the point under the fingers and supports panning', () => {
    const view = zoomAt(fit, 2, centre, { x: 0.7, y: 0.3 })
    expect(view.x).toBeCloseTo(-0.3)
    expect(view.y).toBeCloseTo(-0.7)
    expect(zoomAt(view, 1, centre, { x: 0.9, y: 0.5 }).x).toBe(0)
  })
  it('constrains the viewport and resets at 100%', () => {
    const view = zoomAt(fit, 8, centre)
    expect(view.scale).toBe(3)
    expect(zoomAt(view, 0.1, centre)).toEqual(fit)
  })
  it('uses the transformed pitch rectangle to map a dropped player', () => {
    const rect = { left: -200, top: -50, width: 1200, height: 800 }
    expect(pitchPoint(rect, 100, 350)).toEqual({ x: 25, y: 50 })
    expect(pitchPoint(rect, 1001, 0)).toBeNull()
  })
})
