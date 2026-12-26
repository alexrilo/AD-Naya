import type { SupabaseClient } from '@supabase/supabase-js'
import { reconcileBoardRoster } from '../../shared/application/tacticalBoard'
import { readClubRole } from '../../shared/infrastructure/supabaseClubProfile'
import type { TrainingGateway } from '../application/trainingGateway'

type TrainingTeamRow = {
  id: string
  name: string
  players: { id: string; first_name: string; last_name: string; jersey_number: string | null }[]
  training_plans: {
    id: string
    revision: number
    training_date: string
    created_by: string | null
    training_exercises: { id: string; position: number; name: string; description: string; tactical_board: import('../../shared/application/tacticalBoard').TacticalBoard }[]
  }[]
}

export function createSupabaseTrainingGateway(client: SupabaseClient): TrainingGateway {
  return {
    async load(teamId, userId) {
      try {
        const plans = client.from('teams')
          .select('id,name,players(id,first_name,last_name,jersey_number),training_plans(id,revision,training_date,created_by,training_exercises(id,position,name,description,tactical_board))')
          .eq('id', teamId)
          .order('training_date', { referencedTable: 'training_plans', ascending: false })
          .order('id', { referencedTable: 'training_plans' })
          .maybeSingle()
          .overrideTypes<TrainingTeamRow, { merge: false }>()

        const [{ data, error }, profile] = await Promise.all([plans, readClubRole(client, userId)])
        if (error?.code === 'PGRST200' || error?.code === '42P01') return { status: 'setup-required' }
        if (error || profile.error) return { status: 'unavailable' }
        if (!data || !profile.data) return { status: 'not-found' }
        const rosterIds = new Set(data.players.map(({ id }) => id))

        return {
          status: 'ready',
          role: profile.data.role,
          team: { id: data.id, name: data.name },
          players: data.players.map(({ id, first_name, last_name, jersey_number }) => ({
            id, name: `${first_name} ${last_name}`.trim(), jerseyNumber: jersey_number,
          })),
          plans: data.training_plans.map((plan) => ({
            id: plan.id,
            revision: plan.revision,
            date: plan.training_date,
            createdBy: plan.created_by,
            exercises: plan.training_exercises.toSorted((a, b) => a.position - b.position)
              .map(({ id, name, description, tactical_board }) => ({
                id, name, description, board: reconcileBoardRoster(tactical_board, rosterIds),
              })),
          })),
        }
      } catch {
        return { status: 'unavailable' }
      }
    },

    async save(plan) {
      try {
        const { error } = await client.rpc('save_training_plan', {
          p_team_id: plan.teamId,
          p_plan_id: plan.id,
          p_revision: plan.revision,
          p_training_date: plan.date,
          p_exercises: plan.exercises.map(({ board, ...exercise }) => ({ ...exercise, board })),
        })

        if (!error) return null
        if (error.code === 'PT409') return 'conflict'
        if (error.code === '42501' || error.code === '23503') return 'forbidden'
        return 'unavailable'
      } catch {
        return 'unavailable'
      }
    },
  }
}
