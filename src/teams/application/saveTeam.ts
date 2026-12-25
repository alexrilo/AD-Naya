import type { TeamGatewayError, TeamInput, TeamsGateway } from './teamsGateway'

export const MAX_TEAM_NAME_LENGTH = 80

export type SaveTeamError = TeamGatewayError | 'invalid-name'

export async function saveTeam(
  gateway: Pick<TeamsGateway, 'save'>,
  team: TeamInput,
): Promise<SaveTeamError | null> {
  const name = team.name.trim()
  if (!name || name.length > MAX_TEAM_NAME_LENGTH) return 'invalid-name'

  return gateway.save({ ...team, name, coachIds: [...new Set(team.coachIds)] })
}
