// @vitest-environment node
import { expect, it } from 'vitest'
import { coachA, createClubFixture, director, queryAs } from './clubFixture'

it('creates the coach profile in the Auth transaction only for a trusted registration', async () => {
  const database = await createClubFixture()
  const newCoach = '40000000-0000-4000-8000-000000000001'
  const rejected = '40000000-0000-4000-8000-000000000002'
  const ordinary = '40000000-0000-4000-8000-000000000003'
  const marker = { naya_coach: { name: '  Paula Martín  ', registered_by: director } }
  const createAuthAccount = (id: string, appMetadata: object) => database.transaction(async (tx) => {
    await tx.query('insert into auth.users (id) values ($1)', [id])
    await tx.query('update auth.users set raw_app_meta_data = $2 where id = $1', [id, appMetadata])
  })
  try {
    await createAuthAccount(newCoach, marker)
    await database.query("update auth.users set raw_app_meta_data = raw_app_meta_data || '{\"provider\":\"email\"}' where id = $1", [newCoach])
    await database.query('insert into auth.users (id, raw_user_meta_data) values ($1, $2)', [ordinary, marker])
    await expect(createAuthAccount(rejected, { naya_coach: { name: 'Perfil rechazado', registered_by: coachA } }))
      .rejects.toMatchObject({ code: '42501' })
    expect(await queryAs(database, director, 'select id, name, role from public.club_profiles where id = any($1)', [
      [newCoach, rejected, ordinary],
    ])).toEqual([{ id: newCoach, name: 'Paula Martín', role: 'coach' }])
    expect((await database.query('select id from auth.users where id = $1', [rejected])).rows).toEqual([])
    await expect(queryAs(database, director, 'select public.coach_registration_ready()')).rejects.toMatchObject({ code: '42501' })
  } finally {
    await database.close()
  }
}, 20_000)
