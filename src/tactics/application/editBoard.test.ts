import { describe, expect, it } from 'vitest'
import { reconcileBoardRoster } from '../../shared/application/tacticalBoard'
import {
  addBoardArrow, addBoardPlayer, addEquipment, assignMarker, moveBoardPlayer, moveMarker,
  removeMarker, styleMarker, type TacticalBoard,
} from './editBoard'

const empty: TacticalBoard = { players: [], arrows: [] }

describe('editar la pizarra', () => {
  it('keeps the drill editable when a former player needs a replacement', () => {
    const board = addEquipment(addBoardPlayer(empty, 'former'), 'cone', 'cone')
    const result = reconcileBoardRoster(board, new Set(['replacement']))
    expect(result.players).toEqual([])
    expect(result.equipment).toHaveLength(2)
    const { x, y } = board.players[0]
    expect(result.equipment?.[1]).toMatchObject({ id: 'former', kind: 'token', x, y })
    expect(assignMarker(result, 'former', 'replacement').players[0]).toMatchObject({ playerId: 'replacement', x, y })
  })

  it('links a neutral token to a unique roster player, retaining position and colours', () => {
    const board = addEquipment(empty, 'marker', 'token', { x: 12, y: 80 })
    const linked = assignMarker(board, 'marker', 'player-a')
    expect(linked.equipment).toEqual([])
    expect(linked.players[0]).toMatchObject({ playerId: 'player-a', x: 12, y: 80, color: 'blue' })
    const second = addEquipment(linked, 'other', 'token', { x: 60, y: 60 })
    expect(assignMarker(second, 'other', 'player-a')).toBe(second)
    const moved = moveMarker(linked, 'player-a', { x: 54, y: 25 })
    expect(moved.players[0]).toMatchObject({ playerId: 'player-a', color: 'blue', x: 54, y: 25 })
    expect(board.players).toEqual([])
  })

  it('keeps equipment separate from real players on legacy boards', () => {
    const original = addBoardPlayer(empty, 'player-a')
    const board = addEquipment(original, 'ball', 'ball', { x: 22, y: 33 })
    const moved = moveMarker(board, 'ball', { x: 56, y: 44 })
    expect(moved.players).toEqual(original.players)
    expect(moved.equipment?.[0]).toMatchObject({ id: 'ball', x: 56, y: 44 })
    expect(assignMarker(moved, 'ball', 'player-b')).toBe(moved)
  })

  it('preserves the group and position but switches back to roster details on substitution', () => {
    const first = styleMarker(addBoardPlayer(empty, 'a'), 'a', { label: 'Extremo', color: 'yellow', number: '3' })
    const next = assignMarker(first, 'a', 'b')
    expect(next.players).toEqual([{ playerId: 'b', x: 34, y: 50, color: 'yellow' }])
    expect(first.players[0].label).toBe('Extremo')
    expect(removeMarker(next, 'b').players).toEqual([])
  })

  it('keeps resized zones inside the field and allows independent equipment removal', () => {
    const board = addEquipment(empty, 'z', 'zone', { x: 2, y: 98 })
    const resized = styleMarker(board, 'z', { width: 60, height: 50 })
    expect(resized.equipment?.[0]).toMatchObject({ x: 30, y: 75 })
    const moved = moveMarker(resized, 'z', { x: 101, y: -3 })
    expect(moved.equipment?.[0]).toMatchObject({ x: 70, y: 25 })
    expect(removeMarker(addEquipment(moved, 'c', 'cone'), 'c')).toEqual(moved)
  })

  it('places each roster player at most once and chooses separate starting positions', () => {
    const first = addBoardPlayer(empty, 'player-a')
    const second = addBoardPlayer(first, 'player-b')
    expect(second.players).toHaveLength(2)
    expect(second.players[0].x).not.toBe(second.players[1].x)
    expect(addBoardPlayer(second, 'player-a')).toBe(second)
    expect(empty.players).toEqual([])
  })

  it('keeps dragged players inside the field and retains the other markers', () => {
    const original = addBoardPlayer(addBoardPlayer(empty, 'player-a'), 'player-b')
    const moved = moveBoardPlayer(original, 'player-a', { x: -30, y: 120 })
    expect(moved.players[0]).toMatchObject({ playerId: 'player-a' })
    expect(moved.players[0].x).toBeGreaterThan(0)
    expect(moved.players[0].y).toBeLessThan(100)
    expect(moved.players[1]).toBe(original.players[1])
  })

  it('rejects a zero-length arrow and retains the pass or movement type', () => {
    const from = { x: 30, y: 40 }
    expect(addBoardArrow(empty, { id: 'arrow', kind: 'pass', from, to: from })).toBe(empty)
    const to = { x: 60, y: 70 }
    expect(addBoardArrow(empty, { id: 'arrow', kind: 'movement', from, to }).arrows)
      .toEqual([{ id: 'arrow', kind: 'movement', from, to }])
  })
})
