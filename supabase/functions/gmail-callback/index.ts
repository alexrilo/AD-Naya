import { app, db } from '../_shared/clubMail.ts'
import { returnToClub } from '../_shared/gmailSettings.ts'

Deno.serve((request) => returnToClub(request, async (id) => {
  const { data } = await db.from('gmail_pending').select('origin').eq('id', id)
    .gt('expires_at', new Date().toISOString()).maybeSingle()
  return data?.origin ?? null
}, app))
