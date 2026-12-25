import type { SupabaseClient } from '@supabase/supabase-js'
import type { AttendanceStatus } from '../../attendance/application/attendanceGateway'
import { readClubRole } from '../../shared/infrastructure/supabaseClubProfile'
import type { HistoryGateway } from '../application/historyGateway'

type PlayerRow = { id: string; first_name: string; last_name: string; jersey_number: string | null; teams: { name: string } }

type MatchRow = {
  match_id: string
  minutes: number
  goals: number
  yellow_cards: number
  red_cards: number
  rating: number | null
  note: string
  team_matches: { round: number; opponent: string; team_goals: number | null; opponent_goals: number | null }
}

type TrainingRow = {
  plan_id: string
  status: AttendanceStatus
  rating: number | null
  note: string
  training_plans: { training_date: string }
}

const setupErrors = ['PGRST200', 'PGRST205', '42P01', '42703']
const pageSize = 250

// Each record ID is unique within one player's history, so a cursor keeps
// subsequent pages independent of rows being added or removed before it.
async function readAll<Row>(query: (cursor: string | undefined) => PromiseLike<{
  data: Row[] | null
  error: { code: string } | null
}>, idOf: (row: Row) => string) {
  const rows: Row[] = []
  let cursor: string | undefined
  for (;;) {
    const { data, error } = await query(cursor)
    if (error) return { rows, error }
    if (!data?.length) return { rows, error: null }
    rows.push(...data)
    cursor = idOf(data[data.length - 1])
  }
}

export function createSupabaseHistoryGateway(client: SupabaseClient): HistoryGateway {
  return {
    async load(teamId, playerId, userId) {
      try {
        const [player, profile] = await Promise.all([
          client.from('players')
            .select('id,first_name,last_name,jersey_number,teams!inner(name)')
            .eq('team_id', teamId).eq('id', playerId)
            .maybeSingle().overrideTypes<PlayerRow, { merge: false }>(),
          readClubRole(client, userId),
        ])
        if (player.error && setupErrors.includes(player.error.code)) return { status: 'setup-required' }
        if (player.error || profile.error) return { status: 'unavailable' }
        if (!player.data || !profile.data) return { status: 'not-found' }

        const [matches, trainings] = await Promise.all([
          readAll<MatchRow>((cursor) => {
            const query = client.from('match_player_stats')
              .select('match_id,minutes,goals,yellow_cards,red_cards,rating,note,team_matches!inner(round,opponent,team_goals,opponent_goals)')
              .eq('team_id', teamId).eq('player_id', playerId).order('match_id').limit(pageSize)
            return (cursor ? query.gt('match_id', cursor) : query).overrideTypes<MatchRow[], { merge: false }>()
          }, (row) => row.match_id),
          readAll<TrainingRow>((cursor) => {
            const query = client.from('training_attendance')
              .select('plan_id,status,rating,note,training_plans!inner(training_date)')
              .eq('team_id', teamId).eq('player_id', playerId).order('plan_id').limit(pageSize)
            return (cursor ? query.gt('plan_id', cursor) : query).overrideTypes<TrainingRow[], { merge: false }>()
          }, (row) => row.plan_id),
        ])

        const errors = [matches.error, trainings.error]
        if (errors.some((error) => error && setupErrors.includes(error.code))) return { status: 'setup-required' }
        if (errors.some(Boolean)) return { status: 'unavailable' }

        const { id, first_name, last_name, jersey_number, teams } = player.data
        return {
          status: 'ready',
          role: profile.data.role,
          teamName: teams.name,
          player: { id, name: `${first_name} ${last_name}`, jerseyNumber: jersey_number },
          matches: matches.rows.map((row) => ({
            id: row.match_id, round: row.team_matches.round, opponent: row.team_matches.opponent,
            teamGoals: row.team_matches.team_goals, opponentGoals: row.team_matches.opponent_goals,
            minutes: row.minutes, goals: row.goals, yellowCards: row.yellow_cards, redCards: row.red_cards,
            rating: row.rating, note: row.note,
          })).sort((a, b) => b.round - a.round || a.id.localeCompare(b.id)),
          trainings: trainings.rows.map((row) => ({
            id: row.plan_id, date: row.training_plans.training_date, status: row.status, rating: row.rating, note: row.note,
          })).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)),
        }
      } catch {
        return { status: 'unavailable' }
      }
    },
  }
}
