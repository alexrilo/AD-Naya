import { createClient } from '@supabase/supabase-js'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/manrope'
import './styles.css'
import { createSupabaseAttendanceGateway } from './attendance/infrastructure/supabaseAttendanceGateway'
import { createSupabaseAuthGateway } from './auth/infrastructure/supabaseAuthGateway'
import { AuthScreen } from './auth/presentation/AuthScreen'
import { createSupabaseHistoryGateway } from './history/infrastructure/supabaseHistoryGateway'
import { createSupabaseMatchesGateway } from './matches/infrastructure/supabaseMatchesGateway'
import { DirectorActions } from './shared/presentation/directorActions'
import { createClubMail, takeGmailReturn } from './mail/infrastructure/supabaseClubMail'
import { ClubMailSettings } from './mail/presentation/ClubMailSettings'
import { MedicalNotifications } from './rosters/presentation/MedicalNotifications'
import { createSupabaseMedicalAlerts } from './rosters/infrastructure/supabaseMedicalAlerts'
import { createSupabaseRosterGateway } from './rosters/infrastructure/supabaseRosterGateway'
import { SignedInWorkspace } from './SignedInWorkspace'
import { createSupabaseTacticsGateway } from './tactics/infrastructure/supabaseTacticsGateway'
import { createSupabaseTeamDetailsGateway } from './teams/infrastructure/supabaseTeamDetailsGateway'
import { createSupabaseTeamsGateway } from './teams/infrastructure/supabaseTeamsGateway'
import { createSupabaseTrainingGateway } from './training/infrastructure/supabaseTrainingGateway'

function configureGateways() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

  if (!url || !key?.startsWith('sb_publishable_')) return null

  try {
    const callback = takeGmailReturn()
    const supabase = createClient(url, key, { auth: { flowType: 'pkce' } })
    const roster = createSupabaseRosterGateway(supabase)
    return {
      auth: createSupabaseAuthGateway(supabase.auth, url, key),
      teams: createSupabaseTeamsGateway(supabase),
      roster,
      alerts: createSupabaseMedicalAlerts(supabase),
      mail: createClubMail(supabase, callback),
      teamDetails: createSupabaseTeamDetailsGateway(supabase, roster),
      training: createSupabaseTrainingGateway(supabase),
      tactics: createSupabaseTacticsGateway(supabase),
      attendance: createSupabaseAttendanceGateway(supabase),
      matches: createSupabaseMatchesGateway(supabase),
      history: createSupabaseHistoryGateway(supabase),
    }
  } catch {
    return null
  }
}

const gateways = configureGateways()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthScreen
      gateway={gateways?.auth ?? null}
      renderSignedIn={(user, signOut) => gateways && (
        <DirectorActions.Provider value={<div className="director-tools">
          <ClubMailSettings gateway={gateways.mail} />
          <MedicalNotifications gateway={gateways.alerts} />
        </div>}>
          <SignedInWorkspace
            key={user.id} user={user} signOut={signOut}
            teams={gateways.teams} roster={gateways.roster} training={gateways.training} tactics={gateways.tactics}
            attendance={gateways.attendance} matches={gateways.matches} history={gateways.history}
            teamDetails={gateways.teamDetails}
          />
        </DirectorActions.Provider>
      )}
    />
  </StrictMode>,
)
