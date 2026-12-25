import type { ClubRole } from '../../shared/application/clubRole'
import type { RosterPlayer } from '../../shared/application/tacticalBoard'

export type AttendanceStatus = 'pending' | 'present' | 'absent'

export type AttendanceEntry = {
  playerId: string
  status: AttendanceStatus
  rating: number | null
  note: string
}

export type AttendanceSheet = {
  teamId: string
  planId: string
  revision: number
  date: string
  teamName: string
  role: ClubRole
  players: RosterPlayer[]
  entries: AttendanceEntry[]
}

export type AttendanceLoadResult =
  | { status: 'ready'; sheet: AttendanceSheet }
  | { status: 'not-found' | 'setup-required' | 'unavailable' }

export type AttendanceSaveResult =
  | { status: 'saved'; revision: number }
  | { status: 'conflict' | 'forbidden' | 'unavailable' }

export interface AttendanceGateway {
  load(teamId: string, planId: string, userId: string): Promise<AttendanceLoadResult>
  save(teamId: string, planId: string, revision: number, entries: AttendanceEntry[]): Promise<AttendanceSaveResult>
}
