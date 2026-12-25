// @vitest-environment node
import { expect, it } from 'vitest'
import { cadete, coachA, coachB, createClubFixture, director, infantil, queryAs } from './clubFixture'

it('stores attendance atomically and enforces team permissions and revisions', async () => {
  const database = await createClubFixture()
  try {
    const [{ id: plan }] = await queryAs<{ id: string }>(database, coachA,
      "select public.save_training_plan($1, null, null, '2026-12-10', '[]') as id", [cadete])
    const [player, otherPlayer] = await queryAs<{ id: string }>(database, director, `
      insert into public.players (team_id, first_name, last_name)
      values ($1, 'Alex', 'Martín'), ($2, 'Dani', 'López') returning id
    `, [cadete, infantil])
    const entry = { player_id: player.id, status: 'present', rating: 8, note: 'Buen control.' }
    const save = (user: string | null, revision: number, entries: object[]) => queryAs(database, user,
      'select public.save_training_attendance($1, $2, $3, $4) as revision',
      [cadete, plan, revision, JSON.stringify(entries)])
    const read = (user: string) => queryAs(database, user,
      'select player_id, status, rating, note from public.training_attendance where plan_id = $1', [plan])

    await expect(save(coachA, 0, [entry])).resolves.toEqual([{ revision: 1 }])
    await expect(read(director)).resolves.toEqual([entry])
    await expect(read(coachB)).resolves.toEqual([])
    await expect(save(coachB, 1, [])).rejects.toMatchObject({ code: '42501' })
    await expect(save(null, 1, [])).rejects.toMatchObject({ code: '42501' })
    await expect(save(coachA, 0, [])).rejects.toMatchObject({ code: 'PT409' })
    await expect(save(director, 1, [{ ...entry, player_id: otherPlayer.id }]))
      .rejects.toMatchObject({ code: '23503' })
    await expect(save(coachA, 1, [{ ...entry, status: 'absent' }])).rejects.toMatchObject({ code: '23514' })
    await expect(read(coachA)).resolves.toEqual([entry])
    await expect(save(director, 1, [])).resolves.toEqual([{ revision: 2 }])
    await expect(read(coachA)).resolves.toEqual([])
  } finally {
    await database.close()
  }
}, 20_000)
