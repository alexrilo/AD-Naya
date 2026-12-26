import type { ClubRole } from '../../shared/application/clubRole'
import type { RosterPlayer } from '../../shared/application/tacticalBoard'

export type MatchPlayerStats = {
  playerId: string
  minutes: number
  goals: number
  yellowCards: number
  redCards: number
  rating: number | null
  note: string
}

export type MatchSummary = {
  id: string
  round: number
  opponent: string
  teamGoals: number | null
  opponentGoals: number | null
}
export type MatchDraft = MatchSummary & { revision: number; players: MatchPlayerStats[] }

export type TeamMatches =
  | { status: 'ready'; role: ClubRole; teamName: string; players: RosterPlayer[]; matches: MatchSummary[] }
  | { status: 'not-found' | 'setup-required' | 'unavailable' }

export type MatchDetails =
  | { status: 'ready'; match: MatchDraft; roster: RosterPlayer[] }
  | { status: 'not-found' | 'unavailable' }

export type MatchSaveResult = 'saved' | 'conflict' | 'forbidden' | 'unavailable' | 'goals-mismatch'

export interface MatchesGateway {
  load(teamId: string, userId: string): Promise<TeamMatches>
  loadMatch(teamId: string, matchId: string, roster: RosterPlayer[]): Promise<MatchDetails>
  save(teamId: string, draft: MatchDraft): Promise<MatchSaveResult>
}
