import { FunctionsHttpError } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { readClubRole } from '../../shared/infrastructure/supabaseClubProfile'
import type { Coach, TeamsGateway } from '../application/teamsGateway'

type TeamRow = {
  id: string
  name: string
  team_coaches: { coach_id: string }[]
}

export function createSupabaseTeamsGateway(client: SupabaseClient): TeamsGateway {
  return {
    async registerCoach(credentials) {
      try {
        const { data, error } = await client.functions.invoke<{ code: string }>('register-coach', {
          body: credentials, timeout: 15_000,
        })
        if (!error) return data?.code === 'created' ? 'created' : 'unavailable'
        if (!(error instanceof FunctionsHttpError)) return 'unavailable'

        const response: Response = error.context
        if (response.status === 404) return 'setup-required'
        if (response.status === 401) return 'unauthenticated'
        if (response.status === 403) return 'forbidden'
        const body: { code?: string } | null = await response.json().catch(() => null)
        const code = body?.code
        if (code === 'invalid-name' || code === 'invalid-email' || code === 'invalid-password'
          || code === 'duplicate-email' || code === 'setup-required' || code === 'google-disabled') return code
        return 'unavailable'
      } catch {
        return 'unavailable'
      }
    },

    async load(userId) {
      try {
        const profile = await readClubRole(client, userId)

        if (profile.error?.code === 'PGRST205' || profile.error?.code === '42P01') {
          return { status: 'setup-required' }
        }
        if (profile.error) return { status: 'unavailable' }
        if (!profile.data) return { status: 'unassigned' }

        const role = profile.data.role
        const [teams, coaches] = await Promise.all([
          client.from('teams').select('id,name,team_coaches(coach_id)').order('name')
            .overrideTypes<TeamRow[], { merge: false }>(),
          role === 'director'
            ? client.from('club_profiles').select('id,name').eq('role', 'coach').order('name')
              .overrideTypes<Coach[], { merge: false }>()
            : { data: [], error: null },
        ])

        if (teams.error || coaches.error) return { status: 'unavailable' }

        return {
          status: 'ready',
          role,
          teams: teams.data.map(({ id, name, team_coaches }) => ({
            id, name, coachIds: team_coaches.map(({ coach_id }) => coach_id),
          })),
          coaches: coaches.data,
        }
      } catch {
        return { status: 'unavailable' }
      }
    },

    async save(team) {
      try {
        const { error } = await client.rpc('save_club_team', {
          p_team_id: team.id,
          p_name: team.name,
          p_coach_ids: team.coachIds,
        })

        if (!error) return null
        if (error.code === '23505') return 'duplicate-name'
        if (error.code === '23503') return 'invalid-coach'
        if (error.code === '42501') return 'forbidden'
        return 'unavailable'
      } catch {
        return 'unavailable'
      }
    },
  }
}
