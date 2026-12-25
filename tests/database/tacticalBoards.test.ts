// @vitest-environment node
import type { PGlite } from '@electric-sql/pglite'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { cadete, coachA, coachB, createClubFixture, director, infantil, queryAs } from './clubFixture'

let database: PGlite
let exerciseId: string
let teammate: string
let otherPlayer: string

beforeEach(async () => {
  database = await createClubFixture()
  const [{ id: plan }] = await queryAs<{ id: string }>(
    database, coachA, 'select public.save_training_plan($1, null, null, $2, $3) as id',
    [cadete, '2026-12-10', JSON.stringify([{ name: 'Pases', description: '' }])],
  )
  const [exercise] = await queryAs<{ id: string }>(
    database, coachA, 'select id from public.training_exercises where plan_id = $1', [plan],
  )
  exerciseId = exercise.id
  const [player, other] = await queryAs<{ id: string }>(database, director, `
    insert into public.players (team_id, first_name, last_name)
    values ($1, 'Álex', 'Martín'), ($2, 'Irene', 'Santos') returning id
  `, [cadete, infantil])
  teammate = player.id
  otherPlayer = other.id
}, 20_000)

afterEach(() => database?.close())

const save = `
  update public.training_exercises
  set tactical_board = $1
  where id = $2 and board_revision = $3
  returning tactical_board, board_revision
`

it('persists placements and arrows on the existing exercise', async () => {
  expect(await queryAs(database, coachA, 'select tactical_board from public.training_exercises where id = $1', [exerciseId]))
    .toEqual([{ tactical_board: { players: [], arrows: [] } }])
  const layout = {
    players: [{ playerId: teammate, x: 30, y: 50 }],
    arrows: [{ id: '30000000-0000-4000-8000-000000000001', kind: 'pass', from: { x: 30, y: 50 }, to: { x: 55, y: 65 } }],
  }
  await queryAs(database, coachA, save, [JSON.stringify(layout), exerciseId, 1])
  expect(await queryAs(database, director, 'select tactical_board, board_revision from public.training_exercises where id = $1', [exerciseId]))
    .toEqual([{ tactical_board: layout, board_revision: 2 }])
  expect(await queryAs(database, coachA, save, [JSON.stringify({ players: [], arrows: [] }), exerciseId, 1]))
    .toEqual([])
})

it('blocks reads and writes by a coach assigned to another team', async () => {
  expect(await queryAs(database, coachB, 'select tactical_board from public.training_exercises where id = $1', [exerciseId]))
    .toEqual([])
  expect(await queryAs(database, coachB, save, [JSON.stringify({ players: [], arrows: [] }), exerciseId, 1]))
    .toEqual([])
})

it('rejects foreign players, duplicate markers and invalid geometry before saving', async () => {
  const marker = { playerId: teammate, x: 30, y: 50 }
  for (const players of [
    [{ ...marker, playerId: otherPlayer }],
    [marker, marker],
    [{ ...marker, x: 101 }],
    [{ playerId: teammate, x: 30 }],
  ]) {
    await expect(queryAs(database, coachA, save, [JSON.stringify({ players, arrows: [] }), exerciseId, 1]))
      .rejects.toMatchObject({ code: '23514' })
  }
  await expect(queryAs(database, coachA, save, [JSON.stringify({
    players: [],
    arrows: [{ id: '30000000-0000-4000-8000-000000000001', kind: 'movement', from: { x: 10, y: 20 }, to: { x: 10, y: 20 } }],
  }), exerciseId, 1])).rejects.toMatchObject({ code: '23514' })
  expect(await queryAs(database, coachA, 'select board_revision from public.training_exercises where id = $1', [exerciseId]))
    .toEqual([{ board_revision: 1 }])
})
