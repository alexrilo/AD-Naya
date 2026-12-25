import type { MarkerColor, RosterPlayer, TacticalBoard } from '../../shared/application/tacticalBoard'
import { assignMarker, removeMarker, styleMarker } from '../application/editBoard'
import { colors, equipmentLabels } from './boardLabels'

export function MarkerSettings({ board, id, player, available, onChange, onSelect, disabled }: {
  board: TacticalBoard
  id: string
  player?: RosterPlayer
  available: RosterPlayer[]
  onChange: (board: TacticalBoard, group?: string) => void
  onSelect: (id: string) => void
  disabled: boolean
}) {
  const item = board.equipment?.find((entry) => entry.id === id)
  const marker = item ?? board.players.find((entry) => entry.playerId === id)
  if (!marker) return null
  const token = !item || item.kind === 'token'
  const title = item ? equipmentLabels[item.kind] : player?.name
  const edit = (changes: Parameters<typeof styleMarker>[2], group?: string) =>
    onChange(styleMarker(board, id, changes), group && id + group)

  return (
    <fieldset className="marker-settings" disabled={disabled}>
      <legend>{title}</legend>
      <div className="marker-fields">
        {token && available.length > 0 && <label className="form-field">
          {item ? 'Vincular con la plantilla' : 'Cambiar jugador'}
          <select value="" onChange={(event) => {
            const next = event.target.value
            if (!next) return
            onChange(assignMarker(board, id, next))
            onSelect(next)
          }}>
            <option value="">Elige un jugador</option>
            {available.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </label>}
        {token && <label className="form-field marker-number">Dorsal
          <input value={marker.number ?? ''} maxLength={3} placeholder={player?.jerseyNumber ?? '—'}
            onChange={(event) => edit({ number: event.target.value }, 'number')} />
        </label>}
        <label className="form-field">{item?.kind === 'text' ? 'Texto del campo' : 'Etiqueta'}
          <input value={marker.label ?? ''} maxLength={32} placeholder={player?.name ?? title}
            onChange={(event) => edit({ label: event.target.value }, 'label')} />
        </label>
        {item?.kind === 'zone' && (['width', 'height'] as const).map((dimension) =>
          <label key={dimension}>{dimension === 'width' ? 'Ancho' : 'Alto'} · {item[dimension]} %
            <input type="range" min="10" max="90" step="2" value={item[dimension]}
              onChange={(event) => edit({ [dimension]: Number(event.target.value) }, dimension)} />
          </label>)}
        {(item?.kind === 'goal' || item?.kind === 'pole') &&
          <button type="button" className="secondary-button"
            onClick={() => edit({ rotation: ((item.rotation ?? 0) + 45) % 360 })}>Girar 45°</button>}
      </div>
      <div className="marker-actions">
        <div role="group" aria-label="Color de la ficha" className="marker-colors">
          {(Object.keys(colors) as MarkerColor[]).map((key) => (
            <button type="button" key={key} aria-label={colors[key]} title={colors[key]}
              data-color={key} aria-pressed={(marker.color ?? 'red') === key}
              onClick={() => edit({ color: key })} />
          ))}
        </div>
        <button type="button" className="secondary-button" onClick={() => {
          onChange(removeMarker(board, id))
          onSelect('')
        }}>{item ? 'Quitar elemento' : 'Quitar jugador'}</button>
      </div>
    </fieldset>
  )
}
