// @vitest-environment node
import type { PGlite } from '@electric-sql/pglite'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { cadete, coachA, coachB, createClubFixture, director, infantil, otherUser, queryAs } from './clubFixture'

let database: PGlite

beforeEach(async () => {
  database = await createClubFixture()
  await queryAs(database, director, insertPlayer, [cadete, 'David', 'Ruiz'])
  await queryAs(database, director, insertPlayer, [infantil, 'Daniel', 'López'])
}, 20_000)

afterEach(() => database?.close())

it('allows removal only by the assigned coach or director and keeps the original records', async () => {
  const [{ id }] = await queryAs<{ id: string }>(database, director, `
    select public.save_player_with_medical($1, null, 'Ana', 'Gil', '7', null, current_date) as id
  `, [cadete])
  const remove = 'insert into public.roster_departures(team_id, player_id) values ($1,$2) returning player_id'
  for (const actor of [null, otherUser, coachB]) {
    await expect(queryAs(database, actor, remove, [cadete, id])).rejects.toMatchObject({ code: '42501' })
  }
  await expect(queryAs(database, coachB, remove, [infantil, id])).rejects.toMatchObject({ code: '42501' })
  expect(await queryAs(database, coachA, remove, [cadete, id])).toEqual([{ player_id: id }])
  expect(await queryAs(database, director, 'select id from public.players where id=$1', [id])).toEqual([])
  expect(await queryAs(database, director, 'select public.get_medical_alerts() as items')).toEqual([{ items: [] }])
  await expect(database.transaction(async (tx) => {
    await tx.exec('set local role service_role')
    await tx.query('insert into public.gmail_notices(request_id, player_id) values (gen_random_uuid(), $1)', [id])
  })).rejects.toMatchObject({ code: '42501' })
  expect(await queryAs(database, coachA, "update public.players set first_name='Otra' where id=$1 returning id", [id])).toEqual([])
  expect(await queryAs(database, coachB, 'select * from public.roster_departures')).toEqual([])
  expect(await queryAs(database, coachA, 'select player_name from public.roster_departures')).toEqual([{ player_name: 'Ana Gil' }])
  expect((await database.query('select id from public.players where id=$1', [id])).rows).toHaveLength(1)
  await expect(queryAs(database, coachA, remove, [cadete, id])).rejects.toMatchObject({ code: '42501' })
  await expect(queryAs(database, director, 'delete from public.roster_departures')).rejects.toMatchObject({ code: '42501' })
  const [other] = await queryAs<{ id: string }>(database, director, 'select id from public.players where team_id=$1', [infantil])
  expect(await queryAs(database, director, remove, [infantil, other.id])).toHaveLength(1)
})

const insertPlayer = `
  insert into public.players (team_id, first_name, last_name)
  values ($1, $2, $3) returning id
`

it('keeps read and dismissed notifications per director and resets them on renewal', async () => {
  await database.query("insert into public.club_profiles values ($1,'Segunda dirección','director')", [otherUser])
  const [{ id, expiry }] = await queryAs<{ id: string; expiry: string }>(database, director, `
    select public.save_player_with_medical($1, null, 'Luz', 'Torres', null, null, current_date) as id,
      current_date::text as expiry`, [cadete])
  const change = 'select public.set_medical_alert_status($1, $2, $3) as items'
  const read = 'select public.get_medical_alerts() as items'
  const unread = [{ items: [expect.objectContaining({ playerId: id, isRead: false })] }]
  const seen = [{ items: [expect.objectContaining({ playerId: id, isRead: true })] }]
  expect(await queryAs(database, director, read)).toEqual(unread)
  for (const actor of [null, coachA, coachB]) {
    await expect(queryAs(database, actor, change, [id, expiry, 'dismissed'])).rejects.toMatchObject({ code: '42501' })
  }
  await expect(queryAs(database, director, change, [id, expiry, 'bad'])).rejects.toMatchObject({ code: '22023' })
  expect(await queryAs(database, director, change, [id, expiry, 'read'])).toEqual(seen)
  expect(await queryAs(database, director, read)).toEqual(seen)
  expect(await queryAs(database, director, change, [id, expiry, 'unread'])).toEqual(unread)
  expect(await queryAs(database, director, change, [id, expiry, 'dismissed'])).toEqual([{ items: [] }])
  expect(await queryAs(database, otherUser, read)).toEqual(unread)
  expect(await queryAs(database, director, 'select expires_on::text from public.player_medical_checks where player_id=$1', [id]))
    .toEqual([{ expires_on: expiry }])
  const edit = 'update public.player_medical_checks set expires_on=$2 where player_id=$1'
  await queryAs(database, director, edit, [id, expiry])
  expect(await queryAs(database, director, read)).toEqual([{ items: [] }])
  await queryAs(database, director, 'update public.player_medical_checks set expires_on=expires_on+1 where player_id=$1', [id])
  expect(await queryAs(database, director, read)).toEqual(unread)
  expect(await queryAs(database, director, change, [id, expiry, 'dismissed'])).toEqual(unread)
  await queryAs(database, director, edit, [id, expiry])
  expect(await queryAs(database, director, read)).toEqual(unread)
})

it('allows coaches to add and edit their players and directors to see both teams', async () => {
  const [{ id }] = await queryAs<{ id: string }>(database, coachA, insertPlayer, [cadete, 'Álex', 'Martín'])
  await queryAs(database, coachA, 'update public.players set last_name = $1 where id = $2', ['Martín Ruiz', id])
  await queryAs(database, director, insertPlayer, [infantil, 'Elena', 'Blanco'])

  expect(await queryAs(database, director, 'select last_name from public.players order by last_name'))
    .toEqual([{ last_name: 'Blanco' }, { last_name: 'López' }, { last_name: 'Martín Ruiz' }, { last_name: 'Ruiz' }])
})

it('filters direct reads and updates for other teams and accounts without a profile', async () => {
  expect(await queryAs(database, coachA, 'select distinct team_id from public.players'))
    .toEqual([{ team_id: cadete }])
  expect(await queryAs(database, coachB, "update public.players set last_name = 'Cambio' where team_id = $1 returning id", [cadete]))
    .toEqual([])
  expect(await queryAs(database, otherUser, 'select id from public.players')).toEqual([])
  await expect(queryAs(database, null, 'select id from public.players')).rejects.toMatchObject({ code: '42501' })
})

it('rejects inserts for another team, team transfers and blank names', async () => {
  await expect(queryAs(database, coachA, insertPlayer, [infantil, 'Nombre', 'Apellido']))
    .rejects.toMatchObject({ code: '42501' })
  await expect(queryAs(database, coachA, 'update public.players set team_id = $1 where team_id = $2', [infantil, cadete]))
    .rejects.toMatchObject({ code: '42501' })
  await expect(queryAs(database, coachA, insertPlayer, [cadete, '   ', 'Apellido']))
    .rejects.toMatchObject({ code: '23514' })
})

it('allows optional jersey numbers while enforcing format and team access', async () => {
  const [{ id, jersey_number }] = await queryAs<{ id: string; jersey_number: string | null }>(
    database, coachA, 'select id, jersey_number from public.players where team_id = $1', [cadete],
  )
  expect(jersey_number).toBeNull()
  await expect(queryAs(database, coachA, "update public.players set jersey_number = 'A7' where id = $1", [id]))
    .rejects.toMatchObject({ code: '23514' })
  expect(await queryAs(database, coachA, "update public.players set jersey_number = '09' where id = $1 returning jersey_number", [id]))
    .toEqual([{ jersey_number: '09' }])
  expect(await queryAs(database, coachB, "update public.players set jersey_number = '4' where id = $1 returning id", [id]))
    .toEqual([])
  expect(await queryAs(database, director, 'update public.players set jersey_number = null where id = $1 returning jersey_number', [id]))
    .toEqual([{ jersey_number: null }])
})

it('removes roster access when the director revokes the coach assignment', async () => {
  await queryAs(database, director, 'select public.save_club_team($1, $2, $3)', [cadete, 'Cadete A', []])

  expect(await queryAs(database, coachA, 'select id from public.players')).toEqual([])
  await expect(queryAs(database, coachA, insertPlayer, [cadete, 'Nombre', 'Apellido']))
    .rejects.toMatchObject({ code: '42501' })
  expect(await queryAs(database, director, 'select id from public.players where team_id = $1', [cadete]))
    .toHaveLength(1)
})

it('restricts player contacts by team and allows siblings to share an email', async () => {
  const email = 'familia+club@example.test'
  expect(await queryAs(database, coachA, 'select email from public.players')).toEqual([{ email: null }])
  await queryAs(database, coachA, 'update public.players set email = $1 where team_id = $2', [email, cadete])
  await queryAs(database, coachA,
    "insert into public.players (team_id, first_name, last_name, email) values ($1, 'Ana', 'Ruiz', $2)", [cadete, email])
  expect(await queryAs(database, director, 'select email from public.players where email = $1', [email])).toHaveLength(2)
  expect(await queryAs(database, coachB, 'select email from public.players where team_id = $1', [cadete])).toEqual([])
  expect(await queryAs(database, coachB, 'update public.players set email = null where team_id = $1 returning id', [cadete])).toEqual([])
  for (const invalid of ['a@b', 'a @b.es', 'a@@b.es', 'a@b..es', '', 'a'.repeat(250) + '@b.test']) {
    await expect(queryAs(database, coachA, 'update public.players set email = $1', [invalid]))
      .rejects.toMatchObject({ code: '23514' })
  }
  expect(await queryAs(database, coachA, 'update public.players set email = null returning email'))
    .toEqual([{ email: null }, { email: null }])
})

it('protects medical dates even from a coach with roster access', async () => {
  const save = 'select public.save_player_with_medical($1,$2,$3,$4,$5,$6,$7) as id'
  const fields = [cadete, null, 'Luz', 'Torres', '7', null, '2028-02-29']
  const [{ id }] = await queryAs<{ id: string }>(database, director, save, fields)
  const read = 'select expires_on::text from public.player_medical_checks'
  await expect(queryAs(database, null, read)).rejects.toMatchObject({ code: '42501' })
  for (const actor of [coachA, coachB, otherUser]) {
    expect(await queryAs(database, actor, read)).toEqual([])
    await expect(queryAs(database, actor, save, fields)).rejects.toMatchObject({ code: '42501' })
    await expect(queryAs(database, actor, 'insert into public.player_medical_checks values ($1, current_date)', [id]))
      .rejects.toMatchObject({ code: '42501' })
    expect(await queryAs(database, actor, 'update public.player_medical_checks set expires_on = current_date returning player_id')).toEqual([])
    expect(await queryAs(database, actor, 'delete from public.player_medical_checks returning player_id')).toEqual([])
  }
  await queryAs(database, coachA, "update public.players set jersey_number = '8' where id = $1", [id])
  expect(await queryAs(database, director, read)).toEqual([{ expires_on: '2028-02-29' }])
  await queryAs(database, director, save, [cadete, id, 'Luz', 'Torres', '8', null, null])
  expect(await queryAs(database, director, read)).toEqual([])
})

it('limits medical alerts to directors, including today and one calendar month in Madrid', async () => {
  const alerts = 'select public.get_medical_alerts() as items'
  await queryAs(database, director, `
    with dates as (select (now() at time zone 'Europe/Madrid')::date as today)
    select public.save_player_with_medical(team_id, null, label, 'Prueba', null, null, expires)
    from dates cross join lateral (values
      ($1::uuid, 'Próximo', (today + interval '1 month')::date),
      ($2::uuid, 'Fuera', (today + interval '1 month')::date + 1),
      ($2::uuid, 'Hoy', today), ($1::uuid, 'Pasado', today - 1)
    ) as cases(team_id, label, expires)
  `, [cadete, infantil])
  const [result] = await queryAs<{ items: { playerName: string; daysLeft: number }[] }>(database, director, alerts)
  expect(result.items.map((row) => row.playerName)).toEqual(['Pasado Prueba', 'Hoy Prueba', 'Próximo Prueba'])
  expect(result.items[0].daysLeft).toBe(-1)
  expect(result.items[1]).toMatchObject({ daysLeft: 0, teamId: infantil, teamName: 'Infantil C' })
  for (const id of [null, coachA, otherUser]) {
    await expect(queryAs(database, id, alerts)).rejects.toMatchObject({ code: '42501' })
  }
  await queryAs(database, director, 'update public.player_medical_checks set expires_on = current_date + 365')
  expect(await queryAs(database, director, alerts)).toEqual([{ items: [] }])
})
