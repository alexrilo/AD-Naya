export const MAX_COACH_NAME_LENGTH = 120
export const MAX_COACH_EMAIL_LENGTH = 254
export const MIN_COACH_PASSWORD_LENGTH = 12

export type CoachCredentials = { name: string; email: string } & (
  | { google: true; password?: never }
  | { google?: false; password: string }
)
export type CoachValidationError = 'invalid-name' | 'invalid-email' | 'invalid-password'
export type CoachRegistrationResult = 'created' | 'duplicate-email' | 'setup-required' | 'google-disabled' | 'forbidden' | 'unauthenticated' | 'unavailable' | CoachValidationError

export function validateCoachCredentials(input: unknown): CoachCredentials | CoachValidationError {
  const values = input && typeof input === 'object' ? input as Record<string, unknown> : {}
  const name = typeof values.name === 'string' ? values.name.trim() : ''
  const email = typeof values.email === 'string' ? values.email.trim().toLowerCase() : ''
  const password = typeof values.password === 'string' ? values.password : ''

  if (!name || name.length > MAX_COACH_NAME_LENGTH) return 'invalid-name'
  if (email.length > MAX_COACH_EMAIL_LENGTH || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'invalid-email'
  if (values.google === true) return { name, email, google: true }
  if (password.length < MIN_COACH_PASSWORD_LENGTH || !password.trim() || new TextEncoder().encode(password).length > 72) {
    return 'invalid-password'
  }
  return { name, email, password }
}
