import type { MatchDraft, MatchesGateway, MatchPlayerStats, MatchSaveResult } from './matchesGateway'

export const MAX_MATCH_NUMBER = 999
export const MAX_OPPONENT_LENGTH = 120
export const MAX_MATCH_NOTE_LENGTH = 1000

export function emptyMatchStats(playerId: string): MatchPlayerStats {
  return { playerId, minutes: 0, goals: 0, yellowCards: 0, redCards: 0, rating: null, note: '' }
}

function isIntegerInRange(value: number, min: number, max: number) {
  return Number.isInteger(value) && value >= min && value <= max
}

export function validMatchRound(round: number) {
  return isIntegerInRange(round, 1, MAX_MATCH_NUMBER)
}

export function validMatchScore(score: number | null) {
  return score !== null && isIntegerInRange(score, 0, MAX_MATCH_NUMBER)
}

export function sumPlayerGoals(players: MatchPlayerStats[]) {
  return players.reduce((total, player) => total + player.goals, 0)
}

export function validMatchOpponent(opponent: string) {
  const length = opponent.trim().length
  return length > 0 && length <= MAX_OPPONENT_LENGTH
}

export async function saveMatch(
  gateway: Pick<MatchesGateway, 'save'>,
  teamId: string,
  playerIds: string[],
  draft: MatchDraft,
): Promise<MatchSaveResult | 'invalid-match' | 'invalid-player' | 'invalid-score'> {
  const opponent = draft.opponent.trim()
  if (!validMatchRound(draft.round) || !validMatchOpponent(opponent)) return 'invalid-match'
  if (!validMatchScore(draft.teamGoals) || !validMatchScore(draft.opponentGoals)) return 'invalid-score'

  const roster = new Set(playerIds)
  const seen = new Set<string>()
  const players: MatchPlayerStats[] = []
  for (const stats of draft.players) {
    const { playerId, minutes, goals, yellowCards, redCards, rating } = stats
    const note = stats.note.trim()
    if (!roster.has(playerId) || seen.has(playerId) || note.length > MAX_MATCH_NOTE_LENGTH
      || !isIntegerInRange(minutes, 0, MAX_MATCH_NUMBER)
      || !isIntegerInRange(goals, 0, MAX_MATCH_NUMBER)
      || !isIntegerInRange(yellowCards, 0, 2) || !isIntegerInRange(redCards, 0, 1)
      || (minutes === 0 && (goals > 0 || rating !== null))
      || (rating !== null && !isIntegerInRange(rating, 1, 10))) return 'invalid-player'

    seen.add(playerId)
    if (minutes > 0 || yellowCards > 0 || redCards > 0 || note) players.push({ ...stats, note })
  }
  if (sumPlayerGoals(players) !== draft.teamGoals) return 'goals-mismatch'
  return gateway.save(teamId, { ...draft, opponent, players })
}
