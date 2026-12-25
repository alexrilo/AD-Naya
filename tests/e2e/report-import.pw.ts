import { expect, test } from '@playwright/test'
import { cadete, createClubFixture, director, queryAs } from '../database/clubFixture'
import { capture, signIn } from './browserFlow'
import { coachEmail, connectSupabaseFixture } from './supabaseFixture'

test('a coach can review an imported acta, correct its minute and save the proposed statistics', async ({ page }) => {
  const database = await createClubFixture()
  try {
    await queryAs(database, director, `
      insert into public.players (team_id, first_name, last_name, jersey_number)
      values ($1, 'Alex', 'Martín', '8')
    `, [cadete])
    await connectSupabaseFixture(page.context(), database)
    await page.route(/\/src\/matches\/infrastructure\/readMatchReport\.ts(?:\?.*)?$/, async (route) => {
      await route.fulfill({ contentType: 'text/javascript', body: `
        export async function readMatchReport(files) {
          if (files.map(file => file.name).join('/') !== 'alineacion.png/eventos.png') throw Error('Missing capture');
          return {
            hasSubstitutions: true,
            details: { round: 7, opponent: 'CD Alameda', score: { teamGoals: 1, opponentGoals: 0, source: 'goals' } },
            players: [
              { name: 'MARTÍN RUIZ, ALEX', lineup: 'starter', yellowCards: 1 },
              { name: 'PÉREZ GARCÍA, HUGO', lineup: 'substitute', goals: 1 }
            ],
            changes: [{ incoming: 'PÉREZ GARCÍA, HUGO', outgoing: 'MARTÍN RUIZ, ALEX', minute: null }]
          };
        }` })
    })
    await page.goto('/')
    await signIn(page, coachEmail)
    await page.getByRole('link', { name: 'Partidos de Cadete A' }).click()
    await page.getByRole('button', { name: 'Nuevo partido' }).click()
    await page.getByRole('button', { name: 'Importar acta' }).click()
    await page.getByLabel('Imágenes del acta').setInputFiles({
      name: 'alineacion.png', mimeType: 'image/png', buffer: Buffer.from('alineación de prueba'),
    })
    await page.getByLabel('Imágenes del acta').setInputFiles([
      { name: 'eventos.png', mimeType: 'image/png', buffer: Buffer.from('eventos de prueba') },
      { name: 'otra.png', mimeType: 'image/png', buffer: Buffer.from('captura de sobra') },
    ])
    const files = page.getByRole('list', { name: 'Imágenes seleccionadas' })
    await expect(files.getByRole('listitem')).toHaveCount(3)
    await files.getByRole('button', { name: 'Quitar otra.png' }).click()
    await expect(files.getByRole('listitem')).toHaveCount(2)
    await files.getByRole('button', { name: 'Subir eventos.png' }).click()
    await expect(files.getByRole('listitem').first()).toContainText('eventos.png')
    await files.getByRole('button', { name: 'Bajar eventos.png' }).click()
    await expect(files.getByRole('listitem').first()).toContainText('alineacion.png')
    const side = page.getByLabel('Tu equipo juega como')
    await expect(side).toHaveValue('')
    await side.selectOption({ label: 'Visitante' })
    await expect(side).toHaveValue('right')
    await side.selectOption({ label: 'Local' })
    await expect(side).toHaveValue('left')
    await page.getByLabel('Duración del partido (minutos)').fill('90')
    await page.getByLabel('Las imágenes incluyen la alineación y todas las sustituciones').check()
    await page.getByRole('button', { name: 'Leer acta' }).click()
    await expect(page.getByText('1 titular · 1 suplente · 1 cambio')).toBeVisible()
    await expect(page.getByText('1 gol · 1 amarilla · 0 rojas')).toBeVisible()
    await expect(page.getByText('Los minutos sin un cambio verificable se pueden rellenar en la ficha.')).toBeVisible()
    await page.getByLabel('Minuto del cambio').fill('70')
    await expect(page.getByText('20 min · 1 gol')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Guardar partido' })).toBeDisabled()
    const starterRow = page.getByRole('listitem').filter({ hasText: 'MARTÍN RUIZ, ALEX' })
    const substituteRow = page.getByRole('listitem').filter({ hasText: 'PÉREZ GARCÍA, HUGO' })
    await expect(starterRow.getByText('Titular', { exact: true })).toBeVisible()
    await expect(substituteRow.getByText('Suplente', { exact: true })).toBeVisible()
    await expect(starterRow.getByLabel('Jugador de la plantilla').locator('option:checked')).toHaveText('Alex Martín · Dorsal 8')
    await expect(starterRow.getByText('Coincidencia sugerida')).toBeVisible()
    await expect(substituteRow.getByLabel('Jugador de la plantilla')).toHaveValue('')
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await substituteRow.getByRole('button', { name: 'Añadir a la plantilla' }).click()
    let playerEditor = page.getByRole('dialog', { name: 'Añadir jugador a la plantilla' })
    await expect(playerEditor.getByLabel('Nombre', { exact: true })).toHaveValue('Hugo')
    await expect(playerEditor.getByLabel('Apellidos')).toHaveValue('Pérez García')
    await page.keyboard.press('Escape')
    await expect(playerEditor).toHaveCount(0)
    await expect(substituteRow.getByRole('button', { name: 'Añadir a la plantilla' })).toBeFocused()
    await expect(substituteRow.getByText('20 min · 1 gol')).toBeVisible()
    await page.setViewportSize({ width: 1440, height: 900 })
    await substituteRow.getByRole('button', { name: 'Añadir a la plantilla' }).click()
    playerEditor = page.getByRole('dialog', { name: 'Añadir jugador a la plantilla' })
    await playerEditor.getByLabel('Dorsal (opcional)').fill('9')
    await capture(page, '27-alta-jugador-acta')
    await playerEditor.getByLabel('Dorsal (opcional)').press('Enter')
    await expect(playerEditor).toHaveCount(0)
    await expect(substituteRow.getByLabel('Jugador de la plantilla').locator('option:checked')).toHaveText('Hugo Pérez García · Dorsal 9')
    await expect(substituteRow.getByLabel('Jugador de la plantilla')).toBeFocused()
    expect(await queryAs(database, director, 'select id from public.players where team_id = $1 and first_name = $2', [cadete, 'Hugo'])).toHaveLength(1)
    expect(await queryAs(database, director, 'select id from public.team_matches where team_id = $1', [cadete])).toHaveLength(0)
    await capture(page, '26-importar-acta', true)
    await page.getByRole('button', { name: 'Aplicar a la ficha' }).click()
    await expect(page.getByLabel('Jornada')).toHaveValue('7')
    await expect(page.getByLabel('Rival', { exact: true })).toHaveValue('CD Alameda')
    await expect(page.getByLabel('Goles del equipo')).toHaveValue('1')
    await expect(page.getByLabel('Goles del rival')).toHaveValue('0')
    const starter = page.getByRole('group', { name: /Alex Martín/ })
    const substitute = page.getByRole('group', { name: /Hugo Pérez García/ })
    await expect(starter.getByLabel('Minutos')).toHaveValue('70')
    await expect(starter.getByLabel('Amarillas')).toHaveValue('1')
    await expect(substitute.getByLabel('Minutos')).toHaveValue('20')
    await expect(substitute.getByLabel('Goles')).toHaveValue('1')
    await substitute.getByLabel('Nota', { exact: true }).selectOption('8')
    await expect(page.getByRole('heading', { name: 'Nuevo partido' })).toBeVisible()
    await page.getByRole('button', { name: 'Guardar partido' }).click()
    await expect(page.getByText('Partido guardado.')).toBeVisible()
    expect(await queryAs(database, director, `
      select goals, minutes, rating from public.match_player_stats
      join public.players on public.players.id = player_id where public.players.first_name = 'Hugo'
    `)).toEqual([{ goals: 1, minutes: 20, rating: 8 }])
  } finally {
    await page.close()
    await database.close()
  }
})
