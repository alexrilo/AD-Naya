import type { RosterPlayer } from '../../shared/application/tacticalBoard'
import type { MatchDraft, MatchPlayerStats } from './matchesGateway'

export type ReportSide = 'left' | 'right'
export type ReportPlayer = {
  name: string
  lineup: 'starter' | 'substitute'
  goals?: number
  yellowCards?: number
  redCards?: number
  dismissal?: number
}
export type ReportChange = { incoming: string; outgoing: string; minute: number | null }
type MatchFields = Pick<MatchDraft, 'round' | 'opponent' | 'teamGoals' | 'opponentGoals'>
export type ReportScore = { teamGoals: number; opponentGoals: number; source: 'result' | 'goals' }
export type ReportMatchDetails = Partial<Pick<MatchFields, 'round' | 'opponent'>> & { score?: ReportScore }
export type MatchReport = {
  players: ReportPlayer[]
  changes: ReportChange[]
  hasSubstitutions: boolean
  details?: ReportMatchDetails
}
export type ImportedStats = Partial<Pick<MatchPlayerStats, 'minutes' | 'goals' | 'yellowCards' | 'redCards'>>
export type ReportSuggestion = { name: string; playerId: string; stats: ImportedStats }

export function combineReportDetails(pages: ReportMatchDetails[]): ReportMatchDetails {
  const rounds = new Set(pages.flatMap(({ round }) => round === undefined ? [] : [round]))
  const scores = pages.flatMap(({ score }) => score ? [score] : [])
  const official = scores.filter(({ source }) => source === 'result')
  const score = official.length
    ? official.find((candidate) => official.every(({ teamGoals, opponentGoals }) =>
      teamGoals === candidate.teamGoals && opponentGoals === candidate.opponentGoals))
    : scores.find((candidate) => scores.every(({ teamGoals, opponentGoals }) =>
      teamGoals <= candidate.teamGoals && opponentGoals <= candidate.opponentGoals))
  return {
    round: rounds.size === 1 ? [...rounds][0] : undefined,
    opponent: pages.find(({ opponent }) => opponent)?.opponent,
    score,
  }
}

export function applyReportDetails(current: MatchFields, details: ReportMatchDetails): MatchFields {
  return {
    round: current.round || details.round || 0,
    opponent: current.opponent.trim() ? current.opponent : details.opponent ?? '',
    teamGoals: current.teamGoals ?? details.score?.teamGoals ?? null,
    opponentGoals: current.opponentGoals ?? details.score?.opponentGoals ?? null,
  }
}

function nameWords(name: string) {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().replace(/[^A-Z]+/g, ' ')
    .trim().split(/\s+/).filter(Boolean)
}

export function normalizeReportName(name: string) {
  return nameWords(name).sort().join(' ')
}

export function reportPlayerName(name: string) {
  const parts = /^([^,]+),([^,]+)$/.exec(name)
  if (!parts) return { firstName: '', lastName: '' }

  const format = (words: string) => {
    const text = words.trim().replace(/\s+/g, ' ')
    return text === text.toLocaleUpperCase('es')
      ? text.toLocaleLowerCase('es').replace(/\p{L}+/gu, (word) => word[0].toLocaleUpperCase('es') + word.slice(1))
      : text
  }
  return { firstName: format(parts[2]), lastName: format(parts[1]) }
}

function editDistance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + Number(a[i - 1] !== b[j - 1]))
    }
    row = next
  }
  return row[b.length]
}

export function isRepeatedReportName(first: string, second: string) {
  const firstName = normalizeReportName(first)
  const secondName = normalizeReportName(second)
  const firstWords = firstName.split(' ')
  const secondWords = secondName.split(' ')
  return firstWords.length === secondWords.length && firstWords.length >= 3
    && new Set(firstWords.filter((word) => secondWords.includes(word))).size >= 2
    && editDistance(firstName, secondName) === 1
}

export function matchReportName<T>(
  name: string, candidates: T[], nameOf: (item: T) => string, { allowShorterNames = false } = {},
) {
  const words = nameWords(name).sort()
  const key = words.join(' ')
  if (!key) return undefined
  const firstNames = nameWords(name.split(',')[1] ?? '')
  const ranked = candidates.map((item) => {
    const rosterOrder = nameWords(nameOf(item))
    const candidateWords = [...rosterOrder].sort()
    const other = candidateWords.join(' ')
    const matchedWords = words.map((word) => candidateWords.find((candidate) => word === candidate
      || (word.length >= 5 && editDistance(word, candidate) === 1)))
    const truncated = words.length >= 3 && candidateWords.length === words.length + 1
      && matchedWords.every(Boolean) && new Set(matchedWords).size === words.length
    const distance = editDistance(key, other) / Math.max(key.length, other.length)
    if (allowShorterNames && candidateWords.length >= 2 && candidateWords.length === words.length - 1
      && new Set(candidateWords).size === candidateWords.length && candidateWords.every((word) => words.includes(word))
      && firstNames.every((word, index) => word === rosterOrder[index])) {
      return { item, distance: Math.min(distance, 0.12), compatible: true }
    }
    const adjusted = truncated ? Math.min(distance, 0.15) : distance
    const tolerance = key.length >= 24 ? 0.23 : key.length >= 12 ? 0.17 : 0
    return { item, distance: adjusted, compatible: adjusted <= tolerance }
  }).sort((a, b) => a.distance - b.distance)
  const best = ranked[0]
  if (!best || (ranked[1] && ranked[1].distance - best.distance < 0.1)) return undefined
  return best.compatible ? best.item : undefined
}

export function proposeReportStats(report: MatchReport, roster: RosterPlayer[], duration: number | null) {
  const intervals = new Map<ReportPlayer, { start: number | null; end: number | null }>()
  for (const player of report.players) {
    intervals.set(player, { start: player.lineup === 'starter' ? 0 : null, end: player.dismissal ?? null })
  }
  let usable = report.hasSubstitutions && duration !== null && Number.isInteger(duration) && duration > 0
  for (const change of report.changes) {
    const incoming = matchReportName(change.incoming, report.players, (player) => player.name)
    const outgoing = matchReportName(change.outgoing, report.players, (player) => player.name)
    const enter = incoming && intervals.get(incoming)
    const leave = outgoing && intervals.get(outgoing)
    if (!enter || !leave || !change.minute || !Number.isInteger(change.minute) || duration === null || change.minute > duration
      || enter.start !== null || leave.start === null || leave.end !== null || leave.start > change.minute) {
      usable = false
      continue
    }
    enter.start = change.minute
    leave.end = change.minute
  }

  const suggestions = report.players.map((player): ReportSuggestion => {
    const { goals, yellowCards, redCards } = player
    const stats: ImportedStats = { goals, yellowCards, redCards }
    const interval = intervals.get(player)!
    if (usable && duration !== null && interval.start !== null && (!player.redCards || player.dismissal !== undefined)) {
      const end = interval.end ?? duration
      if (end <= duration && end > interval.start) stats.minutes = end - interval.start
    }
    const match = matchReportName(player.name, roster, (item) => item.name, { allowShorterNames: true })
    return { name: player.name, playerId: match?.id ?? '', stats }
  })
  const counts = new Map<string, number>()
  for (const { playerId } of suggestions) {
    if (playerId) counts.set(playerId, (counts.get(playerId) ?? 0) + 1)
  }
  return {
    suggestions: suggestions.map((row) => (counts.get(row.playerId) ?? 0) > 1 ? { ...row, playerId: '' } : row),
    minutesAvailable: usable,
  }
}

export function applyReportStats(players: MatchPlayerStats[], suggestions: ReportSuggestion[]) {
  const selected = new Map(suggestions.filter(({ playerId }) => playerId).map((item) => [item.playerId, item.stats]))
  return players.map((player) => {
    const stats = selected.get(player.playerId)
    if (!stats) return player
    const updated = { ...player }
    for (const field of ['minutes', 'goals', 'yellowCards', 'redCards'] as const) {
      const value = stats[field]
      if (value !== undefined) updated[field] = value
    }
    if (updated.minutes === 0) updated.rating = null
    return updated
  })
}
