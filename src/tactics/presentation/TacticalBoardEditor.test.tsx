import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BoardSaveResult, ExerciseBoard, TacticsGateway } from '../application/tacticsGateway'
import { TacticalBoardEditor } from './TacticalBoardEditor'

const data: ExerciseBoard = {
  status: 'ready', teamName: 'Cadete', role: 'coach', revision: 1,
  exercise: { id: 'exercise', name: 'Rondo', description: '' },
  players: [], board: { players: [], arrows: [] },
}

function open(save: TacticsGateway['save'], userId = 'coach', revision = 1) {
  return render(<TacticalBoardEditor teamId="cadete" userId={userId} data={{ ...data, revision }}
    gateway={{ save, load: vi.fn() }} />)
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const pause = () => act(async () => { await vi.advanceTimersByTimeAsync(2000) })

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.useRealTimers()
})

describe('guardado automático de la pizarra', () => {
  it('serializes saves, retaining edits made while waiting for the server', async () => {
    let resolve!: (result: BoardSaveResult) => void
    const response = new Promise<BoardSaveResult>((done) => { resolve = done })
    const save = vi.fn().mockReturnValueOnce(response).mockResolvedValue({ status: 'saved', revision: 3 })
    open(save)
    click('Añadir cono')
    click('Añadir balón')
    expect(save).not.toHaveBeenCalled()
    await pause()
    expect(save).toHaveBeenCalledTimes(1)
    click('Añadir pica')
    await pause()
    expect(save).toHaveBeenCalledTimes(1)
    await act(async () => { resolve({ status: 'saved', revision: 2 }) })
    await pause()
    expect(save).toHaveBeenCalledTimes(2)
    expect(save.mock.calls[1][1]).toBe(2)
    expect(save.mock.calls[1][2].equipment).toHaveLength(3)
    expect(localStorage.length).toBe(0)
  })

  it('keeps the draft on failure, restores it only for its owner and retries manually', async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ status: 'saved', revision: 2 })
    const editor = open(save)
    click('Añadir balón')
    await pause()
    expect(screen.getByRole('alert').textContent).toContain('No se ha podido guardar')
    await pause()
    expect(save).toHaveBeenCalledTimes(1)
    editor.unmount()
    const other = open(save, 'other')
    expect(screen.queryByRole('button', { name: 'Balón' })).toBeNull()
    other.unmount()
    open(save)
    expect(screen.getByRole('button', { name: 'Balón' })).toBeTruthy()
    click('Guardar pizarra')
    await pause()
    expect(save).toHaveBeenCalledTimes(2)
    expect(localStorage.length).toBe(0)
  })

  it('does not send an outdated draft over a newer revision', async () => {
    const save = vi.fn()
    const editor = open(save)
    click('Añadir cono')
    editor.unmount()
    open(save, 'coach', 2)
    await pause()
    expect(save).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Cono' })).toBeNull()
  })
})
