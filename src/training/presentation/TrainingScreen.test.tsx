import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TrainingGateway, TrainingPlan } from '../application/trainingGateway'
import { emptyTacticalBoard } from '../../shared/application/tacticalBoard'
import { TrainingScreen } from './TrainingScreen'

const user = { id: 'coach', email: 'entrenador@example.test' }
const team = { id: 'cadete', name: 'Cadete A' }
const players = [{ id: 'player-a', name: 'Alex Mart\u00edn', jerseyNumber: '8' }]
const plan: TrainingPlan = {
  id: 'plan-a', revision: 1, date: '2026-12-10', createdBy: user.id,
  exercises: [{ id: 'exercise-a', name: 'Pases', description: 'En triángulo.', board: emptyTacticalBoard }],
}

afterEach(cleanup)

describe('planes de entrenamiento', () => {
  it('opens a saved plan with its original exercises and edits them in place', async () => {
    const client = userEvent.setup()
    const gateway: TrainingGateway = {
      load: vi.fn().mockResolvedValue({ status: 'ready', role: 'coach', team, players, plans: [plan] }),
      save: vi.fn().mockResolvedValue(null),
    }

    render(<TrainingScreen gateway={gateway} teamId={team.id} user={user} signOut={vi.fn()} />)
    await client.click(await screen.findByText('Ver ejercicios'))
    expect(screen.getByText('En triángulo.')).toBeTruthy()
    await client.click(screen.getByRole('button', { name: /editar el plan/i }))
    const editor = screen.getByRole('form', { name: 'Editar plan' })
    expect((within(editor).getByLabelText('Fecha') as HTMLInputElement).value).toBe(plan.date)
    const exercise = within(editor).getByRole('group', { name: 'Ejercicio 1' })
    const description = within(exercise).getByLabelText('Descripción (opcional)')
    await client.clear(description)
    await client.type(description, 'En grupos de tres.')
    await client.click(within(editor).getByRole('button', { name: 'Guardar plan' }))

    expect(gateway.save).toHaveBeenCalledWith({
      id: plan.id, revision: plan.revision, teamId: team.id, date: plan.date,
      exercises: [{ ...plan.exercises[0], description: 'En grupos de tres.' }],
    })
    expect(await screen.findByText('Cambios guardados.')).toBeTruthy()
  })

  it('lets the coach draw a board before saving a new exercise with the plan', async () => {
    const client = userEvent.setup()
    const gateway: TrainingGateway = {
      load: vi.fn().mockResolvedValue({ status: 'ready', role: 'coach', team, players, plans: [] }),
      save: vi.fn().mockResolvedValue(null),
    }

    render(<TrainingScreen gateway={gateway} teamId={team.id} user={user} signOut={vi.fn()} />)
    await client.click(await screen.findByRole('button', { name: 'Nuevo plan' }))
    const editor = screen.getByRole('form', { name: 'Nuevo plan' })
    await client.type(within(editor).getByLabelText('Fecha'), '2026-12-10')
    await client.click(within(editor).getByRole('button', { name: 'A\u00f1adir ejercicio' }))
    const exercise = within(editor).getByRole('group', { name: 'Ejercicio 1' })
    await client.type(within(exercise).getByLabelText('Nombre', { exact: true }), 'Rondo')
    await client.click(within(exercise).getByRole('button', { name: 'Configurar pizarra' }))
    const pitch = await within(exercise).findByRole('group', { name: 'Campo t\u00e1ctico' }, { timeout: 5000 })
    Object.defineProperty(pitch, 'getBoundingClientRect', { value: () => ({
      left: 0, top: 0, right: 300, bottom: 200, width: 300, height: 200, x: 0, y: 0, toJSON: () => ({}),
    }) })
    await client.selectOptions(within(exercise).getByLabelText('Jugador de la plantilla'), 'player-a')
    await client.click(within(exercise).getByRole('button', { name: 'Colocar jugador' }))
    await client.click(within(exercise).getByRole('button', { name: 'Dibujar pase' }))
    fireEvent.pointerUp(pitch, { clientX: 20, clientY: 20, isPrimary: true, button: 0 })
    fireEvent.pointerUp(pitch, { clientX: 180, clientY: 120, isPrimary: true, button: 0 })
    await client.click(within(editor).getByRole('button', { name: 'Guardar plan' }))

    expect(gateway.save).toHaveBeenCalledWith(expect.objectContaining({
      exercises: [expect.objectContaining({
        name: 'Rondo',
        board: expect.objectContaining({
          players: [expect.objectContaining({ playerId: 'player-a' })],
          arrows: [expect.objectContaining({ kind: 'pass' })],
        }),
      })],
    }))
    expect(await screen.findByText('Plan guardado.')).toBeTruthy()
  })

  it('hides plan details and creation controls when team access is denied', async () => {
    const gateway: TrainingGateway = {
      load: vi.fn().mockResolvedValue({ status: 'not-found' }),
      save: vi.fn(),
    }
    render(<TrainingScreen gateway={gateway} teamId="infantil" user={user} signOut={vi.fn()} />)
    expect(await screen.findByRole('heading', { name: 'Entrenamientos no disponibles' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Nuevo plan' })).toBeNull()
    expect(screen.queryByText('En triángulo.')).toBeNull()
  })
})
