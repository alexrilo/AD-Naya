export const MAX_COACH_NAME_LENGTH = 120
export const MAX_COACH_EMAIL_LENGTH = 254

export type CoachCredentials = { name: string; email: string }
export type CoachValidationError = 'invalid-name' | 'invalid-email'
export type CoachRegistrationResult = 'created' | 'duplicate-email' | 'setup-required' | 'google-disabled' | 'forbidden' | 'unauthenticated' | 'unavailable' | CoachValidationError

export function validateCoachCredentials(input: unknown): CoachCredentials | CoachValidationError {
  const values = input && typeof input === 'object' ? input as Record<string, unknown> : {}
  const name = typeof values.name === 'string' ? values.name.trim() : ''
  const email = typeof values.email === 'string' ? values.email.trim().toLowerCase() : ''

  if (!name || name.length > MAX_COACH_NAME_LENGTH) return 'invalid-name'
  if (email.length > MAX_COACH_EMAIL_LENGTH || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'invalid-email'
  return { name, email }
}
