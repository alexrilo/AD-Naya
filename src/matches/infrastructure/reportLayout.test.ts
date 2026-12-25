import { expect, it } from 'vitest'
import { mergeReportPages } from '../application/mergeReportPages'
import { extractReportPage, readMinute } from './reportLayout'
import type { ReportWord } from './reportLayout'

it('retries a minute with a damaged digit rather than taking only its first digit', () => {
  expect(readMinute('7?')).toBeNull()
  expect(readMinute("72'")).toBe(72)
  expect(readMinute("(90+2')")).toBe(90)
})

it('reads the score above RESULTADO without taking the time or season as goals', () => {
  const image = { width: 1000, height: 280, data: new Uint8ClampedArray(1000 * 280 * 4).fill(255) }
  const w = (text: string, x: number, y: number) => ({ text, x, y, confidence: 96 })
  const words = [w('2026-2027', 460, 92), w('JORNADA', 515, 110), w('12', 572, 110),
    w('11:00', 515, 140), w('8-3', 500, 198), w('RESULTADO', 500, 215), w('CD', 650, 204), w('ALAMEDA', 705, 204)]
  expect(extractReportPage(image, words, 'left').details).toEqual({ round: 12, opponent: 'CD ALAMEDA',
    score: { teamGoals: 8, opponentGoals: 3, source: 'result' } })
  const split = [...words.filter(w => w.text !== '8-3'), w('8', 490, 198), w('-', 500, 198), w('3', 510, 198)]
  expect(extractReportPage(image, split, 'right').details.score).toEqual({ teamGoals: 3, opponentGoals: 8, source: 'result' })
})

it('keeps JPEG rows with interrupted separators, ball icons and cards in their own column', () => {
  const width = 700
  const height = 280
  const data = new Uint8ClampedArray(width * height * 4).fill(255)
  for (const y of [42, 97, 152, 207, 262]) {
    for (let x = 25; x < 675; x++) {
      if (x % 90 !== 0) data.set([215, 216, 223], (y * width + x) * 4)
    }
  }
  for (const cx of [87, 136, 185, 580]) {
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
      const r = Math.hypot(x, y)
      if (r <= 6 && (r >= 4.5 || r < 2)) data.set([40, 40, 40], ((135 + y) * width + cx + x) * 4)
    }
  }
  for (let y = 130; y < 141; y++) for (let x = 230; x < 239; x++) {
    data.set([255, 158, 0], (y * width + x) * 4)
    data.set([255, 158, 0], (y * width + x + 45) * 4)
    data.set([202, 20, 35], ((y + 55) * width + x) * 4)
  }
  const words = [
    ['TITULARES', 64, 15], ['JUGADORES', 352, 70], ['LOPEZ,', 110, 112], ['ANA', 150, 112],
    ['(23)', 110, 135], ['(45)', 159, 135], ['(52)', 205, 135], ['PEREZ,', 520, 112], ['MAR', 556, 112],
    ['(65)', 602, 135], ['GARCIA,', 110, 167], ['LUZ', 156, 167], ['(81)', 255, 190],
  ].map(([text, x, y]) => ({ text, x, y, confidence: 96 })) as ReportWord[]
  const page = extractReportPage({ width, height, data }, words, 'left')
  expect(page.players).toHaveLength(2)
  expect(page.players[0]).toMatchObject({ name: 'LOPEZ, ANA', goals: 3, yellowCards: 2 })
  expect(page.players[1]).toMatchObject({ redCards: 1, dismissal: 81 })
  const right = extractReportPage({ width, height, data }, words, 'right')
  expect(right.players).toHaveLength(1)
  expect(right.players[0]).toMatchObject({ name: 'PEREZ, MAR', goals: 1 })
})

it.each([[0, 0], [4, 2], [9, 7]])('reads %i substitutes and %i changes independently across repeated pages', (bench, used) => {
  const width = 400
  const height = 480
  const data = new Uint8ClampedArray(width * height * 4).fill(255)
  for (let y = 20; y < height; y += 36) {
    for (let x = 20; x < 380; x++) data.set([215, 215, 215], (y * width + x) * 4)
  }
  const word = (text: string, x: number, y: number) => ({ text, x, y, confidence: 95 })
  const surnames = ['SOTO', 'RUIZ', 'PEREZ', 'DIAZ', 'RIVAS', 'LUNA', 'CASTRO', 'SANTOS', 'GARCIA', 'CANO', 'SERRA']
  const lineup = (name: string, count: number) => surnames.slice(0, count)
    .map((surname, i) => word(surname + ', ' + name, 95, 30 + 36 * i))
  const image = { data, width, height }
  const starters = extractReportPage(image, lineup('ANA', 11), 'left', { section: 'starter' })
  const subs = extractReportPage(image, lineup('MAR', bench), 'left', { section: 'substitute' })
  const changes = extractReportPage(image, [
    word('SUSTITUCIONES', 56, 6), ...lineup('MAR', used),
    ...lineup('ANA', used).map(w => ({ ...w, y: w.y + 16 })),
    ...Array.from({ length: used }, (_, i) => word("70'", 186, 38 + 36 * i)),
  ], 'left')
  const report = mergeReportPages([starters, subs, changes, subs, changes])
  expect(report.players.filter(p => p.lineup === 'substitute')).toHaveLength(bench)
  expect(report.changes.map(c => c.minute)).toEqual(Array(used).fill(70))
})

it('keeps the team columns separate when reading cards and goals', () => {
  const width = 640
  const height = 300
  const data = new Uint8ClampedArray(width * height * 4).fill(255)
  function fill(left: number, top: number, right: number, bottom: number, color: [number, number, number]) {
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) data.set(color, (y * width + x) * 4)
    }
  }
  for (const y of [65, 98, 132, 166, 200]) fill(40, y, 440, y + 1, [215, 215, 215])
  fill(87, 118, 93, 126, [255, 157, 2])
  fill(394, 118, 400, 126, [218, 31, 32])
  const word = (text: string, x: number, y: number): ReportWord => ({ text, x, y, confidence: 95 })
  const words = [
    word('Jornada:', 65, 20), word('7', 102, 20),
    word('AD', 83, 52), word('NAYA', 105, 52),
    word('CD', 345, 52), word('ALAMEDA', 379, 52), word('B', 412, 52),
    word('TITULARES', 68, 35), word('MARTIN', 110, 108), word('ALEX', 140, 108),
    word('RUIZ', 360, 108), word('JULIA', 401, 108), word('41', 412, 122),
    word('1-0', 493, 125), word('MARTIN', 550, 125), word('ALEX', 584, 125), word('ÁRBITROS', 498, 175),
  ]
  const left = mergeReportPages([extractReportPage({ width, height, data }, words, 'left')])
  const right = mergeReportPages([extractReportPage({ width, height, data }, words, 'right')])
  expect(left.players).toEqual([
    { name: 'MARTIN ALEX', lineup: 'starter', goals: 1, yellowCards: 1 },
  ])
  expect(right.players).toEqual([
    { name: 'RUIZ JULIA', lineup: 'starter', redCards: 1, dismissal: 41 },
  ])
  expect(left.details).toEqual({ round: 7, opponent: 'CD ALAMEDA B',
    score: { teamGoals: 1, opponentGoals: 0, source: 'goals' } })
  expect(right.details).toEqual({ round: 7, opponent: 'AD NAYA',
    score: { teamGoals: 0, opponentGoals: 1, source: 'goals' } })
})

it('reads a continuation without a repeated lineup heading and a separate goals capture', () => {
  const width = 400
  const height = 145
  const data = new Uint8ClampedArray(width * height * 4).fill(255)
  for (const y of [20, 54, 88, 122]) {
    for (let x = 20; x < 385; x++) data.set([215, 215, 215], (y * width + x) * 4)
  }
  const word = (text: string, x: number, y: number): ReportWord => ({ text, x, y, confidence: 95 })
  const lineup = extractReportPage({ data, width, height }, [word('GARCÍA', 80, 31), word('HUGO', 112, 31)],
    'left', { section: 'substitute' })
  const goals = extractReportPage({ width, height, data: new Uint8ClampedArray(data.length).fill(255) }, [
    word('GOLES', 44, 18), word('1-0', 65, 55), word('GARCÍA', 155, 55), word('HUGO', 189, 55),
  ], 'left')
  expect(mergeReportPages([lineup, goals]).players).toEqual([{ name: 'GARCÍA HUGO',
    lineup: 'substitute', dismissal: undefined, goals: 1 }])
})

it('reads a labelled 0–0 from a header without lineup rows and ignores unrelated numbers', () => {
  const word = (text: string, x: number, y: number): ReportWord => ({ text, x, y, confidence: 95 })
  const image = { width: 640, height: 100, data: new Uint8ClampedArray(640 * 100 * 4).fill(255) }
  const words = [word('2026', 85, 15), word('18:30', 240, 15),
    word('Resultado', 50, 45), word('0', 112, 45), word('–', 123, 45), word('0', 136, 45)]
  expect(extractReportPage(image, words, 'left').details).toEqual({
    score: { teamGoals: 0, opponentGoals: 0, source: 'result' },
  })
  expect(extractReportPage(image, words.slice(0, 2), 'left').details).toEqual({})
})
