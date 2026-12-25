// @vitest-environment node
import type { PGlite } from '@electric-sql/pglite'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { cadete, coachA, coachB, createClubFixture, director, infantil, otherUser, queryAs } from './clubFixture'

let database: PGlite

beforeEach(async () => { database = await createClubFixture() }, 20_000)
afterEach(() => database?.close())

const save = 'select public.save_training_plan($1, $2, $3, $4, $5) as id'
const exercises = [
  { id: null, name: 'Pases en triángulo', description: 'Practicar el control.' },
  { id: null, name: 'Posesión', description: '' },
]

async function createPlan(actor: string, teamId = cadete, planExercises = exercises) {
  const [{ id }] = await queryAs<{ id: string }>(
    database, actor, save, [teamId, null, null, '2026-12-10', JSON.stringify(planExercises)],
  )
  return id
}

it('persists the coach as author and reloads the same exercises in order', async () => {
  const id = await createPlan(coachA)
  expect(await queryAs(database, coachA, 'select created_by, training_date::text from public.training_plans'))
    .toEqual([{ created_by: coachA, training_date: '2026-12-10' }])
  expect(await queryAs(database, director, 'select name, description from public.training_exercises where plan_id = $1 order by position', [id]))
    .toEqual(exercises.map(({ name, description }) => ({ name, description })))
})

it('saves the board with a new exercise and checks every marker against the team roster', async () => {
  const [{ id: playerId }] = await queryAs<{ id: string }>(database, director, `
    insert into public.players (team_id, first_name, last_name)
    values ($1, 'Alex', 'Martín') returning id
  `, [cadete])
  const board = {
    players: [{ playerId, x: 34, y: 50 }],
    arrows: [{ id: '30000000-0000-4000-8000-000000000001', kind: 'pass', from: { x: 34, y: 50 }, to: { x: 72, y: 30 } }],
  }
  const planId = await createPlan(coachA, cadete, [{ id: null, name: 'Rondo', description: '', board }])
  const [{ tactical_board: savedBoard }] = await queryAs<{ tactical_board: unknown }>(
    database, coachA, 'select tactical_board from public.training_exercises where plan_id = $1', [planId],
  )
  expect(savedBoard).toEqual(board)

  const [{ id: otherPlayerId }] = await queryAs<{ id: string }>(database, director, `
    insert into public.players (team_id, first_name, last_name)
    values ($1, 'Dani', 'López') returning id
  `, [infantil])
  await expect(createPlan(coachA, cadete, [{
    id: null, name: 'Rondo', description: '',
    board: { players: [{ playerId: otherPlayerId, x: 40, y: 40 }], arrows: [] },
  }])).rejects.toMatchObject({ code: '23514' })
  expect(await queryAs(database, coachA, 'select id from public.training_plans')).toHaveLength(1)
})

it('uses the team scope for both reads and saves, including after assignment changes', async () => {
  const id = await createPlan(coachA)
  await createPlan(director, infantil)
  expect(await queryAs(database, coachB, 'select id from public.training_plans where id = $1', [id])).toEqual([])
  expect(await queryAs(database, coachB, 'select id from public.training_exercises where plan_id = $1', [id])).toEqual([])
  await expect(createPlan(coachA, infantil)).rejects.toMatchObject({ code: '42501' })
  await expect(queryAs(database, coachB, save, [cadete, id, 1, '2026-12-11', '[]']))
    .rejects.toMatchObject({ code: '42501' })
  expect(await queryAs(database, otherUser, 'select id from public.training_plans')).toEqual([])
  await expect(queryAs(database, null, save, [cadete, null, null, '2026-12-10', '[]']))
    .rejects.toMatchObject({ code: '42501' })
  await queryAs(database, director, 'select public.save_club_team($1, $2, $3)', [cadete, 'Cadete A', []])
  expect(await queryAs(database, coachA, 'select id from public.training_plans')).toEqual([])
  expect(await queryAs(database, director, 'select id from public.training_plans where id = $1', [id])).toEqual([{ id }])
})

it('preserves exercise identity, removes deselected exercises and rejects a stale edit', async () => {
  const planId = await createPlan(coachA)
  const [first, second] = await queryAs<{ id: string }>(
    database, coachA, 'select id from public.training_exercises where plan_id = $1 order by position', [planId],
  )
  await queryAs(database, coachA, save, [cadete, planId, 1, '2026-12-11', JSON.stringify([
    { ...exercises[1], id: second.id, description: 'Cambiar parejas.' },
  ])])
  expect(await queryAs(database, coachA, 'select id, position, description from public.training_exercises where plan_id = $1', [planId]))
    .toEqual([{ id: second.id, position: 1, description: 'Cambiar parejas.' }])
  expect(await queryAs(database, coachA, 'select id from public.training_exercises where id = $1', [first.id])).toEqual([])
  await expect(queryAs(database, coachA, save, [cadete, planId, 1, '2026-12-12', '[]']))
    .rejects.toMatchObject({ code: 'PT409' })
  expect(await queryAs(database, coachA, 'select training_date::text, revision from public.training_plans where id = $1', [planId]))
    .toEqual([{ training_date: '2026-12-11', revision: 2 }])
})

it('rolls back the plan and all exercises if any exercise fails validation', async () => {
  await expect(queryAs(database, coachA, save, [cadete, null, null, '2026-12-10', JSON.stringify([
    exercises[0], { id: null, name: '', description: '' },
  ])])).rejects.toMatchObject({ code: '23514' })
  expect(await queryAs(database, director, 'select id from public.training_plans')).toEqual([])
  expect(await queryAs(database, director, 'select id from public.training_exercises')).toEqual([])
})
