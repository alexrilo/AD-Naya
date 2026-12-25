import { FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js'
import type { MedicalNoticeGateway, NoticeResult } from '../application/medicalNotice'

export function createMedicalNoticeGateway(client: SupabaseClient): MedicalNoticeGateway {
  async function invoke(body?: FormData): Promise<NoticeResult | 'ready'> {
    const fallback = body ? 'unconfirmed' : 'unavailable'
    try {
      const { data, error } = await client.functions.invoke<{ code: string }>('send-medical-notice', {
        method: body ? 'POST' : 'GET', body, timeout: body ? 35000 : 10000,
      })
      if (!error) {
        if (!body && data?.code === 'ready') return 'ready'
        return body && data?.code === 'accepted' ? 'accepted' : fallback
      }
      if (!(error instanceof FunctionsHttpError)) return fallback
      const response: Response = error.context
      if (response.status === 401) return 'unauthenticated'
      if (response.status === 403) return 'forbidden'
      if (response.status === 404) return 'setup-required'
      if (response.status === 413) return 'too-large'
      const result = await response.json().catch(() => null)
      switch (result?.code) {
        case 'reconnect': case 'mail-key': case 'mail-rejected':
        case 'setup-required': case 'changed': case 'invalid-sheet':
        case 'invalid-request': case 'unavailable': return result.code
        default: return fallback
      }
    } catch {
      return fallback
    }
  }

  return {
    async history(playerId) {
      try {
        const { data } = await client.functions.invoke('gmail-settings', { body: { action: 'history', playerId } })
        return data?.history ?? null
      } catch { return null }
    },
    async check() {
      const result = await invoke()
      return result === 'ready' || result === 'setup-required' || result === 'forbidden'
        || result === 'unauthenticated' ? result : 'unavailable'
    },
    async send(teamId, player, sheet, requestId) {
      if (!player.email) return 'changed'
      const body = new FormData()
      body.set('teamId', teamId)
      body.set('playerId', player.id)
      body.set('email', player.email)
      body.set('firstName', player.firstName)
      body.set('lastName', player.lastName)
      body.set('requestId', requestId)
      body.set('sheet', sheet)
      const result = await invoke(body)
      return result === 'ready' ? 'unconfirmed' : result
    },
  }
}
