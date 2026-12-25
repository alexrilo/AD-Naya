import { combineReportDetails, isRepeatedReportName, matchReportName, normalizeReportName } from './matchReport'
import type { MatchReport, ReportChange, ReportMatchDetails, ReportPlayer } from './matchReport'

export type ReportSection = 'starter' | 'substitute' | 'substitutions' | 'technical'
export type ReportGoal = { teamGoals: number; opponentGoals: number; name: string }
export type ReportPage = {
  players: ReportPlayer[]
  changes: ReportChange[]
  goals: ReportGoal[]
  sections?: ReportSection[]
  details?: ReportMatchDetails
}

export function mergeReportPages(pages: ReportPage[]): MatchReport {
  const players = new Map<string, ReportPlayer>()
  const changes = new Map<string, { change: ReportChange; minutes: Set<number> }>()
  const goals = new Map<string, ReportGoal[]>()
  const sections = new Set(pages.flatMap((page) => page.sections ?? []))
  const details = combineReportDetails(pages.flatMap((page) => page.details ? [page.details] : []))

  for (const page of pages) {
    const earlier = [...players.values()]
    const pageNames = new Set(page.players.map(({ name }) => normalizeReportName(name)))
    for (const player of page.players) {
      const key = normalizeReportName(player.name)
      const copies = players.has(key) ? [] : earlier.filter((candidate) =>
        player.lineup === candidate.lineup && !pageNames.has(normalizeReportName(candidate.name))
        && isRepeatedReportName(player.name, candidate.name)
        && !page.players.some((other) => player !== other && isRepeatedReportName(other.name, candidate.name)))
      const existing = players.get(key) ?? (copies.length === 1 ? copies[0] : undefined)
      if (!existing) {
        players.set(key, { ...player })
        continue
      }
      if (player.lineup === 'starter') existing.lineup = 'starter'
      for (const field of ['goals', 'yellowCards', 'redCards'] as const) {
        if (player[field] !== undefined) existing[field] = Math.max(existing[field] ?? 0, player[field])
      }
      existing.dismissal ??= player.dismissal
    }

    for (const change of page.changes) {
      const key = [change.incoming, change.outgoing].map(normalizeReportName).join('/')
      const entry = changes.get(key) ?? { change, minutes: new Set<number>() }
      if (change.minute !== null) entry.minutes.add(change.minute)
      changes.set(key, entry)
    }

    for (const goal of page.goals) {
      const key = `${goal.teamGoals}:${goal.opponentGoals}`
      const observations = goals.get(key) ?? []
      observations.push(goal)
      goals.set(key, observations)
    }
  }

  const substitutions = [...changes.values()].map(({ change, minutes }) => ({
    ...change, minute: minutes.size === 1 ? [...minutes][0] : null,
  }))
  const lineup = [...players.values()].sort((a, b) => Number(a.lineup === 'substitute') - Number(b.lineup === 'substitute'))
  for (const { incoming } of substitutions) {
    if (normalizeReportName(incoming).length >= 8 && !matchReportName(incoming, lineup, (player) => player.name)) {
      lineup.push({ name: incoming, lineup: 'substitute' })
    }
  }

  const timeline = [...goals.values()].sort(([a], [b]) => (a.teamGoals + a.opponentGoals) - (b.teamGoals + b.opponentGoals))
  let teamGoals = 0
  let opponentGoals = 0
  let matchedRows = 0
  const timelineGoals = new Map<ReportPlayer, number>()
  for (const observations of timeline) {
    const [score] = observations
    const teamIncrease = score.teamGoals - teamGoals
    const opponentIncrease = score.opponentGoals - opponentGoals
    if (teamIncrease + opponentIncrease !== 1 || teamIncrease < 0 || opponentIncrease < 0
      || (details.score && (score.teamGoals > details.score.teamGoals || score.opponentGoals > details.score.opponentGoals))) break
    if (teamIncrease === 1) {
      const scorers = new Set(observations.map(({ name }) => matchReportName(name, lineup, (player) => player.name)).filter(Boolean))
      if (scorers.size === 1) {
        const [scorer] = scorers
        if (scorer) timelineGoals.set(scorer, (timelineGoals.get(scorer) ?? 0) + 1)
      }
    }
    teamGoals = score.teamGoals
    opponentGoals = score.opponentGoals
    matchedRows++
  }
  // The same goal appears below the player's name and again in the score progression.
  for (const [player, total] of timelineGoals) player.goals = Math.max(player.goals ?? 0, total)
  const attributed = lineup.reduce((sum, player) => sum + (player.goals ?? 0), 0)
  if (!details.score && matchedRows > 0 && matchedRows === timeline.length && attributed <= teamGoals) {
    details.score = { teamGoals, opponentGoals, source: 'goals' }
  }

  return {
    players: lineup, changes: substitutions, details,
    hasSubstitutions: sections.has('substitutions') && (substitutions.length > 0 || sections.has('technical'))
      && substitutions.every(({ incoming, outgoing }) => Boolean(incoming && outgoing)),
  }
}
