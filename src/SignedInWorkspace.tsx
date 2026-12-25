import { lazy, Suspense, useSyncExternalStore } from 'react'
import type { AttendanceGateway } from './attendance/application/attendanceGateway'
import type { MatchesGateway } from './matches/application/matchesGateway'
import type { AuthGateway, AuthUser } from './auth/application/authGateway'
import type { HistoryGateway } from './history/application/historyGateway'
import type { RosterGateway } from './rosters/application/rosterGateway'
import { matchTeamPage, readLocation, watchLocation } from './shared/presentation/teamRoutes'
import { Workspace } from './shared/presentation/Workspace'
import type { TacticsGateway } from './tactics/application/tacticsGateway'
import type { TeamsGateway } from './teams/application/teamsGateway'
import type { TeamDetailsGateway } from './teams/application/teamDetailsGateway'
import type { TrainingGateway } from './training/application/trainingGateway'

const RosterScreen = lazy(() => import('./rosters/presentation/RosterScreen').then(({ RosterScreen: Screen }) => ({ default: Screen })))
const TrainingScreen = lazy(() => import('./training/presentation/TrainingScreen').then(({ TrainingScreen: Screen }) => ({ default: Screen })))
const TacticalBoardScreen = lazy(() => import('./tactics/presentation/TacticalBoardScreen'))
const AttendanceScreen = lazy(() => import('./attendance/presentation/AttendanceScreen'))
const MatchesScreen = lazy(() => import('./matches/presentation/MatchesScreen'))
const HistoryScreen = lazy(() => import('./history/presentation/HistoryScreen'))
const TeamDetailsScreen = lazy(() => import('./teams/presentation/TeamDetailsScreen'))
const TeamsScreen = lazy(() => import('./teams/presentation/TeamsScreen').then(({ TeamsScreen: Screen }) => ({ default: Screen })))

export function SignedInWorkspace({ user, signOut, teams, roster, training, tactics, attendance, matches, history, teamDetails }: {
  user: AuthUser
  signOut: AuthGateway['signOut']
  teams: TeamsGateway
  roster: RosterGateway
  training: TrainingGateway
  tactics: TacticsGateway
  attendance: AttendanceGateway
  matches: MatchesGateway
  history: HistoryGateway
  teamDetails: TeamDetailsGateway
}) {
  const teamPage = matchTeamPage(useSyncExternalStore(watchLocation, readLocation))

  if (teamPage?.page === 'ficha') {
    const { teamId } = teamPage
    return (
      <Suspense fallback={(
        <Workspace user={user} signOut={signOut}>
          <p className="workspace-message" role="status">Cargando ficha…</p>
        </Workspace>
      )}>
        <TeamDetailsScreen key={teamId} teamId={teamId} user={user} signOut={signOut} gateway={teamDetails} />
      </Suspense>
    )
  }

  if (teamPage?.page === 'historial') {
    const { teamId, playerId } = teamPage
    return (
      <Suspense fallback={(
        <Workspace user={user} signOut={signOut}>
          <p className="workspace-message" role="status">Cargando historial…</p>
        </Workspace>
      )}>
        <HistoryScreen key={`${teamId}/${playerId}`} teamId={teamId}
          playerId={playerId} user={user} signOut={signOut} gateway={history} />
      </Suspense>
    )
  }

  if (teamPage?.page === 'partidos') {
    const { teamId } = teamPage
    return (
      <Suspense fallback={(
        <Workspace user={user} signOut={signOut}>
          <p className="workspace-message" role="status">Cargando partidos…</p>
        </Workspace>
      )}>
        <MatchesScreen key={teamId} teamId={teamId} user={user} signOut={signOut}
          gateway={matches} rosterGateway={roster} />
      </Suspense>
    )
  }

  if (teamPage?.page === 'asistencia') {
    const { teamId, planId } = teamPage
    return (
      <Suspense fallback={(
        <Workspace user={user} signOut={signOut}>
          <p className="workspace-message" role="status">Cargando la lista…</p>
        </Workspace>
      )}>
        <AttendanceScreen key={`${teamId}/${planId}`} teamId={teamId}
          planId={planId} user={user} signOut={signOut} gateway={attendance} />
      </Suspense>
    )
  }

  if (teamPage?.page === 'pizarra') {
    const { teamId, exerciseId } = teamPage
    return (
      <Suspense fallback={(
        <Workspace user={user} signOut={signOut}>
          <p className="workspace-message" role="status">Cargando pizarra…</p>
        </Workspace>
      )}>
        <TacticalBoardScreen key={`${teamId}/${exerciseId}`} teamId={teamId}
          exerciseId={exerciseId} user={user} signOut={signOut} gateway={tactics} />
      </Suspense>
    )
  }

  if (teamPage?.page === 'plantilla') {
    const { teamId } = teamPage
    return (
      <Suspense fallback={<Workspace user={user} signOut={signOut}><p role="status">Cargando plantilla…</p></Workspace>}>
        <RosterScreen key={teamId} teamId={teamId} user={user} signOut={signOut} gateway={roster} />
      </Suspense>
    )
  }

  if (teamPage?.page === 'entrenamientos') {
    const { teamId } = teamPage
    return (
      <Suspense fallback={(
        <Workspace user={user} signOut={signOut}>
          <p className="workspace-message" role="status">Cargando entrenamientos…</p>
        </Workspace>
      )}>
        <TrainingScreen key={teamId} teamId={teamId} user={user} signOut={signOut} gateway={training} />
      </Suspense>
    )
  }

  return (
    <Suspense fallback={(
      <Workspace user={user} signOut={signOut}>
        <p className="workspace-message" role="status">Cargando equipos…</p>
      </Workspace>
    )}>
      <TeamsScreen user={user} signOut={signOut} gateway={teams} />
    </Suspense>
  )
}
