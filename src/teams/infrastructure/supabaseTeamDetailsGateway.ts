import type { SupabaseClient } from '@supabase/supabase-js'
import type { RosterGateway } from '../../rosters/application/rosterGateway'
import type { TeamDetailsGateway } from '../application/teamDetailsGateway'
import type { Coach } from '../application/teamsGateway'

export function createSupabaseTeamDetailsGateway(client: SupabaseClient, roster: Pick<RosterGateway, 'load'>): TeamDetailsGateway {
  return {
    async load(teamId, userId) {
      try {
        const team = await roster.load(teamId, userId)
        if (team.status !== 'ready') return team

        const { data, error } = await client.rpc('get_team_coaches', { p_team_id: teamId })
          .overrideTypes<Coach[], { merge: false }>()
        if (error?.code === 'PGRST202' || error?.code === '42883') return { status: 'setup-required' }
        if (error || !Array.isArray(data)) return { status: 'unavailable' }
        return { ...team, coaches: data }
      } catch {
        return { status: 'unavailable' }
      }
    },
  }
}
