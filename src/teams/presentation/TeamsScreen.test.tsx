import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TeamsGateway } from '../application/teamsGateway'
import { TeamsScreen } from './TeamsScreen'

const user = { id: 'member', email: 'club@example.test' }
const cadete = { id: 'cadete', name: 'Cadete A', coachIds: ['coach-a'] }
const infantil = { id: 'infantil', name: 'Infantil C', coachIds: [] }
const coach = { id: 'coach-a', name: 'Ana Ruiz' }

afterEach(cleanup)

describe('equipos y permisos', () => {
  it('lets a director create a team and assign a coach', async () => {
    const client = userEvent.setup()
    const gateway: TeamsGateway = {
      registerCoach: vi.fn(),
      load: vi.fn().mockResolvedValueOnce({
        status: 'ready', role: 'director', teams: [cadete], coaches: [coach],
      }).mockResolvedValueOnce({
        status: 'ready', role: 'director', teams: [cadete, infantil], coaches: [coach],
      }),
      save: vi.fn().mockResolvedValue(null),
    }

    render(<TeamsScreen gateway={gateway} user={user} signOut={vi.fn()} />)
    await client.click(await screen.findByRole('button', { name: 'Nuevo equipo' }))
    await client.type(screen.getByLabelText('Nombre del equipo'), 'Infantil C')
    await client.click(screen.getByLabelText('Ana Ruiz'))
    await client.click(screen.getByRole('button', { name: 'Guardar equipo' }))

    expect(gateway.save).toHaveBeenCalledWith({
      id: null, name: 'Infantil C', coachIds: ['coach-a'],
    })
    expect(await screen.findByText('Infantil C')).toBeTruthy()
  })

  it('preselects current assignments when editing a team', async () => {
    const client = userEvent.setup()
    const gateway: TeamsGateway = {
      registerCoach: vi.fn(),
      load: vi.fn().mockResolvedValue({
        status: 'ready', role: 'director', teams: [cadete], coaches: [coach],
      }),
      save: vi.fn().mockResolvedValue(null),
    }

    render(<TeamsScreen gateway={gateway} user={user} signOut={vi.fn()} />)
    await client.click(await screen.findByRole('button', { name: 'Editar Cadete A' }))
    const editor = screen.getByRole('form', { name: 'Editar equipo' })
    expect((within(editor).getByLabelText('Nombre del equipo') as HTMLInputElement).value).toBe('Cadete A')
    expect((within(editor).getByLabelText('Ana Ruiz') as HTMLInputElement).checked).toBe(true)
    await client.click(within(editor).getByLabelText('Ana Ruiz'))
    await client.click(within(editor).getByRole('button', { name: 'Guardar equipo' }))

    expect(gateway.save).toHaveBeenCalledWith({ id: 'cadete', name: 'Cadete A', coachIds: [] })
  })

  it('shows a coach their teams without management controls', async () => {
    const gateway: TeamsGateway = {
      registerCoach: vi.fn(),
      load: vi.fn().mockResolvedValue({
        status: 'ready', role: 'coach', teams: [cadete], coaches: [],
      }),
      save: vi.fn(),
    }

    render(<TeamsScreen gateway={gateway} user={user} signOut={vi.fn()} />)

    expect(await screen.findByText('Cadete A')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Plantilla de Cadete A' }).getAttribute('href'))
      .toBe('#/equipos/cadete/plantilla')
    expect(screen.queryByText('Infantil C')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Nuevo equipo' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Registrar entrenador' })).toBeNull()
    expect(screen.queryByRole('button', { name: /editar/i })).toBeNull()
    expect(gateway.save).not.toHaveBeenCalled()
  })

  it('explains why a signed-in user without a club role cannot view teams', async () => {
    const gateway: TeamsGateway = {
      registerCoach: vi.fn(),
      load: vi.fn().mockResolvedValue({ status: 'unassigned' }),
      save: vi.fn(),
    }
    render(<TeamsScreen gateway={gateway} user={user} signOut={vi.fn()} />)

    expect(await screen.findByText('Acceso pendiente')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Nuevo equipo' })).toBeNull()
  })
})
