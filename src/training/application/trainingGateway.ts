import type { ClubRole } from '../../shared/application/clubRole'
import type { RosterPlayer, TacticalBoard } from '../../shared/application/tacticalBoard'

export type ExerciseInput = {
  id: string | null
  name: string
  description: string
  board: TacticalBoard
}

export type TrainingPlan = {
  id: string
  revision: number
  date: string
  createdBy: string | null
  exercises: (ExerciseInput & { id: string })[]
}

export type TrainingPlanInput = {
  id: string | null
  revision: number | null
  teamId: string
  date: string
  exercises: ExerciseInput[]
}

export type TeamTrainingPlans =
  | { status: 'ready'; role: ClubRole; team: { id: string; name: string }; players: RosterPlayer[]; plans: TrainingPlan[] }
  | { status: 'not-found' | 'setup-required' | 'unavailable' }

export type TrainingGatewayError = 'conflict' | 'forbidden' | 'unavailable'

export interface TrainingGateway {
  load(teamId: string, userId: string): Promise<TeamTrainingPlans>
  save(plan: TrainingPlanInput): Promise<TrainingGatewayError | null>
}
