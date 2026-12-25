import type { SupabaseClient } from '@supabase/supabase-js'
import type { ClubRole } from '../application/clubRole'

export function readClubRole(client: SupabaseClient, userId: string) {
  return client.from('club_profiles').select('role').eq('id', userId)
    .maybeSingle().overrideTypes<{ role: ClubRole }, { merge: false }>()
}
