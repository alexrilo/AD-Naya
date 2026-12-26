import type { SupabaseClient } from '@supabase/supabase-js'
import type { RosterPlayer } from '../application/tacticalBoard'

// Saving an existing sheet replaces all its rows. Never drop a past participant
// just because the current roster has changed since that session or match.
export async function recordedPlayers(
  client: SupabaseClient, teamId: string, roster: RosterPlayer[], entries: { player_id: string }[],
): Promise<RosterPlayer[]> {
  const active = new Set(roster.map(({ id }) => id))
  const missing = entries.map(({ player_id }) => player_id).filter((id) => !active.has(id))
  if (!missing.length) return roster

  const { data, error } = await client.from('roster_departures')
    .select('player_id,player_name').eq('team_id', teamId).in('player_id', missing)
  if (error || data.length !== missing.length) throw new Error('Incomplete historical roster')
  return [...roster, ...data.map(({ player_id, player_name }) => ({
    id: player_id, name: player_name, jerseyNumber: null, departed: true,
  }))]
}
