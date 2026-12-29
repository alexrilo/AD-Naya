export type AuthUser = {
  id: string
  email: string
}

export type Credentials = {
  email: string
  password: string
}

export type AuthError = 'invalid-credentials' | 'rate-limited' | 'unavailable'

export interface AuthGateway {
  googleReturnError?: 'access_denied' | 'signup_disabled' | 'unavailable'
  signInWithGoogle(): Promise<'not-configured' | 'unavailable' | null>
  watchUser(listener: (user: AuthUser | null) => void): () => void
  signIn(credentials: Credentials): Promise<AuthError | null>
  signOut(): Promise<'unavailable' | null>
}
