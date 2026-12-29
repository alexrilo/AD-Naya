import { validateCoachCredentials } from './registration.ts'
import type { CoachCredentials, CoachRegistrationResult } from './registration.ts'

type Authorization = { directorId: string } | 'forbidden' | 'unauthenticated' | 'unavailable'
type Dependencies = {
  googleEnabled: () => Promise<boolean>
  authorize: (token: string) => Promise<Authorization>
  createAccount: (directorId: string, input: CoachCredentials) => Promise<CoachRegistrationResult>
}

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
}

const statusCodes: Record<CoachRegistrationResult, number> = {
  created: 201,
  'duplicate-email': 409,
  'setup-required': 503,
  'google-disabled': 503,
  forbidden: 403,
  unauthenticated: 401,
  unavailable: 503,
  'invalid-name': 400,
  'invalid-email': 400,
  'invalid-password': 400,
}

function respond(code: CoachRegistrationResult) {
  return Response.json({ code }, { status: statusCodes[code], headers })
}

export function createRegisterCoachHandler({ authorize, createAccount, googleEnabled }: Dependencies) {
  return async (request: Request): Promise<Response> => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (request.method !== 'POST') return new Response(null, { status: 405, headers })

    const token = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
    if (!token) return respond('unauthenticated')

    try {
      const authorization = await authorize(token)
      if (typeof authorization === 'string') return respond(authorization)
      const body: unknown = await request.json().catch(() => null)
      const input = validateCoachCredentials(body)
      if (typeof input === 'string') return respond(input)
      if (input.google && !await googleEnabled()) return respond('google-disabled')
      return respond(await createAccount(authorization.directorId, input))
    } catch {
      return respond('unavailable')
    }
  }
}
