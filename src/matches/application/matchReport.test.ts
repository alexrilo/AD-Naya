import { expect, it } from 'vitest'
import { applyReportDetails, applyReportStats, combineReportDetails, proposeReportStats, reportPlayerName } from './matchReport'
import type { MatchReport } from './matchReport'
import { emptyMatchStats } from './saveMatch'

const roster = [
  { id: 'a', name: 'Álex Martín Ruiz', jerseyNumber: '8' },
  { id: 'b', name: 'Hugo Pérez García', jerseyNumber: '9' },
]
const report: MatchReport = {
  hasSubstitutions: true,
  players: [
    { name: 'MARTIN RUIZ, ALEX', lineup: 'starter', yellowCards: 1 },
    { name: 'PEREZ GARCIA HUGO', lineup: 'substitute', goals: 1 },
  ],
  changes: [{ incoming: 'Pérez García, Hugo', outgoing: 'Martín Ruiz, Álex', minute: 70 }],
}

it('matches normalized names and calculates minutes for both parts of a substitution', () => {
  const result = proposeReportStats(report, roster, 90)
  expect(result.minutesAvailable).toBe(true)
  expect(result.suggestions.map(({ playerId, stats }) => [playerId, stats])).toEqual([
    ['a', { yellowCards: 1, minutes: 70 }],
    ['b', { goals: 1, minutes: 20 }],
  ])
})

it('suggests a unique roster player even when the acta includes another surname', () => {
  const shortRoster = [{ ...roster[0], name: 'Alex Martín' }, { ...roster[1], name: 'Hugo Pérez' }]
  const result = proposeReportStats(report, shortRoster, 90)
  expect(result.suggestions.map(({ playerId }) => playerId)).toEqual(['a', 'b'])
})

it('keeps competing abbreviations and repeated proposals for the same roster player unassigned', () => {
  const shortRoster = [{ ...roster[0], name: 'Alex Martín' }, { ...roster[0], id: 'c', name: 'Alex Ruiz' }, roster[1]]
  expect(proposeReportStats(report, shortRoster, null).suggestions.map(({ playerId }) => playerId)).toEqual(['', 'b'])

  const repeated = { ...report, players: [
    ...report.players, { ...report.players[0], name: 'ALEX MARTÍN' },
  ] }
  expect(proposeReportStats(repeated, [shortRoster[0], roster[1]], null).suggestions.map(({ playerId }) => playerId))
    .toEqual(['', 'b', ''])
})

it.each([null, 70.5, 95])('keeps minutes pending when the change at %s cannot be validated', (minute) => {
  const result = proposeReportStats({ ...report, changes: [{ ...report.changes[0], minute }] }, roster, 90)
  expect(result.minutesAvailable).toBe(false)
  expect(result.suggestions[0].stats.minutes).toBeUndefined()
  expect(result.suggestions[1].stats.goals).toBe(1)
})

it('keeps an ambiguous name unassigned and preserves notes and unread fields', () => {
  const result = proposeReportStats(report, [...roster, { ...roster[0], id: 'c' }], null)
  expect(result.suggestions[0].playerId).toBe('')
  const players = [
    { ...emptyMatchStats('a'), minutes: 60, yellowCards: 2 },
    { ...emptyMatchStats('b'), minutes: 50, rating: 7, note: 'Buen partido.' },
  ]
  expect(applyReportStats(players, result.suggestions)).toEqual([
    players[0],
    { ...players[1], goals: 1 },
  ])
})

it('prefills the player fields when the report separates surnames with a comma', () => {
  expect(reportPlayerName('PÉREZ GARCÍA, MARÍA JOSÉ')).toEqual({ firstName: 'María José', lastName: 'Pérez García' })
  expect(reportPlayerName('PÉREZ GARCÍA MARÍA JOSÉ')).toEqual({ firstName: '', lastName: '' })
})

it('combines report pages, prefers a labelled result and keeps fields the coach already entered', () => {
  const details = combineReportDetails([
    { opponent: 'CD Alameda', score: { teamGoals: 1, opponentGoals: 0, source: 'goals' } },
    { round: 7, score: { teamGoals: 2, opponentGoals: 1, source: 'result' } },
  ])
  expect(applyReportDetails({ round: 0, opponent: 'C.D. Alameda B', teamGoals: null, opponentGoals: 0 }, details))
    .toEqual({ round: 7, opponent: 'C.D. Alameda B', teamGoals: 2, opponentGoals: 0 })
})

it('leaves conflicting rounds or incompatible inferred scores pending', () => {
  const pages = combineReportDetails([
    { round: 4, score: { teamGoals: 2, opponentGoals: 0, source: 'goals' } },
    { round: 6, score: { teamGoals: 1, opponentGoals: 1, source: 'goals' } },
  ])
  expect(pages.round).toBeUndefined()
  expect(pages.score).toBeUndefined()
})
