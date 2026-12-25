import { expect, it, vi } from 'vitest'
import { saveAttendance } from './saveAttendance'
import type { AttendanceSheet } from './attendanceGateway'

const sheet: AttendanceSheet = {
  teamId: 'team', planId: 'plan', revision: 0, date: '2026-12-10', teamName: 'Cadete A', role: 'coach',
  players: [
    { id: 'a', name: 'Alex Martín', jerseyNumber: '8' },
    { id: 'b', name: 'Dani López', jerseyNumber: null },
  ],
  entries: [],
}

it('saves marked players and pending observations, omitting untouched players', async () => {
  const save = vi.fn().mockResolvedValue({ status: 'saved', revision: 1 })
  expect(await saveAttendance({ save }, sheet, [
    { playerId: 'a', status: 'pending', rating: null, note: '  Avisó antes de la sesión.  ' },
    { playerId: 'b', status: 'pending', rating: null, note: ' ' },
  ])).toEqual({ status: 'saved', revision: 1 })
  expect(save).toHaveBeenCalledWith('team', 'plan', 0, [
    { playerId: 'a', status: 'pending', rating: null, note: 'Avisó antes de la sesión.' },
  ])
})

it.each([
  { playerId: 'a', status: 'absent', rating: 7, note: '' },
  { playerId: 'a', status: 'present', rating: 11, note: '' },
  { playerId: 'a', status: 'present', rating: 6.5, note: '' },
  { playerId: 'x', status: 'present', rating: 7, note: '' },
] as const)('rejects invalid entries before reaching the gateway', async (entry) => {
  const save = vi.fn()
  expect(await saveAttendance({ save }, sheet, [entry])).toEqual({ status: 'invalid' })
  expect(save).not.toHaveBeenCalled()
})
