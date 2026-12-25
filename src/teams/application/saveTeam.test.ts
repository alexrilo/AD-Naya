import { describe, expect, it, vi } from 'vitest'
import { saveTeam } from './saveTeam'

describe('saveTeam', () => {
  it('normalizes the name and deduplicates selected coaches', async () => {
    const save = vi.fn().mockResolvedValue(null)
    await expect(saveTeam({ save }, {
      id: null, name: '  Cadete A  ', coachIds: ['coach-a', 'coach-a', 'coach-b'],
    })).resolves.toBeNull()
    expect(save).toHaveBeenCalledWith({
      id: null, name: 'Cadete A', coachIds: ['coach-a', 'coach-b'],
    })
  })

  it.each(['   ', 'x'.repeat(81)])('does not save an invalid name', async (name) => {
    const save = vi.fn()
    await expect(saveTeam({ save }, { id: null, name, coachIds: [] })).resolves.toBe('invalid-name')
    expect(save).not.toHaveBeenCalled()
  })

  it('propagates a conflicting team name', async () => {
    const save = vi.fn().mockResolvedValue('duplicate-name')
    await expect(saveTeam({ save }, {
      id: 'team-a', name: 'Infantil C', coachIds: [],
    })).resolves.toBe('duplicate-name')
  })
})
