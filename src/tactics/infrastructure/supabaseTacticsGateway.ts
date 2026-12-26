import type { SupabaseClient } from '@supabase/supabase-js'
import { reconcileBoardRoster } from '../../shared/application/tacticalBoard'
import { readClubRole } from '../../shared/infrastructure/supabaseClubProfile'
import type { TacticalBoard } from '../application/editBoard'
import type { TacticsGateway } from '../application/tacticsGateway'

type ExerciseRow = {
  id: string
  name: string
  description: string
  tactical_board: TacticalBoard
  board_revision: number
  training_plans: { teams: { name: string } }
}

type PlayerRow = { id: string; first_name: string; last_name: string; jersey_number: string | null }

export function createSupabaseTacticsGateway(client: SupabaseClient): TacticsGateway {
  return {
    async load(teamId, exerciseId, userId) {
      try {
        const exerciseQuery = client.from('training_exercises')
          .select('id,name,description,tactical_board,board_revision,training_plans!inner(teams!inner(name))')
          .eq('id', exerciseId)
          .eq('training_plans.team_id', teamId)
          .maybeSingle()
          .overrideTypes<ExerciseRow, { merge: false }>()
        const playerQuery = client.from('players')
          .select('id,first_name,last_name,jersey_number')
          .eq('team_id', teamId)
          .order('last_name').order('first_name').order('id')
          .overrideTypes<PlayerRow[], { merge: false }>()

        const [{ data, error }, roster, profile] = await Promise.all([
          exerciseQuery, playerQuery, readClubRole(client, userId),
        ])
        if (error?.code === '42703' || error?.code === '42P01' || error?.code === 'PGRST200') {
          return { status: 'setup-required' }
        }
        if (error || roster.error || profile.error) return { status: 'unavailable' }
        if (!data || !profile.data) return { status: 'not-found' }

        const players = roster.data.map((player) => ({
          id: player.id,
          name: `${player.first_name} ${player.last_name}`,
          jerseyNumber: player.jersey_number,
        }))
        const rosterIds = new Set(players.map(({ id }) => id))

        return {
          status: 'ready',
          role: profile.data.role,
          teamName: data.training_plans.teams.name,
          exercise: { id: data.id, name: data.name, description: data.description },
          players,
          board: reconcileBoardRoster(data.tactical_board, rosterIds),
          revision: data.board_revision,
        }
      } catch {
        return { status: 'unavailable' }
      }
    },

    async save(exerciseId, revision, board) {
      try {
        const { data, error } = await client.from('training_exercises')
          .update({ tactical_board: board })
          .eq('id', exerciseId)
          .eq('board_revision', revision)
          .select('board_revision')
          .maybeSingle()
          .overrideTypes<{ board_revision: number }, { merge: false }>()

        if (error?.code === '23514') return { status: 'invalid-players' }
        if (error?.code === '42501') return { status: 'stale' }
        if (error) return { status: 'unavailable' }
        return data ? { status: 'saved', revision: data.board_revision } : { status: 'stale' }
      } catch {
        return { status: 'unavailable' }
      }
    },
  }
}
