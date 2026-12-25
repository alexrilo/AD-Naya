import { useEffect, useRef, useState } from 'react'
import type { ClubMail, Connection } from '../application/clubMail'
import './clubMail.css'

const errors: Record<string, string> = {
  expired: 'El enlace ha caducado o se abrió en otra pestaña. Vuelve a conectar la cuenta.',
  origin: 'Abre la aplicación desde la dirección configurada para el club.',
  cancelled: 'Se ha cancelado la conexión con Google. Tu configuración anterior se mantiene.',
  consent: 'Falta autorización para enviar correos. Vuelve a conectar y acepta el permiso de envío en Google.',
  save: 'Google ha concedido el permiso, pero no se ha podido guardar la conexión. Vuelve a conectar la cuenta.',
  unavailable: 'No se ha podido comprobar la cuenta. Vuelve a intentarlo.',
}

export function ClubMailSettings({ gateway }: { gateway: ClubMail }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [account, setAccount] = useState<Connection>()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)

  async function load(result: Promise<Connection>) {
    setBusy(true)
    setConfirm(false)
    dialog.current?.showModal()
    setAccount(await result)
    setBusy(false)
  }

  useEffect(() => {
    const completion = gateway.complete()
    if (completion) {
      dialog.current?.showModal()
      void completion.then(setAccount)
    }
  }, [gateway])

  return <>
    <button className="secondary-button mail-settings" type="button" aria-label="Configuración del correo"
      title="Configuración del correo" aria-haspopup="dialog" onClick={() => void load(gateway.status())}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="2" /><path d="m3 6 9 7 9-7" />
      </svg>
      <span>Correo</span>
    </button>
    <dialog ref={dialog} className="notice-dialog club-mail" aria-labelledby="club-mail-title"
      onCancel={event => { if (busy) event.preventDefault() }}>
      <header>
        <h2 id="club-mail-title">Correo del club</h2>
        <p>Avisos de reconocimiento médico</p>
      </header>
      {busy || !account ? <p role="status">Comprobando la cuenta…</p> : <>
        {account.setup ? <p role="status">Falta configurar las credenciales de Google en Supabase. Cuando estén guardadas, pulsa Volver a comprobar.</p>
          : account.error ? <p role="alert">{errors[account.error] ?? errors.unavailable}</p>
          : confirm ? <p>¿Desconectar <strong>{account.email}</strong>? Se detendrá el envío de avisos para todo el club hasta que conectes otra cuenta.</p>
          : <>
            {account.email ? <>
              <p className="club-mail-address"><strong>Gmail conectado</strong>{account.email}</p>
              <p>Los avisos de reconocimiento saldrán de esta cuenta. Las respuestas llegarán a su bandeja de entrada.</p>
            </> : <p>Conecta el Gmail del club para enviar a cada jugador la ficha de su cita de reconocimiento médico.</p>}
            {account.revocationPending && <p role="alert">Cuenta desconectada. Retira también el acceso de AD Naya desde tu cuenta de Google.</p>}
            <p className="club-mail-help">{account.email
              ? 'AD Naya solo puede identificar la cuenta y enviar correos.'
              : 'Google pedirá permiso para identificar la cuenta y enviar correos. AD Naya no podrá leer tus mensajes.'}{' '}
              <a className="privacy-link" href="/privacidad#gmail" target="_blank" rel="noopener noreferrer">
                Política de privacidad
              </a>
            </p>
          </>}
        <footer>
          {account.error && account.error !== 'origin' && (
            <button className="primary-button" onClick={() => void load(gateway.start())}>Volver a conectar con Google</button>
          )}
          {account.error || account.setup
            ? <button className="secondary-button" onClick={() => void load(gateway.status())}>Volver a comprobar</button>
            : confirm ? <>
              <button className="primary-button" onClick={() => void load(gateway.disconnect())}>Confirmar desconexión</button>
              <button className="secondary-button" onClick={() => setConfirm(false)}>Cancelar</button>
            </> : <>
              <button className={account.email ? 'secondary-button' : 'primary-button'} onClick={() => void load(gateway.start())}>
                {account.email ? 'Cambiar cuenta' : 'Conectar con Google'}
              </button>
              {account.email && <button className="secondary-button" onClick={() => setConfirm(true)}>Desconectar</button>}
            </>}
          <button className="secondary-button" onClick={() => dialog.current?.close()}>Cerrar</button>
        </footer>
      </>}
    </dialog>
  </>
}
