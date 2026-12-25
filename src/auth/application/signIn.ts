import type { AuthError, AuthGateway, Credentials } from './authGateway'

export type SignInError = AuthError | 'invalid-email' | 'missing-password'

export async function signIn(
  gateway: Pick<AuthGateway, 'signIn'>,
  credentials: Credentials,
): Promise<SignInError | null> {
  const email = credentials.email.trim()

  if (!/^[^\s@]+@[^\s@]+$/.test(email)) return 'invalid-email'
  if (!credentials.password) return 'missing-password'

  return gateway.signIn({ email, password: credentials.password })
}
