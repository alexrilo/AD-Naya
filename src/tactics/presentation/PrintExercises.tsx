import { useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import type { RosterPlayer, TacticalBoard } from '../../shared/application/tacticalBoard'
import { detailKeys, detailLabels } from './boardLabels'
import { TacticalPitch } from './TacticalPitch'
import './tactics.css'

type PrintableExercise = { name: string; description: string; board: TacticalBoard }

function Diagram({ board, roster }: { board: TacticalBoard; roster: Map<string, RosterPlayer> }) {
  const pitch = useRef<HTMLDivElement>(null)
  if (!board.players.length && !board.equipment?.length && !board.arrows.length) return null
  return (
    <figure>
      <TacticalPitch board={board} playersById={roster} tool="move" busy start={null}
        pitchRef={pitch} selectedId="" onSelect={() => {}} onMove={() => {}}
        onArrowPoint={() => {}} onCancelArrow={() => {}} />
      <figcaption>{board.players.map((marker) => {
        const player = roster.get(marker.playerId)
        if (!player) return null
        const number = marker.number?.trim() || player.jerseyNumber
        return (number ? number + ' · ' : '') + player.name + (marker.label ? ' (' + marker.label + ')' : '')
      }).filter(Boolean).join('   /   ')}</figcaption>
    </figure>
  )
}

export function PrintExercises({ team, date, players, exercises }: {
  team: string
  date?: string
  players: RosterPlayer[]
  exercises: PrintableExercise[]
}) {
  const [printing, setPrinting] = useState(false)
  function print() {
    flushSync(() => setPrinting(true))
    try {
      window.print()
    } finally {
      setPrinting(false)
    }
  }

  return <>
    <button className="secondary-button" type="button" onClick={print}
      aria-label={date ? 'Imprimir sesión / PDF del ' + date : 'Imprimir ejercicio / PDF'}>
      Imprimir <span className="print-scope">{date ? 'sesión' : 'ejercicio'}</span> / PDF
    </button>
    {printing && createPortal(<div className="training-print">
      {exercises.map(({ name, description, board }, index) =>
        <article key={index}>
          <header>AD Naya · {team}{date && ' · ' + date} <strong>{index + 1} / {exercises.length}</strong></header>
          <h2>{name}</h2>
          {description && <p>{description}</p>}
          <Diagram board={board} roster={new Map(players.map((entry) => [entry.id, entry]))} />
          <dl>{detailKeys.map((key) => board.details?.[key]?.trim() &&
            <div key={key}><dt>{detailLabels[key]}</dt><dd>{board.details[key]}</dd></div>)}</dl>
        </article>)}
    </div>, document.body)}
  </>
}
