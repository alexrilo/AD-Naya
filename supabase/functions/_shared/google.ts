import type { NoticeMail } from '../send-medical-notice/handler.ts'
import type { MailResult } from '../send-medical-notice/notice.ts'

export type Config = { clientId: string; secret: string; redirect: string }
export type Account = { email: string; token: string }
const scope = 'https://www.googleapis.com/auth/gmail.send'
const utf8 = new TextEncoder()

function base64(bytes: Uint8Array) {
  const chunks = []
  for (let i = 0; i < bytes.length; i += 24576) {
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))))
  }
  return chunks.join('')
}

function url64(bytes: Uint8Array) {
  return base64(bytes).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

export async function authorizeUrl(config: Config, state: string, verifier: string) {
  const challenge = await crypto.subtle.digest('SHA-256', utf8.encode(verifier))
  const params = new URLSearchParams({
    client_id: config.clientId, redirect_uri: config.redirect, response_type: 'code',
    state, scope: 'openid email ' + scope, prompt: 'select_account consent', access_type: 'offline',
    code_challenge_method: 'S256', code_challenge: url64(new Uint8Array(challenge)),
  })
  return 'https://accounts.google.com/o/oauth2/v2/auth?' + params
}

async function tokens(config: Config, params: Record<string, string>, transport: typeof fetch) {
  const response = await transport('https://oauth2.googleapis.com/token', {
    method: 'POST', signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({ client_id: config.clientId, client_secret: config.secret, ...params }),
  })
  return await response.json()
}

export async function exchange(config: Config, code: string, verifier: string, transport = fetch): Promise<Account | null> {
  const result = await tokens(config, {
    code, code_verifier: verifier, grant_type: 'authorization_code', redirect_uri: config.redirect,
  }, transport)
  if (!result.access_token || !result.refresh_token || !result.scope?.split(' ').includes(scope)) return null
  const info = await transport('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { Authorization: 'Bearer ' + result.access_token }, signal: AbortSignal.timeout(8000),
  })
  if (!info.ok) return null
  const profile = await info.json()
  return profile.email_verified === true && profile.email ? { email: profile.email, token: result.refresh_token } : null
}

export async function revoke(token: string) {
  const result = await fetch('https://oauth2.googleapis.com/revoke', {
    method: 'POST', body: new URLSearchParams({ token }), signal: AbortSignal.timeout(8000),
  })
  if (!result.ok && result.status !== 400) throw new Error('Revocation unavailable')
}

async function message(mail: NoticeMail, sender: string) {
  const boundary = 'naya-' + mail.requestId
  const mime = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg' }[mail.extension]
  const attachment = base64(new Uint8Array(await mail.sheet.arrayBuffer()))
  const lines = [
    'From: AD Naya <' + sender + '>', 'To: ' + mail.to,
    'Subject: =?UTF-8?B?' + base64(utf8.encode(mail.subject)) + '?=',
    'MIME-Version: 1.0', 'Content-Type: multipart/mixed; boundary="' + boundary + '"', '',
    '--' + boundary, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '',
    base64(utf8.encode(mail.text)).replace(/.{76}/g, '$&\r\n'),
    '--' + boundary, 'Content-Type: ' + mime,
    'Content-Disposition: attachment; filename="cita-reconocimiento.' + mail.extension + '"',
    'Content-Transfer-Encoding: base64', '', attachment.replace(/.{76}/g, '$&\r\n'),
    '--' + boundary + '--', '',
  ]
  return url64(utf8.encode(lines.join('\r\n')))
}

export async function sendGmail(config: Config, account: Account, mail: NoticeMail, transport = fetch): Promise<MailResult> {
  if (![account.email, mail.to].every(email => /^[^\s,;<>@]+@[^\s,;<>@]+$/.test(email))) return 'mail-rejected'
  const result = await tokens(config, { refresh_token: account.token, grant_type: 'refresh_token' }, transport)
    .catch(() => null)
  if (result?.error === 'invalid_grant') return 'reconnect'
  if (result?.error === 'invalid_client') return 'mail-key'
  if (!result?.access_token) return 'unavailable'
  const raw = await message(mail, account.email)
  const response = await transport('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST', signal: AbortSignal.timeout(20000),
    headers: { Authorization: 'Bearer ' + result.access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw }),
  })
  if (response.status === 401) return 'reconnect'
  if (response.status >= 500) return 'unconfirmed'
  if (response.status === 429) return 'unavailable'
  if (!response.ok) return 'mail-rejected'
  return (await response.json())?.id ? 'accepted' : 'unconfirmed'
}
