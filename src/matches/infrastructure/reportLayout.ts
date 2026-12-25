import { normalizeReportName } from '../application/matchReport'
import type { ReportChange, ReportMatchDetails, ReportPlayer, ReportScore, ReportSide } from '../application/matchReport'
import type { ReportGoal, ReportPage, ReportSection } from '../application/mergeReportPages'

export type ReportWord = { text: string; x: number; y: number; confidence: number }
export type ReportBox = { left: number; right: number; top: number; bottom: number }
type Box = ReportBox
type Pixels = Pick<ImageData, 'data' | 'width' | 'height'>
type PageReport = ReportPage & {
  details: ReportMatchDetails
  sections: ReportSection[]
  continuesGoals: boolean
  missingMinutes: { box: Box; change: ReportChange }[]
}

function frameOf(image: Pixels) {
  const candidates = new Map<string, { left: number; right: number; ys: number[] }>()
  for (let y = 0; y < image.height; y++) {
    let start = -1
    let end = -1
    for (let x = 0; x <= image.width; x++) {
      const i = (y * image.width + x) * 4
      const [r, g, b] = [image.data[i], image.data[i + 1], image.data[i + 2]]
      // JPEG chroma noise and small gaps should not split a horizontal divider.
      if (x < image.width && r >= 150 && r <= 246 && Math.abs(r - g) <= 16 && Math.abs(r - b) <= 16) {
        if (start < 0) start = x
        end = x + 1
        continue
      }
      if (start < 0 || (x < image.width && x - end < 3)) continue
      if (end - start > image.width * 0.38) {
        const key = `${Math.round(start / 4)}:${Math.round(end / 4)}`
        const run = candidates.get(key)
        if (run) run.ys.push(y)
        else candidates.set(key, { left: start, right: end, ys: [y] })
      }
      start = -1
    }
  }
  const frame = [...candidates.values()].sort((a, b) => b.ys.length - a.ys.length)[0]
  if (!frame || frame.ys.length < 3) return undefined
  const width = frame.right - frame.left
  const dividers = [...candidates.values()].filter((run) => Math.abs(run.left - frame.left) <= 3
    && run.right - run.left >= width * 0.8 && run.right <= frame.right + 4)
    .flatMap((run) => run.ys).sort((a, b) => a - b)
  const lines = dividers.filter((y, index, list) => index === 0 || y - list[index - 1] > 2)
  return { ...frame, lines }
}

function wordsIn(words: ReportWord[], { left, right, top, bottom }: Box) {
  return words.filter(({ x, y }) => x >= left && x < right && y >= top && y < bottom)
}

function joinedName(words: ReportWord[]) {
  return words.filter(({ text }) => /\p{L}{2}/u.test(text))
    .sort((a, b) => Math.abs(a.y - b.y) > 5 ? a.y - b.y : a.x - b.x)
    .map(({ text }) => text).join(' ').trim()
}

function scoreForSide(leftGoals: number, rightGoals: number, side: ReportSide, source: ReportScore['source']): ReportScore {
  return side === 'left' ? { teamGoals: leftGoals, opponentGoals: rightGoals, source }
    : { teamGoals: rightGoals, opponentGoals: leftGoals, source }
}

function extractHeader(words: ReportWord[], width: number, side: ReportSide): ReportMatchDetails {
  const details: ReportMatchDetails = {}
  const readable = words.filter(({ confidence }) => confidence >= 60)
  for (const word of readable) {
    if (!/^(?:Jornada|Resultado|Marcador)\b/i.test(word.text)) continue
    const following = readable.filter(({ x, y }) => x > word.x && x <= word.x + width * 0.26
      && Math.abs(y - word.y) <= Math.max(3, width * 0.008))
      .sort((a, b) => a.x - b.x).slice(0, 4)
    const label = [word, ...following].map(({ text }) => text).join(' ')
    const round = /^Jornada\s*[:n.º°]*\s*(\d{1,3})(?!\d)/i.exec(label)
    if (round && Number(round[1]) > 0) details.round = Number(round[1])
    const score = /^(?:Resultado|Marcador)(?:\s+final)?\s*:?\s*(\d{1,3})\s*[-–—:]\s*(\d{1,3})(?!\d)/i.exec(label)
    if (score) details.score = scoreForSide(Number(score[1]), Number(score[2]), side, 'result')
    if (!score && /^(?:Resultado|Marcador)$/i.test(word.text)) {
      const above = readable.filter(({ x, y }) => Math.abs(x - word.x) < width * 0.05
        && y < word.y && word.y - y < width * 0.035).sort((a, b) => a.x - b.x)
      const centered = /^(\d{1,2})[-–—](\d{1,2})$/.exec(above.map(w => w.text).join(''))
      if (!centered) continue
      details.score = scoreForSide(Number(centered[1]), Number(centered[2]), side, 'result')
      const name = readable.filter(({ x, y, text }) => (side === 'left' ? x - word.x : word.x - x) > width * 0.11
        && Math.abs(y - above[0].y) <= width * 0.014 && /[\p{L}\d]/u.test(text))
        .sort((a, b) => a.x - b.x).map(w => w.text).join(' ')
      if (/\p{L}{3}/u.test(name) && name.length <= 120) details.opponent = name
    }
  }
  return details
}

export function readMinute(text: string) {
  if (text.includes('?')) return null
  const value = /^\D*(\d{1,3})(?:\s*\+\s*\d{1,2})?\D*$/.exec(text)
  const minute = value ? Number(value[1]) : NaN
  return minute > 0 && minute <= 180 ? minute : null
}

function findCards(image: Pixels, box: Box, width: number, events: ReportWord[]) {
  // A second booking is printed beside the first one on the same line.
  const cards: Pick<ReportPlayer, 'yellowCards' | 'redCards' | 'dismissal'> = {}
  let color: 'yellow' | 'red' | undefined
  let start = 0
  let pixels = 0
  for (let x = Math.ceil(box.left); x <= Math.ceil(box.right); x++) {
    let yellow = 0
    let red = 0
    for (let y = Math.ceil(box.top); y < box.bottom && x < box.right; y++) {
      const index = (y * image.width + x) * 4
      const [r, g, b] = [image.data[index], image.data[index + 1], image.data[index + 2]]
      if (r >= 175 && r - g >= 30 && g - b >= 65 && g >= 90) yellow++
      if (r >= 150 && r - g >= 75 && r - b >= 75 && g < 95) red++
    }
    const minHeight = Math.max(3, width * 0.008)
    const next = yellow >= minHeight ? 'yellow' : red >= minHeight ? 'red' : undefined
    if (next !== color) {
      if (color && x - start >= Math.max(3, width * 0.007) && pixels >= width * width * 0.00009) {
        if (color === 'yellow') cards.yellowCards = Math.min(2, (cards.yellowCards ?? 0) + 1)
        else {
          cards.redCards = 1
          const minute = events.filter(w => w.x >= x && w.x - x < width * 0.05)
            .sort((a, b) => a.x - b.x).map(w => readMinute(w.text)).find(m => m !== null)
          if (minute) cards.dismissal = minute
        }
      }
      color = next
      start = x
      pixels = 0
    }
    pixels += yellow + red
  }
  return cards
}

// Tesseract often calls the ball an O or an E. Measure the isolated, round
// black glyph just before the minute instead of interpreting those letters.
function countBalls(image: Pixels, box: Box, width: number, events: ReportWord[]) {
  const size = width * 0.0185
  const minutes = events.filter(w => readMinute(w.text) !== null)
  let count = 0
  let lastInk = -Infinity
  let start = 0
  let gap = 0
  let top = Infinity
  let bottom = 0
  let area = 0
  for (let x = Math.ceil(box.left); x <= Math.ceil(box.right); x++) {
    let ink = 0
    for (let y = Math.ceil(box.top); y < box.bottom && x < box.right; y++) {
      const i = (y * image.width + x) * 4
      if (image.data[i] < 190 && image.data[i + 1] < 190 && image.data[i + 2] < 190) {
        ink++
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
    }
    if (ink) {
      if (!area) {
        gap = x - lastInk - 1
        start = x
      }
      area += ink
      lastInk = x
    } else if (area) {
      const w = x - start
      const h = bottom - top + 1
      const density = area / (w * h)
      const center = (start + x) / 2
      if (gap > size * 0.28 && w >= size * 0.72 && w <= size * 1.28 && Math.abs(h - w) <= size * 0.25
        && density > 0.23 && density < 0.78 && minutes.some(m => m.x - center > size * 0.95
          && m.x - center < size * 2.85 && Math.abs(m.y - (top + bottom) / 2) < size * 0.65)) count++
      top = Infinity
      bottom = 0
      area = 0
    }
  }
  return count
}

function extractGoals(words: ReportWord[], image: Pixels, side: ReportSide,
  frame: ReturnType<typeof frameOf>, continuation: boolean) {
  const width = frame ? frame.right - frame.left : image.width
  const sidebar = frame ? words.filter(({ x }) => x > frame.right + width * 0.02) : words
  const isHeading = (word: ReportWord) => normalizeReportName(word.text) === 'GOLES'
  const goalWords = !sidebar.some(isHeading) && words.some(isHeading) ? words : sidebar
  const heading = goalWords.find(isHeading)?.y
  const end = goalWords.filter(({ text, y }) => y > (heading ?? 0)
    && ['ARBITROS', 'TERRENO'].includes(normalizeReportName(text)))
    .sort((a, b) => a.y - b.y)[0]?.y
  const continuesGoals = (heading !== undefined || continuation) && end === undefined
  if (heading === undefined && end === undefined && !continuation) return { goals: [], continuesGoals }
  const rows = goalWords.filter(({ y }) => y > (heading ?? 0) && y < (end ?? image.height))
  const scores = rows.filter(({ text, confidence }) => confidence >= 60 && /^\d{1,2}[-–:]\d{1,2}$/.test(text))
    .sort((a, b) => a.y - b.y)
  const goals: ReportGoal[] = []
  for (const [index, word] of scores.entries()) {
    if (Math.abs(word.x - scores[0].x) >= width * 0.035) continue
    const [left, right] = word.text.split(/[-–:]/).map(Number)
    const next = scores[index + 1]
    const name = joinedName(rows.filter(({ x, y }) => x > word.x + width * 0.09
      && y >= word.y - width * 0.026 && y < (next ? next.y - width * 0.026 : word.y + width * 0.033)))
    goals.push({ name, teamGoals: side === 'left' ? left : right, opponentGoals: side === 'left' ? right : left })
  }
  return { goals, continuesGoals }
}

export function extractReportPage(
  image: Pixels, words: ReportWord[], side: ReportSide,
  continuation: { section?: ReportSection; goals?: boolean } = {},
): PageReport {
  const players: ReportPlayer[] = []
  const changes: ReportChange[] = []
  const frame = frameOf(image)
  const missingMinutes: PageReport['missingMinutes'] = []
  const details = extractHeader(words, image.width, side)
  const goalSection = extractGoals(words, image, side, frame, Boolean(continuation.goals && !details.score))
  const empty = { players, changes, missingMinutes, details, sections: [], ...goalSection }
  if (!frame) return empty
  const width = frame.right - frame.left
  const x = (fraction: number) => frame.left + width * fraction
  const headings = words.filter(({ x: wordX }) => wordX >= x(-0.02) && wordX <= x(0.25))
  const heading = (name: string) => headings.find((word) => normalizeReportName(word.text) === name)?.y
  const starters = heading('TITULARES')
  const substitutes = heading('SUPLENTES')
  const sections: { section: ReportSection; y: number | undefined }[] = [
    { section: 'starter', y: starters }, { section: 'substitute', y: substitutes },
    { section: 'substitutions', y: heading('SUSTITUCIONES') }, { section: 'technical', y: heading('CUERPO') },
  ]
  const ordered = sections.filter((heading): heading is { section: ReportSection; y: number } => heading.y !== undefined)
    .sort((a, b) => a.y - b.y)
  const left = side === 'left'
  for (const section of [starters, substitutes]) {
    if (section === undefined) continue
    const top = section + width * 0.025
    const bottom = frame.lines.find((y) => y > top + width * 0.025)
    if (bottom === undefined || bottom - top > width * 0.24) continue
    const name = wordsIn(words, { left: x(left ? 0.52 : 0.075), right: x(left ? 0.945 : 0.49), top, bottom })
      .filter(({ text, confidence }) => confidence >= 45 && /[\p{L}\d]/u.test(text))
      .sort((a, b) => a.x - b.x).map(({ text }) => text).join(' ')
    if (/\p{L}{3}/u.test(name) && name.length <= 120) {
      details.opponent = name
      break
    }
  }

  for (let index = 1; index < frame.lines.length; index++) {
    const top = frame.lines[index - 1]
    const bottom = frame.lines[index]
    if ((bottom - top) / width < 0.045 || (bottom - top) / width > 0.15) continue
    if (ordered.some(({ y }) => y >= top && y < bottom)) continue
    if (words.some(word => word.y >= top && word.y < bottom && Math.abs(word.x - x(0.5)) < width * 0.08
      && normalizeReportName(word.text) === 'JUGADORES')) continue
    const section = ordered.findLast(({ y }) => top >= y)?.section ?? continuation.section
    if (section === 'substitutions') {
      const box = { left: x(left ? 0.07 : 0.60), right: x(left ? 0.38 : 0.94), top, bottom }
      const middle = (top + bottom) / 2
      const incoming = joinedName(wordsIn(words, { ...box, bottom: middle }))
      const outgoing = joinedName(wordsIn(words, { ...box, top: middle }))
      const minuteBox = {
        left: x(left ? 0.433 : 0.505), right: x(left ? 0.493 : 0.571),
        top: top + (bottom - top) * 0.19, bottom: top + (bottom - top) * 0.79,
      }
      const tick = wordsIn(words, minuteBox).filter(({ confidence }) => confidence >= 55)
        .map(({ text }) => readMinute(text)).find((minute) => minute !== null) ?? null
      if (incoming || outgoing || tick !== null) {
        const change = { incoming, outgoing, minute: tick }
        changes.push(change)
        if (tick === null) missingMinutes.push({ box: minuteBox, change })
      }
      continue
    }
    if (section !== 'starter' && section !== 'substitute') continue

    const box = { left: x(left ? 0.075 : 0.50), right: x(left ? 0.49 : 0.94), top, bottom }
    const middle = top + (bottom - top) * 0.55
    const name = joinedName(wordsIn(words, { ...box, bottom: middle }))
    if (normalizeReportName(name).length < 8) continue
    const eventBox = { ...box, top: middle }
    const events = wordsIn(words, eventBox)
    const goals = countBalls(image, eventBox, width, events)
    const cards = findCards(image, eventBox, width, events)
    players.push({ name, lineup: section, ...cards, goals: goals || undefined })
  }

  return { ...empty, sections: ordered.map(({ section }) => section) }
}
