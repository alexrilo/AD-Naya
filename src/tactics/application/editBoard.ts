import { boundPoint, freePosition, moveBoardPlayer } from '../../shared/application/tacticalBoard'
import type { Equipment, EquipmentKind, MarkerStyle, Point, TacticalBoard } from '../../shared/application/tacticalBoard'

export {
  addBoardArrow,
  addBoardPlayer,
  boundPoint,
  moveBoardPlayer,
} from '../../shared/application/tacticalBoard'
export type { ArrowKind, BoardArrow, BoardPlayer, Point, TacticalBoard } from '../../shared/application/tacticalBoard'

function position(item: Equipment, point: Point): Equipment {
  const { x, y } = boundPoint(point)
  const dx = (item.width ?? 10) / 2
  const dy = (item.height ?? 14) / 2
  return { ...item, x: Math.max(dx, Math.min(100 - dx, x)), y: Math.max(dy, Math.min(100 - dy, y)) }
}

export function addEquipment(board: TacticalBoard, id: string, kind: EquipmentKind, point = freePosition(board)): TacticalBoard {
  const item: Equipment = {
    id, kind, ...point,
    color: kind === 'token' ? 'blue' : kind === 'cone' || kind === 'pole' ? 'orange' : kind === 'zone' ? 'yellow' : 'white',
    ...(kind === 'zone' && { width: 30, height: 40 }),
  }
  return { ...board, equipment: [...board.equipment ?? [], position(item, point)] }
}

export function moveMarker(board: TacticalBoard, id: string, point: Point): TacticalBoard {
  const item = board.equipment?.find((marker) => marker.id === id)
  if (!item) return moveBoardPlayer(board, id, point)
  const moved = position(item, point)
  if (moved.x === item.x && moved.y === item.y) return board
  return { ...board, equipment: board.equipment?.map((marker) => marker === item ? moved : marker) }
}

export function assignMarker(board: TacticalBoard, id: string, playerId: string): TacticalBoard {
  if (!playerId || board.players.some((marker) => marker.playerId === playerId)) return board
  const token = board.equipment?.find((item) => item.id === id && item.kind === 'token')
  if (token) {
    const { x, y, color } = token
    return {
      ...board, equipment: board.equipment?.filter((item) => item !== token),
      players: [...board.players, { playerId, x, y, color }],
    }
  }
  if (!board.players.some((marker) => marker.playerId === id)) return board
  return {
    ...board,
    players: board.players.map((marker) => marker.playerId === id
      ? { playerId, x: marker.x, y: marker.y, color: marker.color } : marker),
  }
}

export function styleMarker(board: TacticalBoard, id: string, changes: MarkerStyle & Pick<Equipment, 'width' | 'height' | 'rotation'>): TacticalBoard {
  if (board.players.some((marker) => marker.playerId === id)) {
    return { ...board, players: board.players.map((item) => item.playerId === id ? { ...item, ...changes } : item) }
  }
  return { ...board, equipment: board.equipment?.map((item) =>
    item.id === id ? position({ ...item, ...changes }, item) : item) }
}

export function removeMarker(board: TacticalBoard, id: string): TacticalBoard {
  return {
    ...board,
    players: board.players.filter((marker) => marker.playerId !== id),
    equipment: board.equipment?.filter((item) => item.id !== id),
  }
}
