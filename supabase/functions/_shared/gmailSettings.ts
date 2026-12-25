import { authorizeUrl, type Config, type Account } from './google.ts'

type Settings = {
  director(token: string): Promise<string | null>
  read(): Promise<Account | null>
  write(account: Account | null): Promise<void>
  start(state: string, user: string, origin: string, verifier: string): Promise<void>
  consume(state: string, user: string, origin: string): Promise<string | null>
  connect(config: Config, code: string, verifier: string): Promise<Account | null>
  revoke(token: string): Promise<void>
  history(playerId: string): Promise<unknown>
}

const headers = {
  'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const reply = (data: object, status = 200) => Response.json(data, { headers, status })
const validState = (id: string) => /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/.test(id)
function allowed(origin: string, app?: string) {
  return origin === 'http://localhost:5173' || origin === 'http://127.0.0.1:5173'
    || (origin === app && origin.startsWith('https://') && new URL(origin).origin === origin)
}

export function createSettings(store: Settings, config: Config, app?: string) {
  return async (request: Request) => {
    if (request.method === 'OPTIONS') return new Response(null, { headers, status: 204 })
    if (request.method !== 'POST') return reply({}, 405)
    try {
      const token = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
      const user = token && await store.director(token)
      if (!user) return reply({}, 403)
      const input = await request.json()
      if (input.action === 'history' && validState(input.playerId)) {
        return reply({ history: await store.history(input.playerId) })
      }
      if (input.action === 'disconnect') {
        const old = await store.read()
        await store.write(null)
        if (old) {
          try { await store.revoke(old.token) }
          catch { return reply({ email: null, revocationPending: true }) }
        }
        return reply({ email: null })
      }
      if (!config.clientId || !config.secret) return reply({ setup: true })
      if (input.action === 'status') return reply({ email: (await store.read())?.email ?? null })
      const origin = request.headers.get('origin') ?? ''
      if (!allowed(origin, app)) return reply({ error: 'origin' }, 400)
      if (input.action === 'start') {
        const state = crypto.randomUUID()
        const verifier = (crypto.randomUUID() + crypto.randomUUID()).replaceAll('-', '')
        await store.start(state, user, origin, verifier)
        return reply({ state, url: await authorizeUrl(config, state, verifier) })
      }
      if (input.action === 'finish' && validState(input.state) && typeof input.code === 'string' && input.code) {
        const verifier = await store.consume(input.state, user, origin)
        if (!verifier) return reply({ error: 'expired' }, 400)
        const account = await store.connect(config, input.code, verifier)
        if (!account) return reply({ error: 'consent' }, 400)
        const old = await store.read()
        try { await store.write(account) }
        catch { return reply({ error: 'save' }, 503) }
        if (old && old.email !== account.email) await store.revoke(old.token).catch(() => undefined)
        return reply({ email: account.email })
      }
      return reply({}, 400)
    } catch { return reply({}, 503) }
  }
}

// Google redirects here without a Supabase session. No credentials are exchanged here.
// Only the original director can consume the short-lived flow on the authenticated endpoint.
export async function returnToClub(request: Request, lookup: (id: string) => Promise<string | null>, app?: string) {
  const params = new URL(request.url).searchParams
  const state = params.get('state') ?? ''
  const origin = request.method === 'GET' && validState(state) ? await lookup(state) : null
  if (!origin || !allowed(origin, app)) return new Response('Enlace caducado. Vuelve a AD Naya.', { status: 400 })
  const code = params.get('code') ?? ''
  const location = origin + '/#gmail-return?' + new URLSearchParams({ state, code })
  return new Response(null, { status: 303, headers: { location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } })
}
