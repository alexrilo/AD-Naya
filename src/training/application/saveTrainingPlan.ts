import type { TrainingGateway, TrainingGatewayError, TrainingPlanInput } from './trainingGateway'
import { emptyTacticalBoard } from '../../shared/application/tacticalBoard'

export const MAX_EXERCISE_NAME_LENGTH = 120
export const MAX_EXERCISE_DESCRIPTION_LENGTH = 2000

export type SaveTrainingError = TrainingGatewayError | 'invalid-date' | 'invalid-exercise'

export async function saveTrainingPlan(
  gateway: Pick<TrainingGateway, 'save'>,
  plan: TrainingPlanInput,
): Promise<SaveTrainingError | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(plan.date) || plan.date.startsWith('0000')) return 'invalid-date'

  const date = new Date(`${plan.date}T00:00:00Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== plan.date) return 'invalid-date'

  const exercises = plan.exercises.map(({ id, name, description, board }) => ({
    id, name: name.trim(), description: description.trim(),
    board: board ?? emptyTacticalBoard,
  }))
  const invalidExercise = exercises.some(({ name, description }) =>
    !name || name.length > MAX_EXERCISE_NAME_LENGTH || description.length > MAX_EXERCISE_DESCRIPTION_LENGTH,
  )

  if (invalidExercise) return 'invalid-exercise'
  return gateway.save({ ...plan, exercises })
}
