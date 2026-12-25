import { composeNotice, MAX_BYTES, validateSheet } from './notice.ts'
import type { MailResult, NoticeResult, SheetType } from './notice.ts'

type Recipient = { firstName: string; lastName: string; email: string | null }
export type NoticeMail = ReturnType<typeof composeNotice> & {
  to: string
  sheet: File
  extension: SheetType
  requestId: string
}
type Dependencies = {
  authorize(token: string): Promise<'director' | 'forbidden' | 'unauthenticated' | 'unavailable'>
  lookup(token: string, teamId: string, playerId: string): Promise<Recipient | null>
  configured(): Promise<boolean>
  send(mail: NoticeMail, playerId: string): Promise<MailResult>
}

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'no-store',
}
const status: Record<NoticeResult | 'ready', number> = {
  ready: 200, accepted: 202, 'setup-required': 503, unavailable: 503, unconfirmed: 502,
  unauthenticated: 401, forbidden: 403, changed: 409,
  reconnect: 409, 'mail-key': 502, 'mail-rejected': 502,
  'invalid-request': 400, 'invalid-sheet': 400, 'too-large': 413,
}

function respond(code: keyof typeof status) {
  return Response.json({ code }, { status: status[code], headers })
}

function isId(value: FormDataEntryValue | null): value is string {
  return typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)
}

export function createNoticeHandler(deps: Dependencies) {
  return async (request: Request): Promise<Response> => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (!['GET', 'POST'].includes(request.method)) return new Response(null, { status: 405, headers })
    const token = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
    if (!token) return respond('unauthenticated')

    try {
      const role = await deps.authorize(token)
      if (role !== 'director') return respond(role)
      if (!await deps.configured()) return respond('setup-required')
      if (request.method === 'GET') return respond('ready')
      if (Number(request.headers.get('content-length')) > MAX_BYTES + 16384) return respond('too-large')
      const body = await request.formData().catch(() => null)
      if (!body) return respond('invalid-request')
      const teamId = body.get('teamId')
      const playerId = body.get('playerId')
      const requestId = body.get('requestId')
      if (!isId(teamId) || !isId(playerId) || !isId(requestId)) return respond('invalid-request')
      const sheet = body.get('sheet')
      if (!(sheet instanceof File) || body.getAll('sheet').length !== 1) return respond('invalid-sheet')
      const extension = await validateSheet(sheet)
      if (extension === 'invalid-sheet' || extension === 'too-large') return respond(extension)

      // The form is a snapshot for comparison. Only the roster supplies the destination.
      const player = await deps.lookup(token, teamId, playerId)
      if (!player?.email || player.email !== body.get('email') || player.firstName !== body.get('firstName')
        || player.lastName !== body.get('lastName')) return respond('changed')

      const mail: NoticeMail = { ...composeNotice(player.firstName), to: player.email, requestId, sheet, extension }
      return respond(await deps.send(mail, playerId).catch(() => 'unconfirmed' as const))
    } catch {
      return respond('unavailable')
    }
  }
}
