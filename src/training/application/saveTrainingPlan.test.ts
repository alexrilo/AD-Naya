import { describe, expect, it, vi } from 'vitest'
import { saveTrainingPlan } from './saveTrainingPlan'
import { emptyTacticalBoard } from '../../shared/application/tacticalBoard'

const draft = {
  id: null, revision: null, teamId: 'cadete-a', date: '2026-12-10',
  exercises: [
    { id: null, name: '  Pases en triángulo ', description: ' Practicar el control orientado. ', board: emptyTacticalBoard },
    { id: null, name: 'Posesión', description: '', board: emptyTacticalBoard },
  ],
}

describe('saveTrainingPlan', () => {
  it('saves the team, date and normalized exercises in order', async () => {
    const save = vi.fn().mockResolvedValue(null)
    await expect(saveTrainingPlan({ save }, draft)).resolves.toBeNull()
    expect(save).toHaveBeenCalledWith({
      ...draft,
      exercises: [
        { id: null, name: 'Pases en triángulo', description: 'Practicar el control orientado.', board: emptyTacticalBoard },
        draft.exercises[1],
      ],
    })
  })

  it.each(['', '2026-02-29', '2026-11-31', '0000-01-01'])('rejects invalid date %s', async (date) => {
    const save = vi.fn()
    await expect(saveTrainingPlan({ save }, { ...draft, date })).resolves.toBe('invalid-date')
    expect(save).not.toHaveBeenCalled()
  })

  it('rejects an added exercise without a name', async () => {
    const save = vi.fn()
    await expect(saveTrainingPlan({ save }, {
      ...draft, exercises: [{ id: null, name: ' ', description: '', board: emptyTacticalBoard }],
    })).resolves.toBe('invalid-exercise')
    expect(save).not.toHaveBeenCalled()
  })

  it('lets the coach save the date before preparing exercises', async () => {
    const save = vi.fn().mockResolvedValue(null)
    await expect(saveTrainingPlan({ save }, { ...draft, exercises: [] })).resolves.toBeNull()
    expect(save).toHaveBeenCalledWith({ ...draft, exercises: [] })
  })
})
