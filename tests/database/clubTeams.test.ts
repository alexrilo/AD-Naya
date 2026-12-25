// @vitest-environment node
import type { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { cadete, coachA, coachB, createClubFixture, director, infantil, otherUser, queryAs } from './clubFixture'

let database: PGlite

beforeAll(async () => {
  database = await createClubFixture()
}, 20_000)

afterAll(() => database?.close())

function asUser<Row = unknown>(userId: string | null, sql: string, params: unknown[] = []) {
  return queryAs<Row>(database, userId, sql, params)
}

it('allows the director to see and manage all teams', async () => {
  expect(await asUser(director, 'select name from public.teams order by name')).toEqual([
    { name: 'Cadete A' }, { name: 'Infantil C' },
  ])
  expect(await asUser(director, "select name from public.club_profiles where role = 'coach' order by name")).toEqual([
    { name: 'Ana Ruiz' }, { name: 'Hugo Martín' },
  ])
  const [{ id }] = await asUser<{ id: string }>(director, 'select public.save_club_team(null, $1, $2) as id', [
    'Aficionado A', [coachA, coachB],
  ])
  await asUser(director, 'select public.save_club_team($1, $2, $3)', [id, 'Aficionado B', [coachA]])
  expect(await asUser(coachA, 'select name from public.teams where id = $1', [id]))
    .toEqual([{ name: 'Aficionado B' }])
  expect(await asUser(coachB, 'select name from public.teams where id = $1', [id])).toEqual([])
})

it('filters team rows, assignments and profiles for each coach', async () => {
  expect(await asUser(coachB, 'select id from public.teams order by id')).toEqual([{ id: infantil }])
  expect(await asUser(coachB, 'select coach_id from public.team_coaches')).toEqual([{ coach_id: coachB }])
  expect(await asUser(coachA, 'select id from public.club_profiles')).toEqual([{ id: coachA }])
})

it('blocks coach writes and privilege changes in the database', async () => {
  await expect(asUser(coachA, 'select public.save_club_team($1, $2, $3)', [cadete, 'Cambio', []]))
    .rejects.toMatchObject({ code: '42501' })
  await expect(asUser(coachA, "insert into public.teams (name) values ('Nuevo')"))
    .rejects.toMatchObject({ code: '42501' })
  await expect(asUser(coachA, 'insert into public.team_coaches (team_id, coach_id) values ($1, $2)', [infantil, coachA]))
    .rejects.toMatchObject({ code: '42501' })
  await expect(asUser(coachA, "update public.club_profiles set role = 'director' where id = $1", [coachA]))
    .rejects.toMatchObject({ code: '42501' })
})

it('denies access to users without a club role and to anonymous visitors', async () => {
  expect(await asUser(otherUser, 'select id from public.teams')).toEqual([])
  await expect(asUser(null, 'select id from public.teams')).rejects.toMatchObject({ code: '42501' })
  await expect(asUser(null, "select public.save_club_team(null, 'Nuevo', '{}')"))
    .rejects.toMatchObject({ code: '42501' })
})

it('rejects duplicate names and rolls back an invalid assignment', async () => {
  await expect(asUser(director, 'select public.save_club_team(null, $1, $2)', ['  cadete a  ', []]))
    .rejects.toMatchObject({ code: '23505' })
  await expect(asUser(director, 'select public.save_club_team($1, $2, $3)', [cadete, 'Cambio', [director]]))
    .rejects.toMatchObject({ code: '23503' })
  expect(await asUser(coachA, 'select name from public.teams where id = $1', [cadete]))
    .toEqual([{ name: 'Cadete A' }])
})
