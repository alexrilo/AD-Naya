import type { Player, PlayerGatewayError, PlayerInput, RosterGateway } from './rosterGateway'

export const MAX_PLAYER_NAME_LENGTH = 100

export const MAX_PLAYER_EMAIL_LENGTH = 254

function validEmail(email: string) {
  const [local, domain, extra] = email.split('@')
  if (!domain || extra !== undefined || local.length > 64 || email.length > MAX_PLAYER_EMAIL_LENGTH) return false
  const labels = domain.split('.')
  return local.split('.').every((part) => /^[a-z0-9!#$%&'*+/=?^_{}|`~-]+$/i.test(part))
    && labels.length > 1
    && labels.every((part) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i.test(part))
}

export type SavePlayerError = PlayerGatewayError
  | 'invalid-first-name' | 'invalid-last-name' | 'invalid-jersey-number' | 'invalid-email' | 'invalid-medical-date'

export async function savePlayer(
  gateway: Pick<RosterGateway, 'save'>,
  player: PlayerInput,
): Promise<Player | SavePlayerError> {
  const firstName = player.firstName.trim()
  const lastName = player.lastName.trim()
  const email = player.email?.trim() || null
  const jerseyNumber = player.jerseyNumber?.trim() || null

  if (!firstName || firstName.length > MAX_PLAYER_NAME_LENGTH) return 'invalid-first-name'
  if (!lastName || lastName.length > MAX_PLAYER_NAME_LENGTH) return 'invalid-last-name'
  if (jerseyNumber && !/^[0-9]{1,3}$/.test(jerseyNumber)) return 'invalid-jersey-number'

  if (email && !validEmail(email)) return 'invalid-email'

  const medicalExpiresOn = player.medicalExpiresOn || null
  if (medicalExpiresOn) {
    const date = new Date(medicalExpiresOn + 'T00:00:00Z')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(medicalExpiresOn) || medicalExpiresOn.startsWith('0000') ||
      Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== medicalExpiresOn) {
      return 'invalid-medical-date'
    }
  }

  return gateway.save({
    ...player, firstName, lastName, jerseyNumber,
    ...(player.medicalExpiresOn !== undefined && { medicalExpiresOn }),
    email: email?.replace(/@.+$/, (domain) => domain.toLowerCase()) ?? null,
  })
}
