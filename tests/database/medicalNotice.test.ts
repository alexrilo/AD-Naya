// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { createNoticeHandler } from '../../supabase/functions/send-medical-notice/handler'
import { composeNotice, MAX_BYTES, validateSheet } from '../../supabase/functions/send-medical-notice/notice'

const player = { firstName: 'Lucía', lastName: 'Santos', email: 'lucia@example.test' }
const playerId = crypto.randomUUID()
const teamId = crypto.randomUUID()
const requestId = crypto.randomUUID()
const pdf = new File(['%PDF-1.4\nexample\n%%EOF'], 'cita.pdf', { type: 'application/pdf' })

function request(file: File | null = pdf, email = player.email, token = 'session') {
  const body = new FormData()
  for (const [key, value] of Object.entries({ playerId, teamId, requestId, ...player, email })) body.set(key, value)
  if (file) body.set('sheet', file)
  body.set('subject', 'No autorizado')
  body.set('bcc', 'external@example.test')
  return new Request('https://test.invalid', {
    method: 'POST', headers: token ? { Authorization: 'Bearer ' + token } : {}, body,
  })
}

function setup() {
  const authorize = vi.fn().mockResolvedValue('director')
  const lookup = vi.fn().mockResolvedValue(player)
  const send = vi.fn().mockResolvedValue('accepted')
  return { lookup, authorize, send, handle: createNoticeHandler({ authorize, lookup, send, configured: async () => true }) }
}

it('does not disclose or send player information to unauthorized callers', async () => {
  const { handle, authorize, lookup, send } = setup()
  expect((await handle(request(pdf, player.email, ''))).status).toBe(401)
  authorize.mockResolvedValue('forbidden')
  expect((await handle(request())).status).toBe(403)
  expect(lookup).not.toHaveBeenCalled()
  expect(send).not.toHaveBeenCalled()
})

it('requires a current roster email and a matching player before sending', async () => {
  const { handle, lookup, send } = setup()
  expect((await handle(request(pdf, 'another@example.test'))).status).toBe(409)
  lookup.mockResolvedValueOnce({ ...player, firstName: 'Otra' })
  expect((await handle(request())).status).toBe(409)
  lookup.mockResolvedValueOnce({ ...player, email: null })
  expect((await handle(request())).status).toBe(409)
  lookup.mockResolvedValueOnce(null)
  expect((await handle(request())).status).toBe(409)
  expect(send).not.toHaveBeenCalled()
})

it('rejects missing, disguised and oversized appointment sheets', async () => {
  const { handle, send } = setup()
  expect((await handle(request(null))).status).toBe(400)
  const fake = new File(['not a PDF'], 'fake.pdf', { type: 'application/pdf' })
  expect((await handle(request(fake))).status).toBe(400)
  expect(await validateSheet(new File([new Uint8Array(MAX_BYTES + 1)], 'big.png'))).toBe('too-large')
  expect(send).not.toHaveBeenCalled()
})

it('uses the server template and the original attachment, with no arbitrary recipient or subject', async () => {
  const { handle, lookup, send } = setup()
  const response = await handle(request())
  expect(await response.json()).toEqual({ code: 'accepted' })
  expect(lookup).toHaveBeenCalledWith('session', teamId, playerId)
  const mail = send.mock.calls[0][0]
  expect(mail).toMatchObject({ to: player.email, ...composeNotice('Lucía'), requestId })
  expect(mail.text).toContain('Lucía')
  expect(mail.text).toContain('ficha')
  expect(mail).not.toHaveProperty('bcc')
  expect(await mail.sheet.text()).toBe(await pdf.text())
  expect(send.mock.calls[0][1]).toBe(playerId)
})

it('reports missing configuration and never reports delivery on errors', async () => {
  const deps = setup()
  const handle = createNoticeHandler({ ...deps, configured: async () => false })
  expect((await handle(request())).status).toBe(503)
  expect(deps.send).not.toHaveBeenCalled()
  deps.send.mockRejectedValueOnce(new Error('private data'))
  const result = await deps.handle(request())
  expect(result.status).toBe(502)
  expect(await result.text()).not.toContain('private data')
})
