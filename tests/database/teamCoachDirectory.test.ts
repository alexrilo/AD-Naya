// @vitest-environment node
import { expect, it } from 'vitest'
import { cadete, coachA, coachB, createClubFixture, director, infantil, otherUser, queryAs } from './clubFixture'

it('lists every assigned coach for members of that team and for direction', async () => {
  const database = await createClubFixture()
  const read = (userId: string | null, teamId: string) => queryAs(database, userId,
    'select id, name from public.get_team_coaches($1)', [teamId])
  try {
    await queryAs(database, director, 'select public.save_club_team($1, $2, $3)', [cadete, 'Cadete A', [coachA, coachB]])
    const assigned = [{ id: coachA, name: 'Ana Ruiz' }, { id: coachB, name: 'Hugo Martín' }]
    await expect(read(coachA, cadete)).resolves.toEqual(assigned)
    await expect(read(coachB, cadete)).resolves.toEqual(assigned)
    await expect(read(director, cadete)).resolves.toEqual(assigned)
    await expect(read(coachA, infantil)).resolves.toEqual([])
    await expect(read(otherUser, cadete)).resolves.toEqual([])
    await expect(read(null, cadete)).rejects.toMatchObject({ code: '42501' })
    await expect(queryAs(database, coachA, 'select id from public.club_profiles where id = $1', [coachB])).resolves.toEqual([])

    await queryAs(database, director, 'select public.save_club_team($1, $2, $3)', [cadete, 'Cadete A', [coachB]])
    await expect(read(coachA, cadete)).resolves.toEqual([])
    await expect(read(director, cadete)).resolves.toEqual([assigned[1]])
  } finally {
    await database.close()
  }
}, 20_000)
