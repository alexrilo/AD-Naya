const teamPagePattern = /^#\/equipos\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/(plantilla|entrenamientos|partidos)$/i
const teamDetailsPattern = /^#\/equipos\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i
const trainingDetailPattern = /^#\/equipos\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/entrenamientos\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/(pizarra|asistencia)$/i
const historyPagePattern = /^#\/equipos\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/plantilla\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/historial$/i

type TeamSection = 'plantilla' | 'entrenamientos' | 'partidos'

type TeamPage =
  | { teamId: string; page: TeamSection }
  | { teamId: string; page: 'ficha' }
  | { teamId: string; exerciseId: string; page: 'pizarra' }
  | { teamId: string; planId: string; page: 'asistencia' }
  | { teamId: string; playerId: string; page: 'historial' }

export const teamsHref = '#/equipos'

export function teamDetailsHref(teamId: string) {
  return `${teamsHref}/${encodeURIComponent(teamId)}`
}

export function teamPageHref(teamId: string, page: TeamSection) {
  return `${teamDetailsHref(teamId)}/${page}`
}

export function tacticalBoardHref(teamId: string, exerciseId: string) {
  return `${teamPageHref(teamId, 'entrenamientos')}/${encodeURIComponent(exerciseId)}/pizarra`
}

export function attendanceHref(teamId: string, planId: string) {
  return `${teamPageHref(teamId, 'entrenamientos')}/${encodeURIComponent(planId)}/asistencia`
}

export function playerHistoryHref(teamId: string, playerId: string) {
  return `${teamPageHref(teamId, 'plantilla')}/${encodeURIComponent(playerId)}/historial`
}

export function readLocation() {
  return window.location.hash
}

export function matchTeamPage(hash: string): TeamPage | null {
  const teamDetails = teamDetailsPattern.exec(hash)
  if (teamDetails) return { teamId: teamDetails[1], page: 'ficha' }

  const history = historyPagePattern.exec(hash)
  if (history) return { teamId: history[1], playerId: history[2], page: 'historial' }

  const detail = trainingDetailPattern.exec(hash)
  if (detail) {
    const [, teamId, id, page] = detail
    return page.toLowerCase() === 'pizarra'
      ? { teamId, exerciseId: id, page: 'pizarra' }
      : { teamId, planId: id, page: 'asistencia' }
  }

  const match = teamPagePattern.exec(hash)
  if (!match) return null

  const page = match[2].toLowerCase() as TeamSection
  return { teamId: match[1], page }
}

export function watchLocation(listener: () => void) {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}
