import type { TeamRoster } from '../../rosters/application/rosterGateway'
import type { Coach } from './teamsGateway'

export type TeamDetails =
  | (Extract<TeamRoster, { status: 'ready' }> & { coaches: Coach[] })
  | Exclude<TeamRoster, { status: 'ready' }>

export interface TeamDetailsGateway {
  load(teamId: string, userId: string): Promise<TeamDetails>
}
