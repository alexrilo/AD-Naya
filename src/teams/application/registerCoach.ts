import { validateCoachCredentials } from '../../../supabase/functions/register-coach/registration'
import type { CoachCredentials, CoachRegistrationResult } from '../../../supabase/functions/register-coach/registration'

export type { CoachCredentials, CoachRegistrationResult }
export {
  MAX_COACH_EMAIL_LENGTH, MAX_COACH_NAME_LENGTH, MIN_COACH_PASSWORD_LENGTH,
} from '../../../supabase/functions/register-coach/registration'

export interface CoachRegistrationGateway {
  registerCoach(credentials: CoachCredentials): Promise<CoachRegistrationResult>
}

export async function registerCoach(gateway: CoachRegistrationGateway, credentials: CoachCredentials) {
  const validation = validateCoachCredentials(credentials)
  if (typeof validation === 'string') return validation
  return gateway.registerCoach(validation)
}
