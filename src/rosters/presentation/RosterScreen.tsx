import { useEffect, useRef, useState } from 'react'
import type { AuthGateway, AuthUser } from '../../auth/application/authGateway'
import { playerHistoryHref, teamsHref } from '../../shared/presentation/teamRoutes'
import { Workspace } from '../../shared/presentation/Workspace'
import type { Player, PlayerInput, RosterGateway, TeamRoster } from '../application/rosterGateway'
import { MedicalNoticeDialog } from './MedicalNoticeDialog'
import { PlayerEditor } from './PlayerEditor'

export function RosterScreen({ teamId, gateway, user, signOut }: {
  teamId: string
  gateway: RosterGateway
  user: AuthUser
  signOut: AuthGateway['signOut']
}) {
  const [roster, setRoster] = useState<TeamRoster>()
  const [loadVersion, setLoadVersion] = useState(0)
  const [draft, setDraft] = useState<PlayerInput | null>(null)
  const [recipient, setRecipient] = useState<Player | null>(null)
  const [notice, setNotice] = useState('')
  const pageHeading = useRef<HTMLHeadingElement>(null)
  const editorTrigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let active = true
    void gateway.load(teamId, user.id).then((result) => {
      if (active) setRoster(result)
    })
    return () => { active = false }
  }, [gateway, teamId, user.id, loadVersion])

  useEffect(() => { pageHeading.current?.focus() }, [])

  useEffect(() => {
    if (!draft && editorTrigger.current) {
      editorTrigger.current.focus()
      editorTrigger.current = null
    }
  }, [draft])

  function reload() {
    setRoster(undefined)
    setLoadVersion((version) => version + 1)
  }

  function openEditor(player: PlayerInput, trigger: HTMLButtonElement) {
    editorTrigger.current = trigger
    setNotice('')
    setDraft(player)
  }

  const ready = roster?.status === 'ready' ? roster : undefined
  const playerId = draft?.id

  function finishEditing(message: string) {
    setNotice(message)
    editorTrigger.current = null
    setDraft(null)
    pageHeading.current?.focus()
    reload()
  }

  return (
    <Workspace user={user} signOut={signOut} role={ready?.role}>
      <a className="workspace-back" href={teamsHref}>Volver a equipos</a>
      <div className="workspace-heading" data-editor-open={draft ? '' : undefined}>
        <h1 ref={pageHeading} tabIndex={-1}>{ready ? `Plantilla de ${ready.team.name}` : 'Plantilla'}</h1>
        {ready && (
          <button type="button" className="primary-button" disabled={Boolean(draft)}
            onClick={(event) => openEditor({
              id: null, teamId, firstName: '', lastName: '', jerseyNumber: null, email: null,
            }, event.currentTarget)}>
            Añadir jugador
          </button>
        )}
      </div>
      <div role="status" className="workspace-status">{notice}</div>
      {!roster && <p role="status" className="workspace-message">Cargando plantilla…</p>}
      {roster?.status === 'not-found' && (
        <section className="workspace-message">
          <h2>Plantilla no disponible</h2>
          <p>Vuelve a Equipos para abrir una plantilla a la que tengas acceso.</p>
        </section>
      )}
      {roster?.status === 'setup-required' && (
        <section className="workspace-message">
          <h2>Configuración de plantillas pendiente</h2>
          <p>La gestión de jugadores estará disponible cuando el club termine de configurarla.</p>
          <button type="button" className="secondary-button" onClick={reload}>Volver a comprobar</button>
        </section>
      )}
      {roster?.status === 'unavailable' && (
        <section className="workspace-message">
          <h2>No se ha podido cargar la plantilla</h2>
          <p role="alert">Comprueba tu conexión y vuelve a intentarlo.</p>
          <button type="button" className="secondary-button" onClick={reload}>Reintentar</button>
        </section>
      )}
      {ready && (
        <div className="workspace-content">
          {ready.role === 'director' && recipient && (
            <MedicalNoticeDialog player={recipient} teamId={teamId} gateway={gateway.medicalNotice}
              onEdit={() => { setDraft({ ...recipient, teamId }); setRecipient(null) }}
              onClose={() => setRecipient(null)}
              onSent={() => {
                setNotice('Aviso enviado a ' + recipient.email + '.')
                setRecipient(null)
                pageHeading.current?.focus()
              }} />
          )}
          {draft && (
            <PlayerEditor
              key={draft.id ?? 'new'}
              player={draft}
              manageMedical={ready.role === 'director'}
              gateway={gateway}
              onCancel={() => setDraft(null)}
              onSaved={() => finishEditing(draft.id ? 'Cambios guardados.' : 'Jugador añadido.')}
              removal={playerId ? {
                teamName: ready.team.name,
                confirm: async () => {
                  const result = await gateway.remove(teamId, playerId)
                  if (result === 'removed') {
                    finishEditing(`${draft.firstName} ${draft.lastName} ya no forma parte de ${ready.team.name}.`)
                  }
                  return result
                },
              } : undefined}
            />
          )}
          {ready.players.length === 0 ? (
            <section className="workspace-message">
              <h2>Aún no hay jugadores</h2>
              <p>Pulsa Añadir jugador para registrar al primero.</p>
            </section>
          ) : (
            <ul className="workspace-list" role="list" aria-label="Jugadores">
              {ready.players.map((player) => {
                const fullName = `${player.firstName} ${player.lastName}`
                return (
                  <li className="workspace-row" key={player.id}>
                    <div className="workspace-row-detail">
                      <h2>{fullName}</h2>
                      {player.jerseyNumber !== null && <p>Dorsal {player.jerseyNumber}</p>}
                      {player.email && <p>{player.email}</p>}
                      {ready.role === 'director' && (
                        <p>Reconocimiento médico · {player.medicalExpiresOn
                          ? <time dateTime={player.medicalExpiresOn}>{player.medicalExpiresOn.split('-').reverse().join('/')}</time>
                          : 'Sin fecha'}</p>
                      )}
                      {ready.role === 'director' && (
                        <button className="notice-trigger" type="button" hidden={Boolean(draft)} aria-label={'Enviar aviso de reconocimiento a ' + fullName}
                          onClick={(event) => {
                            editorTrigger.current = event.currentTarget
                            setNotice('')
                            setRecipient(player)
                          }}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                            <rect x="2" y="5" width="20" height="14" rx="2" /><path d="m3 6 9 7 9-7" />
                          </svg>
                          Enviar aviso de reconocimiento
                        </button>
                      )}
                    </div>
                    <div className="workspace-row-actions">
                      {!draft && <a className="secondary-button" href={playerHistoryHref(teamId, player.id)}
                        aria-label={`Historial de ${fullName}`}>Historial</a>}
                      <button type="button" className="secondary-button" aria-label={`Editar ${fullName}`}
                        disabled={Boolean(draft)}
                        onClick={(event) => openEditor({ ...player, teamId }, event.currentTarget)}>
                        Editar
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </Workspace>
  )
}
