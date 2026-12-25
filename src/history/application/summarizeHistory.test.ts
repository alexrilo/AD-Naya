import { expect, it } from 'vitest'
import { summarizeHistory } from './summarizeHistory'

it('counts recorded participation, while retaining bench cards and keeping pending separate from absence', () => {
  expect(summarizeHistory([
    { minutes: 70, goals: 2, yellowCards: 1, redCards: 0, rating: 7 },
    { minutes: 45, goals: 1, yellowCards: 0, redCards: 0, rating: 8 },
    { minutes: 25, goals: 0, yellowCards: 0, redCards: 0, rating: null },
    { minutes: 0, goals: 0, yellowCards: 0, redCards: 1, rating: null },
  ], [
    { status: 'present', rating: 9 }, { status: 'present', rating: 10 },
    { status: 'present', rating: null }, { status: 'absent', rating: null }, { status: 'pending', rating: null },
  ])).toEqual({
    played: 3, minutes: 140, goals: 3, yellowCards: 1, redCards: 1, present: 3, absent: 1, pending: 1,
    matchAverage: 7.5, trainingAverage: 9.5,
  })
})

it('returns zeroes for a new player', () => {
  expect(summarizeHistory([], [])).toEqual({
    played: 0, minutes: 0, goals: 0, yellowCards: 0, redCards: 0, present: 0, absent: 0, pending: 0,
    matchAverage: null, trainingAverage: null,
  })
})
