import { createNoticeHandler } from './handler.ts'
import { config, db, identity, store } from '../_shared/clubMail.ts'
import { sendGmail, type Account } from '../_shared/google.ts'

Deno.serve((request) => {
  let account: Account | null = null
  return createNoticeHandler({
    async authorize(token) {
      const actor = await identity(token)
      if (!actor) return 'unauthenticated'
      return actor.director ? 'director' : 'forbidden'
    },
    async configured() {
      if (!config.clientId || !config.secret) return false
      account = await store.read()
      return Boolean(account)
    },
    async lookup(_token, teamId, playerId) {
      const { data } = await db.from('players').select('first_name,last_name,email')
        .eq('team_id', teamId).eq('id', playerId).maybeSingle().throwOnError()
      return data ? { firstName: data.first_name, lastName: data.last_name, email: data.email } : null
    },
    async send(mail, playerId) {
      if (!account) return 'reconnect'
      // Gmail has no idempotency key. Reserve before submitting and retain uncertain attempts.
      const { error } = await db.from('gmail_notices').insert({ request_id: mail.requestId, player_id: playerId })
      if (error?.code === '23505') {
        const { data } = await db.from('gmail_notices').select('status')
          .eq('request_id', mail.requestId).eq('player_id', playerId).maybeSingle()
        return data?.status === 'accepted' ? 'accepted' : 'unconfirmed'
      }
      if (error) return 'unavailable'
      const status = await sendGmail(config, account, mail).catch(() => 'unconfirmed' as const)
      if (status === 'accepted' || status === 'unconfirmed') {
        await db.from('gmail_notices').update({ status }).eq('request_id', mail.requestId)
      } else {
        await db.from('gmail_notices').delete().eq('request_id', mail.requestId)
      }
      return status
    },
  })(request)
})
