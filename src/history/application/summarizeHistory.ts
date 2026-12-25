import type { MatchHistoryEntry, TrainingHistoryEntry } from './historyGateway'

type MatchStats = Pick<MatchHistoryEntry, 'minutes' | 'goals' | 'yellowCards' | 'redCards' | 'rating'>

function averageRating(entries: { rating: number | null }[]) {
  let total = 0
  let count = 0
  for (const { rating } of entries) {
    if (rating === null) continue
    total += rating
    count++
  }
  return count ? total / count : null
}

export function summarizeHistory(matches: MatchStats[], trainings: Pick<TrainingHistoryEntry, 'status' | 'rating'>[]) {
  const summary = { played: 0, minutes: 0, goals: 0, yellowCards: 0, redCards: 0, present: 0, absent: 0, pending: 0 }

  for (const match of matches) {
    if (match.minutes > 0) summary.played++
    summary.minutes += match.minutes
    summary.goals += match.goals
    summary.yellowCards += match.yellowCards
    summary.redCards += match.redCards
  }
  for (const training of trainings) summary[training.status]++

  return { ...summary, matchAverage: averageRating(matches), trainingAverage: averageRating(trainings) }
}
