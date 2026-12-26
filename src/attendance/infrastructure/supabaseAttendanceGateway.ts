import type { SupabaseClient } from '@supabase/supabase-js'
import { recordedPlayers } from '../../shared/infrastructure/recordedPlayers'
import { readClubRole } from '../../shared/infrastructure/supabaseClubProfile'
import type { AttendanceGateway, AttendanceStatus } from '../application/attendanceGateway'

type AttendanceRow = {
  training_date: string
  attendance_revision: number
  teams: {
    name: string
    players: { id: string; first_name: string; last_name: string; jersey_number: string | null }[]
  }
  training_attendance: { player_id: string; status: AttendanceStatus; rating: number | null; note: string }[]
}

export function createSupabaseAttendanceGateway(client: SupabaseClient): AttendanceGateway {
  const playerNameOrder = new Intl.Collator('es')

  return {
    async load(teamId, planId, userId) {
      try {
        const [plan, profile] = await Promise.all([
          client.from('training_plans')
            .select('training_date,attendance_revision,teams!inner(name,players(id,first_name,last_name,jersey_number)),training_attendance(player_id,status,rating,note)')
            .eq('team_id', teamId)
            .eq('id', planId)
            .maybeSingle()
            .overrideTypes<AttendanceRow, { merge: false }>(),
          readClubRole(client, userId),
        ])
        if (['PGRST200', '42703', '42P01'].includes(plan.error?.code ?? '')) return { status: 'setup-required' }
        if (plan.error || profile.error) return { status: 'unavailable' }
        if (!plan.data || !profile.data) return { status: 'not-found' }

        const data = plan.data
        return {
          status: 'ready',
          sheet: {
            teamId, planId,
            revision: data.attendance_revision,
            date: data.training_date,
            teamName: data.teams.name,
            role: profile.data.role,
            players: await recordedPlayers(client, teamId, data.teams.players
              .toSorted((a, b) => playerNameOrder.compare(a.last_name, b.last_name)
                || playerNameOrder.compare(a.first_name, b.first_name) || a.id.localeCompare(b.id))
              .map(({ id, first_name, last_name, jersey_number }) => ({
                id, name: `${first_name} ${last_name}`, jerseyNumber: jersey_number,
              })), data.training_attendance),
            entries: data.training_attendance.map(({ player_id, status, rating, note }) => ({
              playerId: player_id, status, rating, note,
            })),
          },
        }
      } catch {
        return { status: 'unavailable' }
      }
    },

    async save(teamId, planId, revision, entries) {
      try {
        const { data, error } = await client.rpc('save_training_attendance', {
          p_team_id: teamId, p_plan_id: planId, p_revision: revision,
          p_entries: entries.map(({ playerId, status, rating, note }) => ({ player_id: playerId, status, rating, note })),
        })
        if (error?.code === 'PT409') return { status: 'conflict' }
        if (error?.code === '42501') return { status: 'forbidden' }
        if (error || typeof data !== 'number') return { status: 'unavailable' }
        return { status: 'saved', revision: data }
      } catch {
        return { status: 'unavailable' }
      }
    },
  }
}
