export type Point = { x: number; y: number }
export type ArrowKind = 'pass' | 'movement'
export type MarkerColor = 'red' | 'blue' | 'yellow' | 'black' | 'white' | 'orange'
export type MarkerStyle = { color?: MarkerColor; label?: string; number?: string }
export type BoardPlayer = Point & MarkerStyle & { playerId: string }
export type EquipmentKind = 'token' | 'ball' | 'cone' | 'goal' | 'pole' | 'zone' | 'text'
export type Equipment = Point & MarkerStyle & {
  id: string
  kind: EquipmentKind
  width?: number
  height?: number
  rotation?: number
}
export type ExerciseDetails = Partial<Record<
  'objective' | 'duration' | 'participants' | 'space' | 'materials' | 'instructions' | 'rules' | 'content', string
>>
export type BoardArrow = { id: string; kind: ArrowKind; from: Point; to: Point }

export type TacticalBoard = {
  players: BoardPlayer[]
  arrows: BoardArrow[]
  equipment?: Equipment[]
  field?: 'full' | 'half' | 'blank'
  hideNames?: boolean
  details?: ExerciseDetails
}

export type RosterPlayer = { id: string; name: string; jerseyNumber: string | null; departed?: boolean }

export const emptyTacticalBoard: TacticalBoard = { players: [], arrows: [] }

export function reconcileBoardRoster(board: TacticalBoard, activeIds: ReadonlySet<string>): TacticalBoard {
  const missing = board.players.filter(({ playerId }) => !activeIds.has(playerId))
  if (!missing.length) return board

  // Keep the drill layout and let the coach assign a replacement to the free token.
  const tokens = missing.map(({ playerId, ...marker }): Equipment => ({
    id: playerId, kind: 'token', color: 'red', ...marker,
  }))
  return {
    ...board,
    players: board.players.filter(({ playerId }) => activeIds.has(playerId)),
    equipment: [...board.equipment ?? [], ...tokens],
  }
}

const initialPositions = [50, 30, 70, 14, 86].flatMap((y) =>
  [34, 50, 66, 18, 82, 6, 94].map((x) => ({ x, y })),
)

export function boundPoint({ x, y }: Point): Point {
  return {
    x: Math.min(100, Math.max(0, Math.round(x))),
    y: Math.min(100, Math.max(0, Math.round(y))),
  }
}

export function freePosition(board: TacticalBoard): Point {
  const markers = [...board.players, ...board.equipment ?? []]
  return initialPositions.find((spot) =>
    !markers.some((player) => Math.abs(player.x - spot.x) < 10 && Math.abs(player.y - spot.y) < 12),
  ) ?? { x: 50, y: 50 }
}

export function addBoardPlayer(board: TacticalBoard, playerId: string): TacticalBoard {
  if (board.players.some((player) => player.playerId === playerId)) return board
  return { ...board, players: [...board.players, { playerId, ...freePosition(board) }] }
}

export function moveBoardPlayer(board: TacticalBoard, playerId: string, point: Point): TacticalBoard {
  const player = board.players.find((marker) => marker.playerId === playerId)
  if (!player) return board

  const bounded = boundPoint(point)
  const x = Math.min(94, Math.max(6, bounded.x))
  const y = Math.min(90, Math.max(8, bounded.y))
  if (player.x === x && player.y === y) return board

  return {
    ...board,
    players: board.players.map((marker) => marker === player ? { ...marker, x, y } : marker),
  }
}

export function addBoardArrow(board: TacticalBoard, arrow: BoardArrow): TacticalBoard {
  const from = boundPoint(arrow.from)
  const to = boundPoint(arrow.to)
  if (Math.hypot(to.x - from.x, to.y - from.y) < 3) return board

  return { ...board, arrows: [...board.arrows, { ...arrow, from, to }] }
}
