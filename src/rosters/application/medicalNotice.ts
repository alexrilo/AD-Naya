import type { NoticeResult } from '../../../supabase/functions/send-medical-notice/notice'
import type { Player } from './rosterGateway'

export { composeNotice, validateSheet } from '../../../supabase/functions/send-medical-notice/notice'
export type { NoticeResult } from '../../../supabase/functions/send-medical-notice/notice'

export interface MedicalNoticeGateway {
  history(playerId: string): Promise<{ created_at: string; status: 'accepted' | 'pending' | 'unconfirmed' }[] | null>
  check(): Promise<'ready' | 'setup-required' | 'forbidden' | 'unauthenticated' | 'unavailable'>
  send(teamId: string, player: Player, sheet: File, requestId: string): Promise<NoticeResult>
}
