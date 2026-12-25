// @vitest-environment node
import { expect, it } from 'vitest'
import { cadete, coachA, coachB, createClubFixture, director, infantil, queryAs } from './clubFixture'

it('saves matches and statistics atomically within team permissions', async () => {
  const database = await createClubFixture()
  try {
    const match = '40000000-0000-4000-8000-000000000001'
    const [player, other] = await queryAs<{ id: string }>(database, director, `
      insert into public.players (team_id, first_name, last_name)
      values ($1, 'Alex', 'Martín'), ($2, 'Dani', 'López') returning id
    `, [cadete, infantil])
    const stats = { player_id: player.id, minutes: 70, goals: 2, yellow_cards: 1, red_cards: 0, rating: 8, note: 'Buen desmarque.' }
    const save = (user: string | null, revision: number, entries: object[], opponent = 'CD Alameda', teamGoals: number | null = 2) =>
      queryAs(database, user, 'select public.save_team_match($1, $2, $3, 7, $4, $5, 1, $6) as id',
        [cadete, match, revision, opponent, teamGoals, JSON.stringify(entries)])
    const read = (user: string) => queryAs(database, user,
      'select player_id, minutes, goals, yellow_cards, red_cards, rating, note from public.match_player_stats where match_id = $1', [match])

    await expect(save(coachA, 0, [stats])).resolves.toEqual([{ id: match }])
    await expect(read(director)).resolves.toEqual([stats])
    await expect(read(coachB)).resolves.toEqual([])
    await expect(queryAs(database, coachB, 'select id from public.team_matches')).resolves.toEqual([])
    await expect(save(coachB, 1, [])).rejects.toMatchObject({ code: '42501' })
    await expect(save(null, 1, [])).rejects.toMatchObject({ code: '42501' })
    await expect(save(coachA, 0, [stats])).rejects.toMatchObject({ code: 'PT409' })
    await expect(save(director, 1, [{ ...stats, player_id: other.id }], 'Rival erróneo'))
      .rejects.toMatchObject({ code: '23503' })
    await expect(save(coachA, 1, [{ ...stats, minutes: 0, goals: 0 }])).rejects.toMatchObject({ code: '23514' })
    await expect(save(coachA, 1, [stats], 'Rival erróneo', 3)).rejects.toMatchObject({ code: 'PT422' })
    await expect(save(coachA, 1, [stats], 'Rival erróneo', null)).rejects.toMatchObject({ code: '23514' })
    await expect(queryAs(database, coachA, 'select naya_private.write_team_match($1, $2, 1, 7, $3, $4)',
      [cadete, match, 'Rival erróneo', '[]'])).rejects.toMatchObject({ code: '42501' })
    await expect(read(coachA)).resolves.toEqual([stats])
    await expect(queryAs(database, director, 'select opponent, revision, team_goals, opponent_goals from public.team_matches'))
      .resolves.toEqual([{ opponent: 'CD Alameda', revision: 1, team_goals: 2, opponent_goals: 1 }])
    await expect(save(director, 1, [{ ...stats, minutes: 0, goals: 0, rating: null }], 'CD Robles', 0))
      .resolves.toEqual([{ id: match }])
    await expect(read(coachA)).resolves.toEqual([{ ...stats, minutes: 0, goals: 0, rating: null }])
  } finally {
    await database.close()
  }
}, 20_000)
