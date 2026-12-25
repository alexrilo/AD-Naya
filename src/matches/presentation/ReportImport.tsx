import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Player, RosterGateway } from '../../rosters/application/rosterGateway'
import { PlayerEditor } from '../../rosters/presentation/PlayerEditor'
import type { RosterPlayer } from '../../shared/application/tacticalBoard'
import { proposeReportStats, reportPlayerName } from '../application/matchReport'
import type { MatchReport, ReportMatchDetails, ReportSide, ReportSuggestion } from '../application/matchReport'
import { readMatchReport } from '../infrastructure/readMatchReport'
import './report-import.css'

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
const maxBytes = 12 * 1024 * 1024
const maxFiles = 12
type PlayerAssignment = { playerId: string; suggested?: boolean }

function quantity(count: number, singular: string, plural: string) {
  return count + ' ' + (count === 1 ? singular : plural)
}

function ReportTotals({ report }: { report: MatchReport }) {
  const starters = report.players.filter(player => player.lineup === 'starter').length
  const total = (key: 'goals' | 'yellowCards' | 'redCards') =>
    report.players.reduce((sum, player) => sum + (player[key] ?? 0), 0)
  const goals = total('goals')
  const score = report.details?.score
  return <>
    <dl className="report-match-details">
      <div>
        <dt>Alineación</dt>
        <dd>{quantity(starters, 'titular', 'titulares')} · {quantity(report.players.length - starters, 'suplente', 'suplentes')} · {quantity(report.changes.length, 'cambio', 'cambios')}</dd>
      </div>
      <div>
        <dt>Goles y tarjetas del equipo</dt>
        <dd>{quantity(goals, 'gol', 'goles')} · {quantity(total('yellowCards'), 'amarilla', 'amarillas')} · {quantity(total('redCards'), 'roja', 'rojas')}</dd>
      </div>
    </dl>
    {score && score.teamGoals !== goals &&
      <p className="form-error" role="alert">Los goles detectados en los jugadores no suman el marcador. Revisa los goleadores antes de guardar.</p>}
  </>
}

function describe(suggestion: ReportSuggestion) {
  const { minutes, goals, yellowCards, redCards } = suggestion.stats
  const values = []
  if (minutes !== undefined) values.push(`${minutes} min`)
  if (goals !== undefined) values.push(`${goals} ${goals === 1 ? 'gol' : 'goles'}`)
  if (yellowCards !== undefined) values.push(`${yellowCards} ${yellowCards === 1 ? 'amarilla' : 'amarillas'}`)
  if (redCards !== undefined) values.push(`${redCards} ${redCards === 1 ? 'roja' : 'rojas'}`)
  return values.join(' · ')
}

export default function ReportImport({ teamId, roster, rosterGateway, onPlayerAdded, onApply, onClose, disabled }: {
  teamId: string
  roster: RosterPlayer[]
  rosterGateway: Pick<RosterGateway, 'save'>
  onPlayerAdded: (player: Player) => void
  onApply: (rows: ReportSuggestion[], details: ReportMatchDetails) => void
  onClose: () => void
  disabled: boolean
}) {
  const [files, setFiles] = useState<File[]>([])
  const [side, setSide] = useState<ReportSide | ''>('')
  const [duration, setDuration] = useState('')
  const [complete, setComplete] = useState(false)
  const [progress, setProgress] = useState('')
  const [message, setMessage] = useState('')
  const [report, setReport] = useState<MatchReport>()
  const [reviewOpen, setReviewOpen] = useState(false)
  const [assignments, setAssignments] = useState<Record<string, PlayerAssignment>>({})
  const [playerToAdd, setPlayerToAdd] = useState<{ name: string; selectId: string }>()
  const [addedPlayer, setAddedPlayer] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const controller = useRef<AbortController>(null)
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => {
    if (playerToAdd && !dialog.current?.open) dialog.current?.showModal()
  }, [playerToAdd])

  const minutes = Number(duration)
  const proposal = report && proposeReportStats(report, roster, complete && minutes <= 180 ? minutes : null)
  const rows = proposal?.suggestions.map((item) => ({
    ...item, playerId: assignments[item.name]?.playerId ?? '', suggested: assignments[item.name]?.suggested,
  })) ?? []
  const rowsToApply = rows.filter((item) => item.playerId && describe(item))
  const selectedIds = rows.flatMap(({ playerId }) => playerId ? [playerId] : [])
  const duplicates = selectedIds.length !== new Set(selectedIds).size
  const details = report?.details
  const hasDetails = Boolean(details?.round || details?.opponent || details?.score)

  function resetResults() {
    setReport(undefined)
    setAssignments({})
    setAddedPlayer('')
    setMessage('')
  }

  function changeFiles(next: File[]) {
    setFiles(next)
    resetResults()
  }

  function addFiles(selected: File[]) {
    const next = [...files]
    for (const file of selected) {
      if (!next.some((item) => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified)) {
        next.push(file)
      }
    }
    if (next.length > maxFiles || selected.some((file) => !allowedTypes.has(file.type) || file.size > maxBytes)) {
      setMessage(`Puedes añadir hasta ${maxFiles} imágenes PNG, JPG o WebP de hasta 12 MB cada una.`)
    } else if (next.length !== files.length) {
      changeFiles(next)
    }
  }

  function moveFile(index: number, offset: number) {
    const next = [...files]
    const [file] = next.splice(index, 1)
    next.splice(index + offset, 0, file)
    changeFiles(next)
  }

  function closePlayerEditor() {
    dialog.current?.close()
    setPlayerToAdd(undefined)
  }

  async function read() {
    if (!side || !files.length || progress || disabled) return
    if (complete && (!Number.isInteger(minutes) || minutes < 1 || minutes > 180)) {
      setMessage('Indica una duración entre 1 y 180 minutos para calcular los minutos jugados.')
      return
    }
    const request = new AbortController()
    controller.current = request
    resetResults()
    setProgress('Abriendo imágenes…')
    try {
      const report = await readMatchReport(files, side, setProgress, request.signal)
      if (request.signal.aborted) return
      setAssignments(Object.fromEntries(proposeReportStats(report, roster, null).suggestions
        .map(({ name, playerId }) => [name, { playerId, suggested: Boolean(playerId) }])))
      setReport(report)
      setReviewOpen(report.changes.some((change) => change.minute === null))
      if (!report.players.length) {
        setMessage('No se ha podido leer la alineación de tu equipo. Comprueba si juega como local o visitante e incluye una imagen nítida con los jugadores.')
      }
    } catch {
      if (!request.signal.aborted) setMessage('No se ha podido leer el acta. Comprueba tu conexión y que las imágenes se puedan abrir.')
    } finally {
      if (!request.signal.aborted) setProgress('')
    }
  }

  return (
    <section className="report-import" aria-labelledby="report-import-title">
      <div className="report-heading">
        <h3 id="report-import-title">Importar acta</h3>
        <button type="button" className="secondary-button" onClick={onClose}>Cerrar importación</button>
      </div>
      <p className="match-hint">Añade en orden las capturas del mismo partido. Incluye la cabecera, las alineaciones, los goles y las sustituciones.</p>
      <fieldset className="report-options" disabled={Boolean(progress) || disabled}>
        <div className="form-field report-images">
          <label className="secondary-button report-file-picker">
            Añadir imágenes
            <input id="match-report-images" aria-label="Imágenes del acta" type="file" multiple
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => {
                addFiles(Array.from(event.currentTarget.files ?? []))
                event.currentTarget.value = ''
              }} />
          </label>
          <p className="match-hint">Hasta {maxFiles} imágenes PNG, JPG o WebP. Se leen juntas en tu navegador.</p>
          {files.length > 0 && (
            <ol className="report-files" aria-label="Imágenes seleccionadas">
              {files.map((file, index) => (
                <li key={JSON.stringify([file.name, file.size, file.lastModified])}>
                  <span>{file.name}</span>
                  <div className="report-file-actions">
                    <button className="secondary-button" type="button" disabled={index === 0}
                      aria-label={`Subir ${file.name}`} onClick={() => moveFile(index, -1)}>Subir</button>
                    <button className="secondary-button" type="button" disabled={index === files.length - 1}
                      aria-label={`Bajar ${file.name}`} onClick={() => moveFile(index, 1)}>Bajar</button>
                    <button className="secondary-button" type="button"
                      aria-label={`Quitar ${file.name}`}
                      onClick={() => changeFiles(files.filter((_, position) => position !== index))}>Quitar</button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="form-field">
          <label htmlFor="match-report-side">Tu equipo juega como</label>
          <select id="match-report-side" value={side} onChange={(event) => {
            setSide(event.target.value as ReportSide | '')
            resetResults()
          }}>
            <option value="">Elige una opción</option>
            <option value="left">Local</option>
            <option value="right">Visitante</option>
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="match-report-duration">Duración del partido (minutos)</label>
          <input id="match-report-duration" type="number" value={duration} min={1} max={180} inputMode="numeric"
            onChange={(event) => setDuration(event.target.value)} />
        </div>
        <label className="report-complete">
          <input type="checkbox" checked={complete} onChange={(event) => setComplete(event.target.checked)} />
          Las imágenes incluyen la alineación y todas las sustituciones
        </label>
      </fieldset>
      <button type="button" className="secondary-button" onClick={() => { void read() }}
        disabled={!side || !files.length || Boolean(progress) || disabled}>Leer acta</button>
      {progress && <p role="status">{progress}</p>}
      {message && <p className="form-error" role="alert">{message}</p>}
      {report && (
        <div className="report-review">
          <h4>Datos del partido</h4>
          <dl className="report-match-details">
            <div><dt>Jornada</dt><dd>{details?.round ?? 'Pendiente'}</dd></div>
            <div><dt>Rival</dt><dd>{details?.opponent ?? 'Pendiente'}</dd></div>
            <div><dt>Marcador (Naya–rival)</dt><dd>{details?.score
              ? `${details.score.teamGoals}–${details.score.opponentGoals}` : 'Pendiente'}</dd></div>
          </dl>
          {report.players.length > 0 && <ReportTotals report={report} />}
          {details?.score?.source === 'goals' && <p>Marcador calculado con los goles visibles. Confírmalo con el resultado del acta.</p>}
          <p>La importación rellena los campos vacíos de la ficha. Revisa el nombre del rival y el marcador antes de guardar.</p>
          {!details?.round && <p>Para leer la jornada, incluye la cabecera donde aparece ese dato.</p>}
        </div>
      )}
      {report && report.changes.length > 0 && (
        <details className="report-review" open={reviewOpen} onToggle={(event) => setReviewOpen(event.currentTarget.open)}>
          <summary>Revisar sustituciones</summary>
          <p>Comprueba el minuto de cada cambio con el acta.</p>
          {report.changes.map((change, index) => (
            <div className="report-row" key={index}>
              <p>{change.incoming || 'Entrada por identificar'} entra por {change.outgoing || 'Salida por identificar'}</p>
              <div className="form-field">
                <label htmlFor={`report-minute-${index}`}>Minuto del cambio</label>
                <input id={`report-minute-${index}`} type="number" inputMode="numeric" min={1} max={180}
                  value={change.minute ?? ''} disabled={disabled}
                  onChange={(event) => {
                    const minute = event.target.value === '' ? null : event.target.valueAsNumber
                    setReport((current) => current && ({ ...current, changes: current.changes.map((row, position) =>
                      position === index ? { ...row, minute } : row) }))
                  }} />
              </div>
            </div>
          ))}
        </details>
      )}
      {report && report.players.length > 0 && (
        <div className="report-review">
          <h4>Datos detectados</h4>
          {roster.length === 0
            ? <p>La plantilla está vacía. Pulsa «Añadir a la plantilla» en cada jugador que quieras vincular antes de aplicar sus estadísticas.</p>
            : <p>{selectedIds.length} de {rows.length} jugadores vinculados. Revisa las coincidencias antes de pulsar «Aplicar a la ficha».</p>}
          {!proposal?.minutesAvailable && <p>{!complete || !minutes
            ? 'Para calcular los minutos, indica la duración del partido y confirma que has incluido todas las sustituciones.'
            : 'Los minutos sin un cambio verificable se pueden rellenar en la ficha.'}</p>}
          {addedPlayer && <p role="status">{addedPlayer} se ha añadido a la plantilla y está seleccionado en el acta.</p>}
          <ul className="workspace-list" aria-label="Jugadores detectados">
            {rows.map((row, index) => (
              <li className="report-row" key={`${row.name}-${index}`}>
                <div>
                  <span className="report-lineup">{report.players[index].lineup === 'starter' ? 'Titular' : 'Suplente'}</span>
                  <strong>{row.name}</strong>
                  {describe(row) && <p>{describe(row)}</p>}
                  {row.suggested && <p className="report-suggested">Coincidencia sugerida</p>}
                </div>
                <div className="form-field">
                  <label htmlFor={`report-player-${index}`}>Jugador de la plantilla</label>
                  <select id={`report-player-${index}`} value={row.playerId} disabled={disabled}
                    onChange={(event) => {
                      const playerId = event.target.value
                      setAssignments((current) => ({ ...current, [row.name]: { playerId } }))
                    }}>
                    <option value="">No aplicar</option>
                    {roster.map((player) => <option value={player.id} key={player.id}>
                      {player.name}{player.jerseyNumber ? ` · Dorsal ${player.jerseyNumber}` : ''}
                    </option>)}
                  </select>
                  {!row.playerId && (
                    <button className="secondary-button report-add-player" type="button" disabled={disabled}
                      onClick={() => setPlayerToAdd({ name: row.name, selectId: `report-player-${index}` })}>
                      Añadir a la plantilla
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {duplicates && <p className="form-error" role="alert">Hay varias filas asignadas al mismo jugador. Elige solo una.</p>}
        </div>
      )}
      {report && (
        <button type="button" className="secondary-button report-apply"
          disabled={(!rowsToApply.length && !hasDetails) || duplicates || disabled}
          onClick={() => onApply(rowsToApply, details ?? {})}>Aplicar a la ficha</button>
      )}
      {playerToAdd && createPortal(
        <dialog ref={dialog} className="report-player-dialog" aria-labelledby="player-editor-title"
          aria-describedby="player-editor-description"
          onSubmit={(event) => event.stopPropagation()}
          onCancel={(event) => {
            event.preventDefault()
            if (!event.currentTarget.querySelector('form[aria-busy="true"]')) closePlayerEditor()
          }}>
          <PlayerEditor
            title="Añadir jugador a la plantilla"
            description={`En el acta figura «${playerToAdd.name}». Confirma su nombre y apellidos antes de darlo de alta.`}
            player={{ teamId, id: null, jerseyNumber: null, email: null, ...reportPlayerName(playerToAdd.name) }}
            gateway={rosterGateway}
            onCancel={closePlayerEditor}
            onSaved={(player) => {
              onPlayerAdded(player)
              setAssignments((current) => ({ ...current, [playerToAdd.name]: { playerId: player.id } }))
              setAddedPlayer(`${player.firstName} ${player.lastName}`)
              closePlayerEditor()
              document.getElementById(playerToAdd.selectId)?.focus()
            }} />
        </dialog>,
        document.body,
      )}
    </section>
  )
}
