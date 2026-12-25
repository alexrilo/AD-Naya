import type { ClubRole } from '../../shared/application/clubRole'
import type { CoachRegistrationGateway } from './registerCoach'

export type Coach = {
  id: string
  name: string
}

export type Team = {
  id: string
  name: string
  coachIds: string[]
}

export type TeamInput = Omit<Team, 'id'> & { id: string | null }

export type TeamsDashboard =
  | { status: 'ready'; role: ClubRole; teams: Team[]; coaches: Coach[] }
  | { status: 'unassigned' | 'setup-required' | 'unavailable' }

export type TeamGatewayError = 'duplicate-name' | 'invalid-coach' | 'forbidden' | 'unavailable'

export interface TeamsGateway extends CoachRegistrationGateway {
  load(userId: string): Promise<TeamsDashboard>
  save(team: TeamInput): Promise<TeamGatewayError | null>
}
