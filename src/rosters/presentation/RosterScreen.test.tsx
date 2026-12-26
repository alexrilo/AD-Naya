import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RosterGateway } from '../application/rosterGateway'
import { RosterScreen } from './RosterScreen'

const user = { id: 'coach', email: 'entrenador@example.test' }
const team = { id: 'cadete', name: 'Cadete A' }
const player = { id: 'player-1', firstName: 'Álex', lastName: 'Martín', jerseyNumber: '09', email: 'alex@example.test', medicalExpiresOn: '2027-05-20' }

afterEach(cleanup)

describe('plantilla del equipo', () => {
  it.each(['director', 'coach'] as const)('confirms removal of the saved player as %s and allows retry', async (role) => {
    const client = userEvent.setup()
    const gateway: RosterGateway = {
      medicalNotice: { history: vi.fn(), check: vi.fn(), send: vi.fn() },
      load: vi.fn().mockResolvedValueOnce({ status: 'ready', role, team, players: [player] })
        .mockResolvedValueOnce({ status: 'ready', role, team, players: [] }),
      save: vi.fn(),
      remove: vi.fn().mockResolvedValueOnce('unavailable').mockResolvedValueOnce('removed'),
    }
    render(<RosterScreen gateway={gateway} teamId={team.id} user={user} signOut={vi.fn()} />)
    await client.click(await screen.findByRole('button', { name: 'Editar Álex Martín' }))
    const input = screen.getByLabelText('Nombre', { exact: true })
    await client.clear(input)
    const remove = () => client.click(screen.getByRole('button', { name: 'Eliminar de la plantilla' }))
    await remove()
    expect(screen.getByText(/¿Eliminar a Álex Martín de Cadete A/)).toBeTruthy()
    await client.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(gateway.remove).not.toHaveBeenCalled()
    expect((input as HTMLInputElement).value).toBe('')
    await remove()
    const confirm = () => client.click(screen.getByRole('button', { name: 'Confirmar eliminación' }))
    await confirm()
    expect((await screen.findByRole('alert')).textContent).toMatch(/No se ha podido eliminar/)
    await confirm()
    expect(gateway.remove).toHaveBeenCalledWith(team.id, player.id)
    expect(gateway.save).not.toHaveBeenCalled()
    expect(await screen.findByText('Aún no hay jugadores')).toBeTruthy()
    expect(screen.getByText('Álex Martín ya no forma parte de Cadete A.')).toBeTruthy()
  })

  it('adds a player to the selected team and refreshes the roster', async () => {
    const client = userEvent.setup()
    const gateway: RosterGateway = {
      medicalNotice: { history: vi.fn(), check: vi.fn(), send: vi.fn() },
      load: vi.fn().mockResolvedValueOnce({ status: 'ready', role: 'director', team, players: [] })
        .mockResolvedValueOnce({ status: 'ready', role: 'director', team, players: [player] }),
      save: vi.fn().mockResolvedValue(player),
      remove: vi.fn(),
    }

    render(<RosterScreen gateway={gateway} teamId={team.id} user={user} signOut={vi.fn()} />)
    await client.click(await screen.findByRole('button', { name: 'Añadir jugador' }))
    expect(screen.queryByRole('button', { name: 'Eliminar de la plantilla' })).toBeNull()
    await client.type(screen.getByLabelText('Nombre', { exact: true }), player.firstName)
    await client.type(screen.getByLabelText('Apellidos'), player.lastName)
    const jerseyNumber = screen.getByLabelText('Dorsal (opcional)')
    await client.type(jerseyNumber, 'A7')
    await client.click(screen.getByRole('button', { name: 'Guardar jugador' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(document.activeElement).toBe(jerseyNumber)
    expect(gateway.save).not.toHaveBeenCalled()
    await client.clear(jerseyNumber)
    await client.type(jerseyNumber, player.jerseyNumber)
    const email = screen.getByLabelText('Correo electrónico (opcional)')
    await client.type(email, 'incorrecto')
    await client.click(screen.getByRole('button', { name: 'Guardar jugador' }))
    expect(document.activeElement).toBe(email)
    expect(gateway.save).not.toHaveBeenCalled()
    await client.clear(email)
    await client.type(email, player.email)
    await client.type(screen.getByLabelText(/Caducidad del reconocimiento médico/), player.medicalExpiresOn)
    await client.click(screen.getByRole('button', { name: 'Guardar jugador' }))

    expect(gateway.save).toHaveBeenCalledWith({
      id: null, teamId: team.id, firstName: player.firstName, lastName: player.lastName, jerseyNumber: '09', email: player.email, medicalExpiresOn: player.medicalExpiresOn,
    })
    expect(await screen.findByText('Álex Martín')).toBeTruthy()
    expect(screen.getByText('Dorsal 09')).toBeTruthy()
    expect(screen.getByText(player.email)).toBeTruthy()
  })

  it('loads the existing name for editing and keeps it available after a failed save', async () => {
    const client = userEvent.setup()
    const gateway: RosterGateway = {
      medicalNotice: { history: vi.fn(), check: vi.fn(), send: vi.fn() },
      load: vi.fn().mockResolvedValue({ status: 'ready', role: 'coach', team, players: [player] }),
      save: vi.fn().mockResolvedValue('unavailable'),
      remove: vi.fn(),
    }

    render(<RosterScreen gateway={gateway} teamId={team.id} user={user} signOut={vi.fn()} />)
    await client.click(await screen.findByRole('button', { name: 'Editar Álex Martín' }))
    const editor = screen.getByRole('form', { name: 'Editar jugador' })
    expect(screen.queryByLabelText(/reconocimiento médico/i)).toBeNull()
    expect(screen.queryByText(/20\/05\/2027/)).toBeNull()
    const lastName = within(editor).getByLabelText('Apellidos') as HTMLInputElement
    const jerseyNumber = within(editor).getByLabelText('Dorsal (opcional)') as HTMLInputElement
    expect(lastName.value).toBe('Martín')
    expect(jerseyNumber.value).toBe('09')
    await client.type(lastName, ' Ruiz')
    await client.clear(jerseyNumber)
    await client.click(within(editor).getByRole('button', { name: 'Guardar jugador' }))

    expect(gateway.save).toHaveBeenCalledWith({
      id: player.id, firstName: player.firstName, email: player.email,
      teamId: team.id, lastName: 'Martín Ruiz', jerseyNumber: null,
    })
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(lastName.value).toBe('Martín Ruiz')
  })

  it('does not disclose the records or management controls of an inaccessible team', async () => {
    const gateway: RosterGateway = {
      medicalNotice: { history: vi.fn(), check: vi.fn(), send: vi.fn() },
      load: vi.fn().mockResolvedValue({ status: 'not-found' }),
      remove: vi.fn(),
      save: vi.fn(),
    }

    render(<RosterScreen gateway={gateway} teamId="infantil" user={user} signOut={vi.fn()} />)

    expect(await screen.findByRole('heading', { name: 'Plantilla no disponible' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Añadir jugador' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Volver a equipos' })).toBeTruthy()
  })
})
