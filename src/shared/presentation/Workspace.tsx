import { useContext, type ReactNode } from 'react'
import type { AuthGateway, AuthUser } from '../../auth/application/authGateway'
import { SignOutButton } from '../../auth/presentation/SignOutButton'
import type { ClubRole } from '../application/clubRole'
import { ClubBrand } from './ClubBrand'
import { DirectorActions } from './directorActions'
import './workspace.css'

export function Workspace({ user, role, signOut, children }: {
  user: AuthUser
  role?: ClubRole
  signOut: AuthGateway['signOut']
  children: ReactNode
}) {
  const actions = useContext(DirectorActions)
  return (
    <div className="workspace">
      <header className="workspace-header">
        <div className="workspace-container workspace-header-inner">
          <ClubBrand />
          {role === 'director' && actions}
          <div className="workspace-account">
            <div className="workspace-account-detail">
              {role && <strong>{role === 'director' ? 'Dirección deportiva' : 'Entrenador'}</strong>}
              <span>{user.email}</span>
            </div>
            <SignOutButton signOut={signOut} />
          </div>
        </div>
      </header>
      <main className="workspace-container workspace-page">{children}</main>
    </div>
  )
}
