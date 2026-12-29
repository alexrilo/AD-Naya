export type AuthUser = {
  id: string
  email: string
}

export interface AuthGateway {
  googleReturnError?: 'access_denied' | 'signup_disabled' | 'unavailable'
  signInWithGoogle(): Promise<'not-configured' | 'unavailable' | null>
  watchUser(listener: (user: AuthUser | null) => void): () => void
  signOut(): Promise<'unavailable' | null>
}
