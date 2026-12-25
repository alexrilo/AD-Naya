import type { AttendanceStatus } from '../../attendance/application/attendanceGateway'
import type { MatchPlayerStats, MatchSummary } from '../../matches/application/matchesGateway'
import type { ClubRole } from '../../shared/application/clubRole'
import type { RosterPlayer } from '../../shared/application/tacticalBoard'

export type MatchHistoryEntry = MatchSummary & Omit<MatchPlayerStats, 'playerId'>

export type TrainingHistoryEntry = {
  id: string
  date: string
  status: AttendanceStatus
  rating: number | null
  note: string
}

export type PlayerHistory =
  | {
    status: 'ready'
    teamName: string
    player: RosterPlayer
    role: ClubRole
    matches: MatchHistoryEntry[]
    trainings: TrainingHistoryEntry[]
  }
  | { status: 'not-found' | 'setup-required' | 'unavailable' }

export interface HistoryGateway {
  load(teamId: string, playerId: string, userId: string): Promise<PlayerHistory>
}
