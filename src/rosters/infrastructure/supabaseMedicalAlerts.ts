import type { SupabaseClient } from '@supabase/supabase-js'
import type { MedicalAlert, MedicalAlertsGateway } from '../application/medicalAlerts'

export function createSupabaseMedicalAlerts(client: SupabaseClient): MedicalAlertsGateway {
  async function request(name: string, params = {}) {
    try {
      const { data, error } = await client.rpc(name, params)
      return error || !Array.isArray(data) ? null : data as MedicalAlert[]
    } catch {
      return null
    }
  }
  return {
    load: () => request('get_medical_alerts'),
    setStatus(item, status) {
      return request('set_medical_alert_status', {
        p_player_id: item.playerId, p_expires_on: item.expiresOn, p_status: status,
      })
    },
  }
}
