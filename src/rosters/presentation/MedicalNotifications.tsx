import { useEffect, useRef, useState } from 'react'
import { teamPageHref } from '../../shared/presentation/teamRoutes'
import type { MedicalAlert, MedicalAlertsGateway, MedicalAlertStatus } from '../application/medicalAlerts'
import './medicalNotifications.css'

function remaining(days: number) {
  if (days === 0) return 'Caduca hoy'
  if (days === 1) return 'Mañana'
  if (days === -1) return 'Ayer'
  return (days < 0 ? 'Hace ' : 'En ') + Math.abs(days) + ' días'
}

function AlertGroup({ items, title, close, update, saving }: {
  items: MedicalAlert[]
  title: string
  close: () => void
  update: (item: MedicalAlert, status: MedicalAlertStatus) => void
  saving: boolean
}) {
  if (!items.length) return null
  return <section className="medical-group">
    <h3>{title} <span>({items.length})</span></h3>
    <ul>
      {items.map((item) => <li key={item.playerId} data-read={item.isRead}>
        <div>
          <strong className="alert-player">{item.playerName}</strong>
          <a href={teamPageHref(item.teamId, 'plantilla')} onClick={close}
            aria-label={'Ver plantilla de ' + item.teamName + ' de ' + item.playerName}>{item.teamName}</a>
        </div>
        <div className="medical-deadline">
          <strong data-urgent={item.daysLeft <= 0 || undefined}>{remaining(item.daysLeft)}</strong>
          <time dateTime={item.expiresOn}>{item.expiresOn.split('-').reverse().join('/')}</time>
        </div>
        <div className="medical-actions">
          <button type="button" disabled={saving} onClick={() => update(item, item.isRead ? 'unread' : 'read')}
            aria-label={(item.isRead ? 'Marcar como no leída' : 'Marcar como leída') + ' la notificación de ' + item.playerName}>
            {item.isRead ? 'Marcar como no leída' : 'Marcar como leída'}
          </button>
          <button type="button" disabled={saving} onClick={() => update(item, 'dismissed')}
            aria-label={'Eliminar notificación de ' + item.playerName}>Eliminar</button>
        </div>
      </li>)}
    </ul>
  </section>
}

export function MedicalNotifications({ gateway }: { gateway: MedicalAlertsGateway }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [alerts, setAlerts] = useState<MedicalAlert[] | null>()
  const [version, setVersion] = useState(0)
  const [open, setOpen] = useState(false)
  const [removed, setRemoved] = useState<MedicalAlert>()
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const revision = useRef(0)
  const count = alerts?.filter(item => !item.isRead).length ?? 0

  async function update(item: MedicalAlert, status: MedicalAlertStatus) {
    if (saving) return
    revision.current++
    setSaving(true)
    setFailed(false)
    const result = await gateway.setStatus(item, status)
    revision.current++
    setSaving(false)
    if (!result) {
      setFailed(true)
      return
    }
    setAlerts(result)
    if (status === 'dismissed') setRemoved(item)
    else if (removed?.playerId === item.playerId) setRemoved(undefined)
  }

  useEffect(() => {
    let current = true
    const requested = revision.current
    void gateway.load().then((items) => {
      if (current && requested === revision.current) setAlerts(items)
    })
    return () => { current = false }
  }, [gateway, version])

  useEffect(() => {
    function refresh() {
      if (document.visibilityState === 'visible') setVersion((v) => v + 1)
    }
    const timer = window.setInterval(refresh, 300000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  const close = () => dialog.current?.close()
  const actions = { update, saving, close }
  return <div className="director-notifications">
    <button className="secondary-button medical-bell" type="button" aria-haspopup="dialog"
      aria-expanded={open} aria-label={'Notificaciones' + (count ? ' (' + count + ')' : '')}
      onClick={() => {
        setFailed(false)
        setRemoved(undefined)
        setVersion((v) => v + 1)
        setOpen(true)
        dialog.current?.showModal()
      }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 10a7 7 0 0 1 14 0c0 3 1 5 2 7H3c1-2 2-4 2-7ZM10 20a2.3 2.3 0 0 0 4 0M12 2v1" />
      </svg>
      <span>Notificaciones</span>
      {count > 0 && <b>{count}</b>}
      {alerts === null && <b title="No se han podido consultar los avisos">!</b>}
    </button>
    <dialog ref={dialog} className="medical-dialog" aria-labelledby="medical-title" onClose={() => setOpen(false)}>
      <header>
        <h2 id="medical-title">Reconocimientos médicos</h2>
        <button type="button" className="secondary-button" onClick={close} aria-label="Cerrar notificaciones">Cerrar</button>
      </header>
      {open && <div className="medical-content">
        {alerts === undefined && <p role="status">Consultando las fechas del club…</p>}
        {alerts === null && <>
          <p role="alert">No se han podido consultar los reconocimientos.</p>
          <button type="button" className="secondary-button" onClick={() => {
            setAlerts(undefined)
            setVersion((v) => v + 1)
          }}>Reintentar</button>
        </>}
        {alerts && (alerts.length === 0
          ? <p>No hay notificaciones de reconocimiento médico.</p>
          : <>
            <AlertGroup title="Caducan en un mes o menos" items={alerts.filter((a) => a.daysLeft >= 0)} {...actions} />
            <AlertGroup title="Caducados" items={alerts.filter((a) => a.daysLeft < 0).reverse()} {...actions} />
          </>)}
        {(removed || failed) && <div className="medical-feedback">
          {failed && <p role="alert">No se ha podido guardar el cambio. Vuelve a intentarlo.</p>}
          {removed && <>
            <span role="status">Notificación de {removed.playerName} eliminada.</span>
            <button type="button" className="secondary-button" disabled={saving}
              onClick={() => update(removed, removed.isRead ? 'read' : 'unread')}>Deshacer</button>
          </>}
        </div>}
      </div>}
    </dialog>
  </div>
}
