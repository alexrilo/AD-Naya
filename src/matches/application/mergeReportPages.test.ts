import { expect, it } from 'vitest'
import { mergeReportPages } from './mergeReportPages'
import { proposeReportStats } from './matchReport'

it('uses player icons once when the sidebar is cropped and the changes end before technical staff', () => {
  const report = mergeReportPages([
    { players: [], goals: [], sections: ['substitutions'],
      changes: [{ incoming: 'GARCIA, HUGO', outgoing: 'LOPEZ, ANA', minute: 63 }] },
    { players: [{ name: 'GARCIA, HUGO', lineup: 'substitute', goals: 1 }], changes: [], goals: [], sections: ['substitute'] },
    { players: [{ name: 'LOPEZ, ANA', lineup: 'starter', goals: 2 }], changes: [], sections: ['starter'],
      goals: [{ teamGoals: 1, opponentGoals: 0, name: 'LOPEZ, ANA' }] },
    { players: [], goals: [], changes: [], details: { score: { teamGoals: 3, opponentGoals: 2, source: 'result' } } },
  ])
  expect(report.details?.score).toEqual({ teamGoals: 3, opponentGoals: 2, source: 'result' })
  expect(proposeReportStats(report, [], 90).suggestions.map(({ stats }) => stats)).toEqual([
    { minutes: 63, goals: 2 }, { minutes: 27, goals: 1 },
  ])
})

it('combines lineups, separate goal rows and overlapping substitutions from the same acta', () => {
  const report = mergeReportPages([
    {
      details: { round: 7, opponent: 'CD Alameda' },
      players: [{ name: 'MARTÍN RUIZ, ALEX', lineup: 'starter', yellowCards: 1 }],
      goals: [{ teamGoals: 1, opponentGoals: 0, name: 'GARCÍA, HUGO' }],
      changes: [],
    },
    {
      players: [{ name: 'MARTIN RUIX ALEX', lineup: 'starter', yellowCards: 1 },
        { name: 'GARCÍA, HUGO', lineup: 'substitute' }],
      goals: [{ teamGoals: 1, opponentGoals: 0, name: 'GARCÍA HUGO' },
        { teamGoals: 1, opponentGoals: 1, name: 'Rival' }],
      changes: [{ incoming: 'GARCÍA HUGO', outgoing: 'MARTIN RUIZ ALEX', minute: null }],
      sections: ['substitutions'],
    },
    {
      players: [],
      goals: [{ teamGoals: 2, opponentGoals: 1, name: 'GARCÍA HUGO' }],
      changes: [{ incoming: 'GARCÍA, HUGO', outgoing: 'MARTÍN RUIZ, ALEX', minute: 70 }],
      sections: ['technical'],
    },
  ])
  expect(report.details).toEqual({ round: 7, opponent: 'CD Alameda',
    score: { teamGoals: 2, opponentGoals: 1, source: 'goals' } })
  expect(report.changes).toHaveLength(1)
  expect(proposeReportStats(report, [], 90).suggestions.map(({ stats }) => stats)).toEqual([
    { minutes: 70, yellowCards: 1 }, { minutes: 20, goals: 2 },
  ])
})

it('leaves conflicting minutes and a score with a missing goal pending', () => {
  const change = { incoming: 'García Hugo', outgoing: 'Martín Alex', minute: 70 }
  const report = mergeReportPages([
    { players: [], goals: [{ teamGoals: 2, opponentGoals: 0, name: 'García Hugo' }], changes: [change] },
    { players: [], goals: [], changes: [{ ...change, minute: 75 }] },
  ])
  expect(report.changes).toEqual([{ ...change, minute: null }])
  expect(report.details?.score).toBeUndefined()
  expect(report.players[0].goals).toBeUndefined()
})
