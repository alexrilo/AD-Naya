// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { createClubFixture, director, coachA, queryAs } from './clubFixture'
import { authorizeUrl, exchange, sendGmail } from '../../supabase/functions/_shared/google'
import { createSettings, returnToClub } from '../../supabase/functions/_shared/gmailSettings'

const config = { clientId: 'client', secret: 'private', redirect: 'https://test.invalid/gmail-callback' }
const origin = 'http://localhost:5173'
const state = crypto.randomUUID()
const account = { email: 'club@example.test', token: 'private-token' }

it('keeps Gmail secrets, pending logins and send records outside browser roles', async () => {
  const db = await createClubFixture()
  try {
    for (const id of [null, coachA, director]) {
      for (const statement of ['select public.club_gmail_read()', 'select public.club_gmail_write(null)',
        'select * from public.gmail_pending', 'select * from public.gmail_notices']) {
        await expect(queryAs(db, id, statement)).rejects.toThrow(/permission denied/)
      }
    }
    await db.exec('set role service_role')
    // PGlite does not load the PostgREST safeupdate guard.
    const definition = await db.query<{ body: string }>(
      "select pg_get_functiondef('public.club_gmail_write(jsonb)'::regprocedure) as body")
    expect(definition.rows[0].body).not.toMatch(/delete\s+from\s+[\w.]+\s*;/i)
    await db.query("insert into public.gmail_pending (id,director_id,origin,verifier) values ($1,$2,$3,'test')",
      [state, director, origin])
    await db.query('select public.club_gmail_write($1)', [JSON.stringify(account)])
    expect((await db.query('select id from public.gmail_pending')).rows).toEqual([])
    expect((await db.query('select public.club_gmail_read() as data')).rows).toEqual([{ data: account }])
    await db.query('select public.club_gmail_write(null)')
    expect((await db.query('select public.club_gmail_read() as data')).rows).toEqual([{ data: null }])
  } finally { await db.close() }
}, 20_000)

it('asks for send and identity only and uses the code verifier', async () => {
  const params = new URL(await authorizeUrl(config, state, 'a'.repeat(64))).searchParams
  expect(params.get('scope')?.split(' ').sort()).toEqual(['email', 'https://www.googleapis.com/auth/gmail.send', 'openid'])
  expect(params.get('access_type')).toBe('offline')
  expect(params.get('state')).toBe(state)
  expect(params.get('code_challenge_method')).toBe('S256')
  expect(params.get('code_challenge')).toHaveLength(43)
  const transport = vi.fn().mockResolvedValueOnce(Response.json({
    access_token: 'access', refresh_token: account.token, scope: params.get('scope'),
  })).mockResolvedValueOnce(Response.json({ email_verified: true, email: account.email }))
  expect(await exchange(config, 'temporary', 'verifier', transport)).toEqual(account)
  expect(transport.mock.calls[0][1].body.get('code_verifier')).toBe('verifier')
})

it('does not save a connection without the sending grant', async () => {
  const transport = vi.fn().mockResolvedValue(Response.json({ access_token: 'x', refresh_token: 'y', scope: 'email' }))
  expect(await exchange(config, 'code', 'verifier', transport)).toBeNull()
})

function settingsFixture() {
  const store = {
    director: vi.fn().mockResolvedValue(director), read: vi.fn().mockResolvedValue(account),
    write: vi.fn(), start: vi.fn(), history: vi.fn(), consume: vi.fn().mockResolvedValue('verifier'),
    connect: vi.fn().mockResolvedValue(account), revoke: vi.fn(),
  }
  const handle = createSettings(store, config)
  const run = (action: string, extra = {}) => handle(new Request('https://test.invalid', {
    method: 'POST', headers: { authorization: 'Bearer session', origin },
    body: JSON.stringify({ action, ...extra }),
  }))
  return { store, run }
}

it('guards every settings action and never returns the refresh token', async () => {
  const { store, run } = settingsFixture()
  expect(await (await run('status')).json()).toEqual({ email: account.email })
  store.director.mockResolvedValue(null)
  for (const action of ['status', 'start', 'finish', 'disconnect']) expect((await run(action)).status).toBe(403)
  expect(store.write).not.toHaveBeenCalled()
  expect(store.start).not.toHaveBeenCalled()
})

it('distinguishes a missing grant from a failure while saving granted access', async () => {
  const { store, run } = settingsFixture()
  store.connect.mockResolvedValueOnce(null)
  expect(await (await run('finish', { state, code: 'code' })).json()).toEqual({ error: 'consent' })
  expect(store.write).not.toHaveBeenCalled()
  store.write.mockRejectedValueOnce(new Error('private database details'))
  const result = await run('finish', { state, code: 'another-code' })
  expect(result.status).toBe(503)
  expect(await result.json()).toEqual({ error: 'save' })
  expect(store.revoke).not.toHaveBeenCalled()
})

it('binds completion to the director and a fresh state, disconnects and revokes', async () => {
  const { store, run } = settingsFixture()
  const started = await (await run('start')).json()
  expect(new URL(started.url).searchParams.get('state')).toBe(started.state)
  expect(await (await run('finish', { state, code: 'code' })).json()).toEqual({ email: account.email })
  expect(store.consume).toHaveBeenCalledWith(state, director, origin)
  store.consume.mockResolvedValue(null)
  expect((await run('finish', { state, code: 'code' })).status).toBe(400)
  expect(store.write).toHaveBeenCalledTimes(1)
  await run('disconnect')
  expect(store.write).toHaveBeenLastCalledWith(null)
  expect(store.revoke).toHaveBeenCalledWith(account.token)
})

it('only redirects callbacks for pending flows to the configured app', async () => {
  const request = new Request(config.redirect + '?state=' + state + '&code=temporary')
  for (const site of [null, 'https://attacker.invalid']) {
    expect((await returnToClub(request, async () => site)).status).toBe(400)
  }
  const response = await returnToClub(request, async () => origin)
  expect(response.headers.get('location')).toBe(origin + '/#gmail-return?state=' + state + '&code=temporary')
})

it('refreshes authorization and sends a UTF-8 message with a single PDF to the player', async () => {
  const transport = vi.fn().mockResolvedValueOnce(Response.json({ access_token: 'fresh' }))
    .mockResolvedValueOnce(Response.json({ id: 'gmail-id' }))
  const mail = { to: 'player@example.test', subject: 'Cita médica', text: '¡Hola, Lucía!', requestId: state,
    sheet: new File(['some data'], 'private.pdf'), extension: 'pdf' as const }
  expect(await sendGmail(config, account, mail, transport)).toBe('accepted')
  const [url, options] = transport.mock.calls[1]
  expect(url).toBe('https://gmail.googleapis.com/gmail/v1/users/me/messages/send')
  expect(options.headers.Authorization).toBe('Bearer fresh')
  const mime = Buffer.from(JSON.parse(options.body).raw, 'base64url').toString()
  expect(mime).toContain('To: player@example.test\r\n')
  expect(mime).toContain('From: AD Naya <club@example.test>')
  expect(mime).toContain(Buffer.from(mail.text).toString('base64'))
  expect(mime).toContain('cita-reconocimiento.pdf')
  expect(mime).toContain(btoa('some data'))
  expect(mime).not.toContain('private.pdf')
  transport.mockResolvedValueOnce(Response.json({ error: 'invalid_grant' }, { status: 400 }))
  expect(await sendGmail(config, account, mail, transport)).toBe('reconnect')
  expect(transport).toHaveBeenCalledTimes(3)
})
