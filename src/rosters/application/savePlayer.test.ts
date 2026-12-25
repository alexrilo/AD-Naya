import { describe, expect, it, vi } from 'vitest'
import { savePlayer } from './savePlayer'

const draft = {
  id: null,
  teamId: 'cadete-a',
  firstName: '  María José  ',
  lastName: "  O'Neill Pérez  ",
  jerseyNumber: ' 09 ',
  medicalExpiresOn: '2028-02-29',
  email: '  Familia+9@Example.com  ',
}
const savedPlayer = { id: 'player-id', firstName: 'María José', lastName: "O'Neill Pérez", jerseyNumber: '09', email: 'Familia+9@example.com' }

describe('savePlayer', () => {
  it('trims both fields and preserves compound names and punctuation', async () => {
    const save = vi.fn().mockResolvedValue(savedPlayer)
    await expect(savePlayer({ save }, draft)).resolves.toEqual(savedPlayer)
    expect(save).toHaveBeenCalledWith({
      ...draft, firstName: 'María José', lastName: "O'Neill Pérez", jerseyNumber: '09', email: 'Familia+9@example.com',
    })
  })

  it.each([
    ['medicalExpiresOn', '2027-02-29', 'invalid-medical-date'],
    ['medicalExpiresOn', '2026-13-01', 'invalid-medical-date'],
    ['medicalExpiresOn', '31/01/2027', 'invalid-medical-date'],
    ['email', 'sin-arroba', 'invalid-email'],
    ['email', 'invalido@dominio', 'invalid-email'],
    ['email', 'dos direcciones@equipo.es', 'invalid-email'],
    ['email', 'a@@b.es', 'invalid-email'],
    ['email', 'a@club..es', 'invalid-email'],
    ['email', 'a'.repeat(250) + '@club.es', 'invalid-email'],
    ['firstName', '   ', 'invalid-first-name'],
    ['lastName', '', 'invalid-last-name'],
    ['lastName', 'x'.repeat(101), 'invalid-last-name'],
    ['jerseyNumber', 'A7', 'invalid-jersey-number'],
    ['jerseyNumber', '1234', 'invalid-jersey-number'],
  ] as const)('rejects invalid %s without writing to the database', async (field, value, error) => {
    const save = vi.fn()
    await expect(savePlayer({ save }, { ...draft, [field]: value })).resolves.toBe(error)
    expect(save).not.toHaveBeenCalled()
  })

  it('removes an optional medical expiry when cleared', async () => {
    const save = vi.fn().mockResolvedValue(savedPlayer)
    await savePlayer({ save }, { ...draft, medicalExpiresOn: '' })
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ medicalExpiresOn: null }))
  })

  it('clears an email when editing and accepts older players without a contact', async () => {
    const save = vi.fn().mockResolvedValue(savedPlayer)
    for (const email of ['   ', null]) {
      await savePlayer({ save }, { ...draft, id: 'existing', email })
      expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ email: null }))
    }
  })

  it('converts an empty jersey number to null', async () => {
    const withoutDorsal = { ...savedPlayer, jerseyNumber: null }
    const save = vi.fn().mockResolvedValue(withoutDorsal)
    await expect(savePlayer({ save }, { ...draft, jerseyNumber: ' ' })).resolves.toEqual(withoutDorsal)
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ jerseyNumber: null }))
  })

  it('returns the database permission failure for a previously editable record', async () => {
    const save = vi.fn().mockResolvedValue('forbidden')
    await expect(savePlayer({ save }, { ...draft, id: 'existing-player' })).resolves.toBe('forbidden')
  })
})
