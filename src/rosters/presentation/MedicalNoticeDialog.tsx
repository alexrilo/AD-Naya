import { useEffect, useRef, useState } from 'react'
import { composeNotice, validateSheet } from '../application/medicalNotice'
import type { MedicalNoticeGateway, NoticeResult } from '../application/medicalNotice'
import type { Player } from '../application/rosterGateway'
import './medicalNotice.css'

const errors: Record<Exclude<NoticeResult, 'accepted'>, string> = {
  'invalid-sheet': 'Elige una ficha válida en PDF, JPG o PNG.',
  'too-large': 'La ficha supera los 5 MB. Elige un archivo más pequeño.',
  'invalid-request': 'No se ha podido preparar el aviso. Vuelve a abrir la ficha del jugador.',
  changed: 'Han cambiado los datos del jugador. Recarga la plantilla y comprueba el destinatario antes de enviar.',
  forbidden: 'Solo dirección deportiva puede enviar estos avisos.',
  unauthenticated: 'Tu sesión ha caducado. Vuelve a iniciar sesión.',
  'setup-required': 'Para configurar el servicio de correo, abre Correo en la cabecera y conecta el Gmail del club.',
  reconnect: 'El permiso de Google ya no está activo. Abre Correo en la cabecera y vuelve a conectar la cuenta.',
  'mail-key': 'Google ha rechazado las credenciales del club. Revisa la configuración en Supabase.',
  'mail-rejected': 'Gmail ha rechazado el envío. Comprueba el destinatario, la API de Gmail y el permiso para enviar correos.',
  unavailable: 'No se ha podido enviar el aviso. Vuelve a intentarlo más tarde.',
  unconfirmed: 'No se ha podido confirmar el envío. Comprueba la carpeta Enviados de Gmail antes de preparar otro aviso.',
}

type Attachment = { file: File; url: string; requestId: string }

export function MedicalNoticeDialog({ teamId, player, gateway, onEdit, onClose, onSent }: {
  teamId: string
  player: Player
  gateway: MedicalNoticeGateway
  onEdit: () => void
  onClose: () => void
  onSent: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const sequence = useRef(0)
  const [check, setCheck] = useState<Awaited<ReturnType<MedicalNoticeGateway['check']>>>()
  const [history, setHistory] = useState<Awaited<ReturnType<MedicalNoticeGateway['history']>>>()
  const [version, setVersion] = useState(0)
  const [attachment, setAttachment] = useState<Attachment>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Exclude<NoticeResult, 'accepted'>>()
  const { subject, text } = composeNotice(player.firstName)
  const fullName = player.firstName + ' ' + player.lastName

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => { element?.close() }
  }, [])

  useEffect(() => {
    let active = true
    void gateway.history(player.id).then(result => { if (active) setHistory(result) })
    if (player.email) void gateway.check().then((result) => { if (active) setCheck(result) })
    return () => { active = false }
  }, [gateway, player.id, player.email, version])

  useEffect(() => () => {
    if (attachment) URL.revokeObjectURL(attachment.url)
  }, [attachment])

  useEffect(() => () => { sequence.current++ }, [])

  async function choose(file?: File) {
    const selection = ++sequence.current
    setAttachment(undefined)
    setError(undefined)
    if (!file) return
    const type = await validateSheet(file).catch(() => 'invalid-sheet' as const)
    if (selection !== sequence.current) return
    if (type === 'invalid-sheet' || type === 'too-large') {
      setError(type)
      return
    }
    const mime = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg' }[type]
    setAttachment({
      file, requestId: crypto.randomUUID(), url: URL.createObjectURL(file.slice(0, file.size, mime)),
    })
  }

  async function send() {
    if (busy || !attachment || check !== 'ready' || !player.email) return
    setBusy(true)
    setError(undefined)
    const result = await gateway.send(teamId, player, attachment.file, attachment.requestId)
    setBusy(false)
    if (result === 'accepted') onSent()
    else setError(result)
  }

  return (
    <dialog className="notice-dialog" ref={dialog} aria-labelledby="medical-notice-title"
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}>
      <header>
        <h2 id="medical-notice-title">Enviar aviso de reconocimiento</h2>
        <p>{fullName}</p>
      </header>
      {history === null ? <p role="status">No se ha podido consultar el historial de avisos.</p>
        : history?.length ? <details className="notice-history">
          <summary>Últimos avisos de reconocimiento ({history.length})</summary>
          <ul>{history.map(row => <li key={row.created_at}>
            {new Date(row.created_at).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })}
            {' · '}{row.status === 'accepted' ? 'Enviado' : 'Sin confirmar · Revisa Enviados en Gmail'}
          </li>)}</ul>
        </details> : null}
      {!player.email ? <>
        <p>Este jugador no tiene correo electrónico. Añade una dirección de contacto a su ficha para enviarle la cita.</p>
        <footer>
          <button type="button" className="primary-button" onClick={onEdit}>Editar jugador</button>
          <button type="button" className="secondary-button" onClick={onClose}>Cancelar</button>
        </footer>
      </> : <>
        <dl>
          <div><dt>Para</dt><dd>{player.email}</dd></div>
          <div><dt>Asunto</dt><dd>{subject}</dd></div>
        </dl>
        <p className="notice-message">{text}</p>
        <div className="notice-file">
          <label htmlFor="notice-sheet">Ficha de la cita</label>
          <input ref={fileInput} id="notice-sheet" type="file" accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/jpeg,image/png"
            disabled={busy} aria-describedby="notice-sheet-help" hidden={Boolean(attachment)}
            onChange={(event) => { void choose(event.target.files?.[0]) }} />
          {attachment && <div>
            <a href={attachment.url} target="_blank" rel="noopener noreferrer" aria-label={'Revisar ' + attachment.file.name}>
              {attachment.file.name}
            </a>
            <button type="button" className="secondary-button" disabled={busy} onClick={() => {
              if (fileInput.current) fileInput.current.value = ''
              void choose()
            }}>Quitar</button>
          </div>}
          <small id="notice-sheet-help">{attachment ? 'Comprueba que la ficha corresponde a ' + fullName + ' antes de enviar.'
            : 'Adjunta la ficha de la Federación en PDF, JPG o PNG de hasta 5 MB.'}</small>
        </div>
        {!check && <p role="status">Comprobando el servicio de correo…</p>}
        {check && check !== 'ready' && <div className="notice-setup">
          <p role="status">{check === 'unavailable' ? 'No se ha podido comprobar el servicio de correo.' : errors[check]}</p>
          <button type="button" className="secondary-button" onClick={() => {
            setCheck(undefined)
            setVersion((v) => v + 1)
          }}>Volver a comprobar</button>
        </div>}
        {error && <p className="form-error" role="alert">{errors[error]}</p>}
        <footer>
          <button className="primary-button" type="button" disabled={!attachment || busy || check !== 'ready' || error === 'changed'}
            onClick={send}>{busy ? 'Enviando…' : 'Enviar correo'}</button>
          <button type="button" disabled={busy} className="secondary-button" onClick={onClose}>Cancelar</button>
        </footer>
      </>}
    </dialog>
  )
}
