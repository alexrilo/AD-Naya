import type { AttendanceEntry, AttendanceGateway, AttendanceSaveResult, AttendanceSheet } from './attendanceGateway'

export const MAX_ATTENDANCE_NOTE_LENGTH = 1000

export async function saveAttendance(
  gateway: Pick<AttendanceGateway, 'save'>,
  sheet: AttendanceSheet,
  entries: AttendanceEntry[],
): Promise<AttendanceSaveResult | { status: 'invalid' }> {
  const roster = new Set(sheet.players.map(({ id }) => id))
  const seen = new Set<string>()
  const records: AttendanceEntry[] = []

  for (const entry of entries) {
    const { playerId, status, rating } = entry
    const note = entry.note.trim()
    if (!roster.has(playerId) || seen.has(playerId) || note.length > MAX_ATTENDANCE_NOTE_LENGTH) {
      return { status: 'invalid' }
    }
    if (rating !== null && (status !== 'present' || !Number.isInteger(rating) || rating < 1 || rating > 10)) {
      return { status: 'invalid' }
    }
    seen.add(playerId)
    if (status !== 'pending' || note) records.push({ playerId, status, rating, note })
  }

  return gateway.save(sheet.teamId, sheet.planId, sheet.revision, records)
}
