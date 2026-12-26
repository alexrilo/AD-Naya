import type { MedicalNoticeGateway } from './medicalNotice'
import type { ClubRole } from '../../shared/application/clubRole'

export type Player = {
  id: string
  firstName: string
  lastName: string
  jerseyNumber: string | null
  email: string | null
  medicalExpiresOn?: string | null
}

export type PlayerInput = Omit<Player, 'id'> & {
  id: string | null
  teamId: string
}

export type TeamRoster =
  | { status: 'ready'; role: ClubRole; team: { id: string; name: string }; players: Player[] }
  | { status: 'not-found' | 'setup-required' | 'unavailable' }

export type PlayerGatewayError = 'forbidden' | 'unavailable'
export type RemovePlayerResult = 'removed' | 'setup-required' | PlayerGatewayError

export interface RosterGateway {
  medicalNotice: MedicalNoticeGateway
  load(teamId: string, userId: string): Promise<TeamRoster>
  save(player: PlayerInput): Promise<Player | PlayerGatewayError>
  remove(teamId: string, playerId: string): Promise<RemovePlayerResult>
}
