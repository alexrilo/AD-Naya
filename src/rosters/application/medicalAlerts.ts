export type MedicalAlert = {
  playerId: string
  playerName: string
  teamId: string
  teamName: string
  expiresOn: string
  daysLeft: number
  isRead: boolean
}

export type MedicalAlertStatus = 'read' | 'unread' | 'dismissed'

export interface MedicalAlertsGateway {
  load(): Promise<MedicalAlert[] | null>
  setStatus(item: MedicalAlert, status: MedicalAlertStatus): Promise<MedicalAlert[] | null>
}
