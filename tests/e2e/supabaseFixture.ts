import { createNoticeHandler, type NoticeMail } from '../../supabase/functions/send-medical-notice/handler'
import type { PGlite } from '@electric-sql/pglite'
import type { BrowserContext } from '@playwright/test'
import { createRegisterCoachHandler } from '../../supabase/functions/register-coach/handler'
import { coachA, director, queryAs } from '../database/clubFixture'

export const directorEmail = 'direccion@example.test'
export const coachEmail = 'entrenadora@example.test'
const googleAccounts = new WeakMap<BrowserContext, string>()

export function selectGoogleAccount(context: BrowserContext, email: string) {
  googleAccounts.set(context, email)
}

const accounts = [
  { id: director, email: directorEmail },
  { id: coachA, email: coachEmail },
].map((account) => ({
  ...account,
  aud: 'authenticated',
  app_metadata: { providers: ['email', 'google'] },
  identities: [{ provider: 'google' }],
  user_metadata: {},
  created_at: '2026-01-01T00:00:00Z',
}))
type FixtureUser = typeof accounts[number]
const registrations = new WeakMap<PGlite, Map<string, FixtureUser>>()

function encode(value: unknown) {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

export async function connectSupabaseFixture(context: BrowserContext, database: PGlite, onMail?: (mail: NoticeMail) => void) {
  const tokens = new Map<string, FixtureUser>()
  const newAccounts = registrations.get(database) ?? new Map<string, FixtureUser>()
  registrations.set(database, newAccounts)
  const sendNotice = createNoticeHandler({
    configured: async () => Boolean(onMail),
    async authorize(token) {
      const account = tokens.get(token)
      if (!account) return 'unauthenticated'
      const [profile] = await queryAs<{ role: string }>(database, account.id,
        'select role from public.club_profiles where id = $1', [account.id])
      return profile?.role === 'director' ? 'director' : 'forbidden'
    },
    async lookup(token, teamId, playerId) {
      const [player] = await queryAs<{ firstName: string; lastName: string; email: string | null }>(database,
        tokens.get(token)!.id, 'select first_name as "firstName", last_name as "lastName", email from public.players where team_id = $1 and id = $2',
        [teamId, playerId])
      return player ?? null
    },
    async send(mail) {
      onMail?.(mail)
      return 'accepted'
    },
  })
  const registerCoach = createRegisterCoachHandler({
    googleEnabled: async () => true,
    async authorize(token) {
      const user = tokens.get(token)
      if (!user) return 'unauthenticated'
      const [profile] = await queryAs<{ role: string }>(database, user.id,
        'select role from public.club_profiles where id = $1', [user.id])
      return profile?.role === 'director' ? { directorId: user.id } : 'forbidden'
    },
    async createAccount(directorId, { name, email }) {
      if (accounts.some((user) => user.email === email) || newAccounts.has(email)) return 'duplicate-email'
      const user = { ...accounts[0], id: crypto.randomUUID(), email }
      await database.transaction(async (tx) => {
        await tx.query('insert into auth.users (id) values ($1)', [user.id])
        await tx.query('update auth.users set raw_app_meta_data = $2 where id = $1', [
          user.id, { naya_coach: { name, registered_by: directorId } },
        ])
      })
      newAccounts.set(email, user)
      return 'created'
    },
  })

  await context.route('http://127.0.0.1:5355/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const token = request.headers().authorization?.replace('Bearer ', '') ?? ''
    const account = tokens.get(token)

    switch (url.pathname) {
      case '/auth/v1/settings':
        await route.fulfill({ json: { disable_signup: true, external: { google: true, email: false } } })
        return
      case '/auth/v1/authorize': {
        const redirect = url.searchParams.get('redirect_to')!
        if (url.searchParams.get('provider') !== 'google' || !url.searchParams.has('code_challenge')) {
          await route.abort()
          return
        }
        await route.fulfill({ status: 302, headers: { location: redirect + '?code=fixture-code' } })
        return
      }
      case '/auth/v1/token': {
        const body = request.postDataJSON()
        const oauth = url.searchParams.get('grant_type') === 'pkce' && body.auth_code === 'fixture-code' && body.code_verifier
        const email = googleAccounts.get(context) ?? coachEmail
        const user = newAccounts.get(email) ?? accounts.find((item) => item.email === email)
        if (!user || !oauth) {
          await route.fulfill({ status: 400, json: { code: 'invalid_credentials' } })
          return
        }

        const accessToken = [
          encode({ alg: 'HS256' }),
          encode({ sub: user.id, amr: [{ method: 'oauth' }], exp: Math.floor(Date.now() / 1000) + 3600 }),
          'fixture',
        ].join('.')
        tokens.set(accessToken, user)
        await route.fulfill({ json: {
          access_token: accessToken, refresh_token: 'fixture-refresh', token_type: 'bearer', expires_in: 3600, user,
        } })
        return
      }

      case '/auth/v1/user':
        await route.fulfill({ status: account ? 200 : 401, json: account ?? {} })
        return

      case '/auth/v1/logout':
        tokens.delete(token)
        await route.fulfill({ status: 204 })
        return

      case '/functions/v1/gmail-settings':
        await route.fulfill({ json: { history: [] } })
        return
      case '/functions/v1/send-medical-notice': {
        const response = await sendNotice(new Request(request.url(), {
          method: request.method(), headers: request.headers(), body: request.postDataBuffer(),
        }))
        await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() })
        return
      }

      case '/functions/v1/register-coach': {
        const response = await registerCoach(new Request(request.url(), {
          method: request.method(), headers: request.headers(), body: request.postData(),
        }))
        await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() })
        return
      }
    }

    const userId = account?.id ?? null
    try {
      switch (url.pathname) {
        case '/rest/v1/club_profiles': {
          const id = url.searchParams.get('id')
          const rows = id
            ? await queryAs(database, userId, 'select role from public.club_profiles where id = $1', [id.slice(3)])
            : await queryAs(database, userId, "select id, name from public.club_profiles where role = 'coach' order by name")
          await route.fulfill({ json: rows })
          break
        }

        case '/rest/v1/teams': {
          if (url.searchParams.get('select')?.includes('team_matches(')) {
            const rows = await queryAs(database, userId, `
              select team.name, coalesce(
                (select json_agg(json_build_object(
                  'id', id, 'first_name', first_name, 'last_name', last_name, 'jersey_number', jersey_number
                )) from public.players where team_id = team.id), '[]'
              ) as players, coalesce(
                (select json_agg(json_build_object('id', id, 'round', round, 'opponent', opponent,
                  'team_goals', team_goals, 'opponent_goals', opponent_goals) order by round desc, id)
                from public.team_matches where team_id = team.id), '[]'
              ) as team_matches
              from public.teams as team where team.id = $1
            `, [url.searchParams.get('id')?.slice(3)])
            await route.fulfill({ json: rows })
            break
          }

          if (url.searchParams.get('select')?.includes('training_plans(')) {
            const rows = await queryAs(database, userId, `
              select team.id, team.name, coalesce(
                (select json_agg(json_build_object(
                  'id', roster.id, 'first_name', roster.first_name, 'last_name', roster.last_name,
                  'jersey_number', roster.jersey_number
                ) order by roster.last_name, roster.first_name, roster.id)
                 from public.players as roster where roster.team_id = team.id), '[]'
              ) as players, coalesce(
                (select json_agg(json_build_object(
                  'id', plan.id, 'revision', plan.revision, 'training_date', plan.training_date::text,
                  'created_by', plan.created_by,
                  'training_exercises', coalesce(
                    (select json_agg(json_build_object(
                      'id', exercise.id, 'position', exercise.position,
                      'name', exercise.name, 'description', exercise.description,
                      'tactical_board', exercise.tactical_board
                    ) order by exercise.position)
                    from public.training_exercises as exercise where exercise.plan_id = plan.id),
                    '[]'
                  )
                ) order by plan.training_date desc, plan.id)
                from public.training_plans as plan where plan.team_id = team.id), '[]'
              ) as training_plans
              from public.teams as team where team.id = $1
            `, [url.searchParams.get('id')?.slice(3)])
            await route.fulfill({ json: rows })
            break
          }

          if (url.searchParams.get('select')?.includes('players(')) {
            const rows = await queryAs(database, userId, `
              select team.id, team.name, coalesce(
                (select json_agg(json_build_object(
                  'id', id, 'first_name', first_name, 'last_name', last_name, 'jersey_number', jersey_number, 'email', email,
                  'player_medical_checks', (select json_build_object('expires_on', c.expires_on)
                    from public.player_medical_checks c where c.player_id = players.id)
                ) order by last_name, first_name, id)
                from public.players where team_id = team.id), '[]'
              ) as players
              from public.teams as team where team.id = $1
            `, [url.searchParams.get('id')?.slice(3)])
            await route.fulfill({ json: rows })
            break
          }

          const rows = await queryAs(database, userId, `
            select team.id, team.name, coalesce(
              (select json_agg(json_build_object('coach_id', coach_id))
               from public.team_coaches where team_id = team.id), '[]'
            ) as team_coaches
            from public.teams as team order by name
          `)
          await route.fulfill({ json: rows })
          break
        }

        case '/rest/v1/rpc/set_medical_alert_status': {
          const p = request.postDataJSON()
          const [{ items }] = await queryAs<{ items: unknown[] }>(database, userId,
            'select public.set_medical_alert_status($1,$2,$3) as items', [p.p_player_id, p.p_expires_on, p.p_status])
          await route.fulfill({ json: items })
          break
        }
        case '/rest/v1/rpc/get_medical_alerts': {
          const [{ items }] = await queryAs<{ items: unknown[] }>(database, userId,
            'select public.get_medical_alerts() as items')
          await route.fulfill({ json: items })
          break
        }

        case '/rest/v1/rpc/save_player_with_medical': {
          const p = request.postDataJSON()
          const [{ id }] = await queryAs<{ id: string }>(database, userId,
            'select public.save_player_with_medical($1,$2,$3,$4,$5,$6,$7) as id',
            [p.p_team_id, p.p_player_id, p.p_first_name, p.p_last_name, p.p_jersey_number, p.p_email, p.p_expires_on])
          await route.fulfill({ json: id })
          break
        }

        case '/rest/v1/rpc/get_team_coaches': {
          const { p_team_id } = request.postDataJSON()
          const rows = await queryAs(database, userId, 'select id, name from public.get_team_coaches($1)', [p_team_id])
          await route.fulfill({ json: rows })
          break
        }

        case '/rest/v1/rpc/save_club_team': {
          const { p_team_id, p_name, p_coach_ids } = request.postDataJSON()
          const [{ id }] = await queryAs<{ id: string }>(
            database, userId, 'select public.save_club_team($1, $2, $3) as id', [p_team_id, p_name, p_coach_ids],
          )
          await route.fulfill({ json: id })
          break
        }

        case '/rest/v1/match_player_stats': {
          // A small server limit exercises the history cursor with only a few fixtures.
          const rows = await queryAs(database, userId, `
            select stats.match_id, stats.minutes, stats.goals, stats.yellow_cards, stats.red_cards, stats.rating, stats.note,
              json_build_object('round', match.round, 'opponent', match.opponent,
                'team_goals', match.team_goals, 'opponent_goals', match.opponent_goals) as team_matches
            from public.match_player_stats as stats
            join public.team_matches as match on match.id = stats.match_id and match.team_id = stats.team_id
            where stats.team_id = $1 and stats.player_id = $2 and ($3::uuid is null or stats.match_id > $3)
            order by stats.match_id limit 1
          `, [url.searchParams.get('team_id')?.slice(3), url.searchParams.get('player_id')?.slice(3),
            url.searchParams.get('match_id')?.slice(3) ?? null])
          await route.fulfill({ json: rows })
          break
        }

        case '/rest/v1/training_attendance': {
          const rows = await queryAs(database, userId, `
            select entry.plan_id, entry.status, entry.rating, entry.note,
              json_build_object('training_date', plan.training_date::text) as training_plans
            from public.training_attendance as entry
            join public.training_plans as plan on plan.id = entry.plan_id and plan.team_id = entry.team_id
            where entry.team_id = $1 and entry.player_id = $2 and ($3::uuid is null or entry.plan_id > $3)
            order by entry.plan_id limit 1
          `, [url.searchParams.get('team_id')?.slice(3), url.searchParams.get('player_id')?.slice(3),
            url.searchParams.get('plan_id')?.slice(3) ?? null])
          await route.fulfill({ json: rows })
          break
        }

        case '/rest/v1/team_matches': {
          const rows = await queryAs(database, userId, `
            select match.id, match.round, match.opponent, match.revision, match.team_goals, match.opponent_goals, coalesce(
              (select json_agg(json_build_object(
                'player_id', player_id, 'minutes', minutes, 'goals', goals, 'yellow_cards', yellow_cards,
                'red_cards', red_cards, 'rating', rating, 'note', note
              )) from public.match_player_stats where match_id = match.id), '[]'
            ) as match_player_stats
            from public.team_matches as match where match.team_id = $1 and match.id = $2
          `, [url.searchParams.get('team_id')?.slice(3), url.searchParams.get('id')?.slice(3)])
          await route.fulfill({ json: rows })
          break
        }

        case '/rest/v1/rpc/save_team_match': {
          const { p_team_id, p_match_id, p_revision, p_round, p_opponent, p_team_goals, p_opponent_goals, p_players } = request.postDataJSON()
          const [{ id }] = await queryAs<{ id: string }>(
            database, userId, 'select public.save_team_match($1, $2, $3, $4, $5, $6, $7, $8) as id',
            [p_team_id, p_match_id, p_revision, p_round, p_opponent, p_team_goals, p_opponent_goals, JSON.stringify(p_players)],
          )
          await route.fulfill({ json: id })
          break
        }

        case '/rest/v1/training_plans': {
          const rows = await queryAs(database, userId, `
            select plan.training_date::text, plan.attendance_revision,
              json_build_object('name', team.name, 'players', coalesce(
                (select json_agg(json_build_object(
                  'id', id, 'first_name', first_name, 'last_name', last_name, 'jersey_number', jersey_number
                )) from public.players where team_id = team.id), '[]'
              )) as teams,
              coalesce((select json_agg(json_build_object(
                'player_id', player_id, 'status', status, 'rating', rating, 'note', note
              )) from public.training_attendance where plan_id = plan.id), '[]') as training_attendance
            from public.training_plans as plan
            join public.teams as team on team.id = plan.team_id
            where plan.id = $1 and team.id = $2
          `, [url.searchParams.get('id')?.slice(3), url.searchParams.get('team_id')?.slice(3)])
          await route.fulfill({ json: rows })
          break
        }

        case '/rest/v1/rpc/save_training_attendance': {
          const { p_team_id, p_plan_id, p_revision, p_entries } = request.postDataJSON()
          const [{ revision }] = await queryAs<{ revision: number }>(
            database, userId, 'select public.save_training_attendance($1, $2, $3, $4) as revision',
            [p_team_id, p_plan_id, p_revision, JSON.stringify(p_entries)],
          )
          await route.fulfill({ json: revision })
          break
        }

        case '/rest/v1/rpc/save_training_plan': {
          const { p_team_id, p_plan_id, p_revision, p_training_date, p_exercises } = request.postDataJSON()
          const [{ id }] = await queryAs<{ id: string }>(
            database, userId, 'select public.save_training_plan($1, $2, $3, $4, $5) as id',
            [p_team_id, p_plan_id, p_revision, p_training_date, JSON.stringify(p_exercises)],
          )
          await route.fulfill({ json: id })
          break
        }

        case '/rest/v1/roster_departures': {
          if (request.method() === 'POST') {
            const { team_id, player_id } = request.postDataJSON()
            const [departure] = await queryAs(database, userId,
              'insert into public.roster_departures(team_id, player_id) values ($1,$2) returning player_id',
              [team_id, player_id])
            await route.fulfill({ json: departure })
          } else {
            const ids = url.searchParams.get('player_id')?.slice(4, -1).split(',')
            const rows = await queryAs(database, userId,
              'select player_id, player_name from public.roster_departures where team_id=$1 and player_id=any($2::uuid[])',
              [url.searchParams.get('team_id')?.slice(3), ids])
            await route.fulfill({ json: rows })
          }
          break
        }

        case '/rest/v1/players': {
          if (request.method() === 'GET') {
            if (url.searchParams.get('select')?.includes('teams!inner')) {
              const rows = await queryAs(database, userId, `
                select player.id, player.first_name, player.last_name, player.jersey_number,
                  json_build_object('name', team.name) as teams
                from public.players as player
                join public.teams as team on team.id = player.team_id
                where player.team_id = $1 and player.id = $2
              `, [url.searchParams.get('team_id')?.slice(3), url.searchParams.get('id')?.slice(3)])
              await route.fulfill({ json: rows })
              break
            }
            const rows = await queryAs(database, userId, `
              select id, first_name, last_name, jersey_number from public.players
              where team_id = $1 order by last_name, first_name, id
            `, [url.searchParams.get('team_id')?.slice(3)])
            await route.fulfill({ json: rows })
            break
          }

          const { first_name, last_name, team_id, jersey_number, email } = request.postDataJSON()
          const rows = request.method() === 'POST'
            ? await queryAs(database, userId, `
                insert into public.players (team_id, first_name, last_name, jersey_number, email)
                values ($1, $2, $3, $4, $5) returning id
              `, [team_id, first_name, last_name, jersey_number, email])
            : await queryAs(database, userId, `
                update public.players set first_name = $1, last_name = $2, jersey_number = $3, email = $4
                where id = $5 and team_id = $6 returning id
              `, [first_name, last_name, jersey_number, email,
                url.searchParams.get('id')?.slice(3), url.searchParams.get('team_id')?.slice(3)])
          await route.fulfill({ json: rows })
          break
        }

        case '/rest/v1/training_exercises': {
          const id = url.searchParams.get('id')?.slice(3)
          if (request.method() === 'GET') {
            const rows = await queryAs(database, userId, `
              select exercise.id, exercise.name, exercise.description, exercise.tactical_board,
                exercise.board_revision,
                json_build_object('teams', json_build_object('name', team.name)) as training_plans
              from public.training_exercises as exercise
              join public.training_plans as plan on plan.id = exercise.plan_id
              join public.teams as team on team.id = plan.team_id
              where exercise.id = $1 and team.id = $2
            `, [id, url.searchParams.get('training_plans.team_id')?.slice(3)])
            await route.fulfill({ json: rows })
            break
          }

          const { tactical_board } = request.postDataJSON()
          const rows = await queryAs(database, userId, `
            update public.training_exercises set tactical_board = $1
            where id = $2 and board_revision = $3 returning board_revision
          `, [JSON.stringify(tactical_board), id, url.searchParams.get('board_revision')?.slice(3)])
          await route.fulfill({ json: rows })
          break
        }

        default:
          await route.fulfill({ status: 404, json: {} })
      }
    } catch (error) {
      const code = error instanceof Error && 'code' in error ? error.code : null
      const status = code === '42501' ? 403 : code === 'PT409' ? 409 : 400
      await route.fulfill({ status, json: { code } })
    }
  })
}
