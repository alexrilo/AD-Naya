import type { SupabaseClient } from '@supabase/supabase-js'
import { recordedPlayers } from '../../shared/infrastructure/recordedPlayers'
import { readClubRole } from '../../shared/infrastructure/supabaseClubProfile'
import type { MatchesGateway, MatchSummary } from '../application/matchesGateway'

type MatchTeamRow = {
  name: string
  team_matches: MatchSummaryRow[]
  players: { id: string; first_name: string; last_name: string; jersey_number: string | null }[]
}

type MatchSummaryRow = Pick<MatchSummary, 'id' | 'round' | 'opponent'> & {
  team_goals: number | null
  opponent_goals: number | null
}

function mapMatch({ id, round, opponent, team_goals, opponent_goals }: MatchSummaryRow): MatchSummary {
  return { id, round, opponent, teamGoals: team_goals, opponentGoals: opponent_goals }
}

type MatchRow = MatchSummaryRow & {
  revision: number
  match_player_stats: {
    player_id: string
    minutes: number
    goals: number
    yellow_cards: number
    red_cards: number
    rating: number | null
    note: string
  }[]
}

export function createSupabaseMatchesGateway(client: SupabaseClient): MatchesGateway {
  const nameOrder = new Intl.Collator('es')
  return {
    async load(teamId, userId) {
      try {
        const [team, profile] = await Promise.all([
          client.from('teams')
            .select('name,players(id,first_name,last_name,jersey_number),team_matches(id,round,opponent,team_goals,opponent_goals)')
            .eq('id', teamId)
            .order('round', { referencedTable: 'team_matches', ascending: false })
            .order('id', { referencedTable: 'team_matches' })
            .maybeSingle()
            .overrideTypes<MatchTeamRow, { merge: false }>(),
          readClubRole(client, userId),
        ])
        if (['PGRST200', '42P01', '42703'].includes(team.error?.code ?? '')) return { status: 'setup-required' }
        if (team.error || profile.error) return { status: 'unavailable' }
        if (!team.data || !profile.data) return { status: 'not-found' }
        return {
          status: 'ready',
          role: profile.data.role,
          teamName: team.data.name,
          matches: team.data.team_matches.map(mapMatch),
          players: team.data.players
            .toSorted((a, b) => nameOrder.compare(a.last_name, b.last_name)
              || nameOrder.compare(a.first_name, b.first_name) || a.id.localeCompare(b.id))
            .map(({ id, first_name, last_name, jersey_number }) => ({
              id, name: `${first_name} ${last_name}`, jerseyNumber: jersey_number,
            })),
        }
      } catch {
        return { status: 'unavailable' }
      }
    },

    async loadMatch(teamId, matchId, roster) {
      try {
        const { data, error } = await client.from('team_matches')
          .select('id,round,opponent,team_goals,opponent_goals,revision,match_player_stats(player_id,minutes,goals,yellow_cards,red_cards,rating,note)')
          .eq('team_id', teamId)
          .eq('id', matchId)
          .maybeSingle()
          .overrideTypes<MatchRow, { merge: false }>()
        if (error) return { status: 'unavailable' }
        if (!data) return { status: 'not-found' }
        const { revision, match_player_stats } = data
        return {
          status: 'ready',
          roster: await recordedPlayers(client, teamId, roster, match_player_stats),
          match: { ...mapMatch(data), revision, players: match_player_stats.map((line) => ({
            playerId: line.player_id,
            minutes: line.minutes,
            goals: line.goals,
            yellowCards: line.yellow_cards,
            redCards: line.red_cards,
            rating: line.rating,
            note: line.note,
          })) },
        }
      } catch {
        return { status: 'unavailable' }
      }
    },

    async save(teamId, draft) {
      try {
        const { data, error } = await client.rpc('save_team_match', {
          p_team_id: teamId, p_match_id: draft.id, p_revision: draft.revision,
          p_round: draft.round, p_opponent: draft.opponent,
          p_team_goals: draft.teamGoals, p_opponent_goals: draft.opponentGoals,
          p_players: draft.players.map(({ playerId, minutes, goals, yellowCards, redCards, rating, note }) => ({
            player_id: playerId, minutes, goals, yellow_cards: yellowCards, red_cards: redCards, rating, note,
          })),
        })
        if (error?.code === 'PT409') return 'conflict'
        if (error?.code === '42501') return 'forbidden'
        if (error?.code === 'PT422') return 'goals-mismatch'
        return !error && data === draft.id ? 'saved' : 'unavailable'
      } catch {
        return 'unavailable'
      }
    },
  }
}
