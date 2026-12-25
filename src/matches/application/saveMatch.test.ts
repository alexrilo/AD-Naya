import { expect, it, vi } from 'vitest'
import { saveMatch } from './saveMatch'
import type { MatchDraft } from './matchesGateway'

const draft: MatchDraft = { id: 'match', revision: 0, round: 7, opponent: '  CD Alameda  ', teamGoals: 2, opponentGoals: 1, players: [
  { playerId: 'p1', minutes: 70, goals: 2, yellowCards: 1, redCards: 0, rating: 8, note: ' Buen desmarque. ' },
  { playerId: 'p2', minutes: 0, goals: 0, yellowCards: 0, redCards: 0, rating: null, note: '' },
] }

it.each([0, 1, 3])('rejects a team score of %i when the players scored two', async (teamGoals) => {
  const save = vi.fn()
  expect(await saveMatch({ save }, 'team', ['p1', 'p2'], { ...draft, teamGoals })).toBe('goals-mismatch')
  expect(save).not.toHaveBeenCalled()
})

it('requires both scores and accepts a goalless draw', async () => {
  const save = vi.fn().mockResolvedValue('saved')
  for (const scores of [{ teamGoals: null }, { opponentGoals: null }, { opponentGoals: 1.5 }]) {
    expect(await saveMatch({ save }, 'team', ['p1', 'p2'], { ...draft, ...scores })).toBe('invalid-score')
  }
  expect(save).not.toHaveBeenCalled()
  expect(await saveMatch({ save }, 'team', [], { ...draft, teamGoals: 0, opponentGoals: 0, players: [] })).toBe('saved')
})

it('normalizes the rival and observations and omits unused stat lines', async () => {
  const save = vi.fn().mockResolvedValue('saved')
  expect(await saveMatch({ save }, 'team', ['p1', 'p2'], draft)).toBe('saved')
  expect(save).toHaveBeenCalledWith('team', {
    ...draft, opponent: 'CD Alameda', players: [{ ...draft.players[0], note: 'Buen desmarque.' }],
  })
})

it.each([
  { minutes: 0, goals: 0, rating: 8 },
  { minutes: 0, goals: 1, rating: null },
  { rating: 11 },
  { yellowCards: 3 },
  { redCards: 2 },
  { minutes: 20.5 },
  { playerId: 'other' },
])('rejects invalid stats %j', async (changes) => {
  const save = vi.fn()
  expect(await saveMatch({ save }, 'team', ['p1', 'p2'], {
    ...draft, players: [{ ...draft.players[0], ...changes }],
  })).toBe('invalid-player')
  expect(save).not.toHaveBeenCalled()
})

it('rejects a missing rival or invalid round', async () => {
  const save = vi.fn()
  expect(await saveMatch({ save }, 'team', [], { ...draft, opponent: ' ' })).toBe('invalid-match')
  expect(await saveMatch({ save }, 'team', [], { ...draft, round: 0 })).toBe('invalid-match')
  expect(save).not.toHaveBeenCalled()
})
