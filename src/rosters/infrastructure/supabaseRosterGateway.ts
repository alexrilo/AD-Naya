import { createMedicalNoticeGateway } from './supabaseMedicalNotice'
import type { SupabaseClient } from '@supabase/supabase-js'
import { readClubRole } from '../../shared/infrastructure/supabaseClubProfile'
import type { RosterGateway } from '../application/rosterGateway'

type TeamRosterRow = {
  id: string
  name: string
  players: {
    id: string
    first_name: string
    last_name: string
    jersey_number: string | null
    email: string | null
    player_medical_checks?: { expires_on: string } | null
  }[]
}

export function createSupabaseRosterGateway(client: SupabaseClient): RosterGateway {
  return {
    medicalNotice: createMedicalNoticeGateway(client),
    async load(teamId, userId) {
      try {
        const profile = await readClubRole(client, userId)
        if (profile.error) return { status: 'unavailable' }
        if (!profile.data) return { status: 'not-found' }
        const director = profile.data.role === 'director'
        const { data, error } = await client.from('teams')
          .select(director
            ? 'id,name,players(id,first_name,last_name,jersey_number,email,player_medical_checks(expires_on))'
            : 'id,name,players(id,first_name,last_name,jersey_number,email)')
          .eq('id', teamId)
          .order('last_name', { referencedTable: 'players' })
          .order('first_name', { referencedTable: 'players' })
          .order('id', { referencedTable: 'players' })
          .maybeSingle()
          .overrideTypes<TeamRosterRow, { merge: false }>()

        if (error?.code === 'PGRST200' || error?.code === '42P01' || error?.code === '42703') {
          return { status: 'setup-required' }
        }
        if (error) return { status: 'unavailable' }
        if (!data) return { status: 'not-found' }

        return {
          status: 'ready',
          role: profile.data.role,
          team: { id: data.id, name: data.name },
          players: data.players.map(({ id, first_name, last_name, jersey_number, email, player_medical_checks }) => ({
            id, firstName: first_name, lastName: last_name, jerseyNumber: jersey_number, email,
            ...(director && { medicalExpiresOn: player_medical_checks?.expires_on ?? null }),
          })),
        }
      } catch {
        return { status: 'unavailable' }
      }
    },

    async remove(teamId, playerId) {
      try {
        const { data, error } = await client.from('roster_departures')
          .insert({ team_id: teamId, player_id: playerId }).select('player_id').single()
        if (error?.code === 'PGRST205' || error?.code === '42P01') return 'setup-required'
        if (error?.code === '42501' || error?.code === '23505') return 'forbidden'
        return !error && data?.player_id === playerId ? 'removed' : 'unavailable'
      } catch {
        return 'unavailable'
      }
    },

    async save(player) {
      const fields = {
        first_name: player.firstName,
        last_name: player.lastName,
        jersey_number: player.jerseyNumber,
        email: player.email,
      }

      try {
        if (player.medicalExpiresOn !== undefined) {
          const { data, error } = await client.rpc('save_player_with_medical', {
            p_team_id: player.teamId, p_player_id: player.id,
            p_first_name: player.firstName, p_last_name: player.lastName,
            p_jersey_number: player.jerseyNumber, p_email: player.email, p_expires_on: player.medicalExpiresOn,
          })
          if (error?.code === '42501') return 'forbidden'
          if (error || typeof data !== 'string') return 'unavailable'
          return { ...player, id: data }
        }

        const mutation = player.id
          ? client.from('players').update(fields).eq('id', player.id).eq('team_id', player.teamId)
          : client.from('players').insert({ ...fields, team_id: player.teamId })

        const { data, error } = await mutation.select('id').maybeSingle()

        if (error?.code === '42501' || error?.code === '23503') return 'forbidden'
        if (error) return 'unavailable'
        return data ? { id: data.id, firstName: player.firstName, lastName: player.lastName,
          jerseyNumber: player.jerseyNumber, email: player.email } : 'forbidden'
      } catch {
        return 'unavailable'
      }
    },
  }
}
