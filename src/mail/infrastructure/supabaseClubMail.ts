import type { SupabaseClient } from '@supabase/supabase-js'
import type { ClubMail, Connection } from '../application/clubMail'

const pending = 'naya.gmail.state'

export function takeGmailReturn() {
  const prefix = '#gmail-return?'
  if (!location.hash.startsWith(prefix)) return null
  const params = new URLSearchParams(location.hash.slice(prefix.length))
  history.replaceState(null, '', location.pathname + '#/equipos')
  const state = params.get('state')
  const expected = sessionStorage.getItem(pending)
  sessionStorage.removeItem(pending)
  return state && state === expected ? { state, code: params.get('code') } : { state: null, code: null }
}

export function createClubMail(client: SupabaseClient, callback: ReturnType<typeof takeGmailReturn>): ClubMail {
  type Reply = Connection & { state?: string; url?: string }
  async function invoke(action: string, fields = {}): Promise<Reply> {
    try {
      const { data, error } = await client.functions.invoke<Reply>('gmail-settings', { body: { action, ...fields } })
      if (error || !data) {
        const details = await error?.context?.json?.().catch(() => null)
        return { error: details?.error ?? 'unavailable' }
      }
      return data
    } catch { return { error: 'unavailable' } }
  }
  return {
    status: () => invoke('status'),
    disconnect: () => invoke('disconnect'),
    async start() {
      const data = await invoke('start')
      if (!data.url || !data.state || !data.url.startsWith('https://accounts.google.com/')) return data
      try {
        sessionStorage.setItem(pending, data.state)
        location.assign(data.url)
        return data
      } catch { return { error: 'unavailable' } }
    },
    complete() {
      if (!callback) return null
      const result = callback
      callback = null
      if (!result.state) return Promise.resolve({ error: 'expired' })
      if (!result.code) return Promise.resolve({ error: 'cancelled' })
      return invoke('finish', result)
    },
  }
}
