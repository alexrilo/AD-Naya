import type { ClubRole } from '../../shared/application/clubRole'
import type { RosterPlayer, TacticalBoard } from '../../shared/application/tacticalBoard'

export type TacticalPlayer = RosterPlayer

export type ExerciseBoard = {
  status: 'ready'
  role: ClubRole
  teamName: string
  exercise: { id: string; name: string; description: string }
  players: TacticalPlayer[]
  board: TacticalBoard
  revision: number
}

export type BoardSaveResult =
  | { status: 'saved'; revision: number }
  | { status: 'stale' | 'invalid-players' | 'unavailable' }

export interface TacticsGateway {
  load(teamId: string, exerciseId: string, userId: string): Promise<
    ExerciseBoard | { status: 'not-found' | 'setup-required' | 'unavailable' }
  >
  save(exerciseId: string, revision: number, board: TacticalBoard): Promise<BoardSaveResult>
}
