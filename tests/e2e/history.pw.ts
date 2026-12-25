import { expect, test } from '@playwright/test'
import { cadete, createClubFixture, director, infantil, queryAs } from '../database/clubFixture'
import { capture, signIn } from './browserFlow'
import { coachEmail, connectSupabaseFixture, directorEmail } from './supabaseFixture'

test('player history totals saved statistics and follows team permissions', async ({ browser, page }) => {
  const database = await createClubFixture()
  const directorContext = await browser.newContext()
  try {
    const [alex, hugo, julia] = await queryAs<{ id: string }>(database, director, `
      insert into public.players (team_id, first_name, last_name, jersey_number)
      values ($1, 'Alex', 'Martín', '8'), ($1, 'Hugo', 'Ruiz', '10'), ($2, 'Julia', 'Sánchez', '4') returning id
    `, [cadete, infantil])
    const matchStats = { player_id: alex.id, minutes: 70, goals: 2, yellow_cards: 1, red_cards: 0, rating: 8, note: 'Buen desmarque al espacio.' }
    const saveMatch = 'select public.save_team_match($1, $2, 0, $3, $4, $5, $6, $7)'
    await queryAs(database, director, saveMatch, [
      cadete, '41100000-0000-4000-8000-000000000001', 7, 'CD Alameda', 2, 1, JSON.stringify([matchStats]),
    ])
    await queryAs(database, director, saveMatch, [
      cadete, '41100000-0000-4000-8000-000000000002', 8, 'CD Robles', 0, 0, JSON.stringify([
        { ...matchStats, minutes: 0, goals: 0, yellow_cards: 0, red_cards: 1, rating: null, note: 'Tarjeta desde el banquillo.' },
      ]),
    ])
    for (const [date, status, rating, note] of [
      ['2026-12-10', 'present', 9, 'Buen control orientado.'],
      ['2026-12-11', 'absent', null, 'Avisó antes de la sesión.'],
      ['2026-12-12', 'pending', null, 'Pendiente de confirmar.'],
    ] as const) {
      const [{ id: plan }] = await queryAs<{ id: string }>(database, director,
        "select public.save_training_plan($1, null, null, $2, '[]') as id", [cadete, date])
      await queryAs(database, director, 'select public.save_training_attendance($1, $2, 0, $3)', [
        cadete, plan, JSON.stringify([{ player_id: alex.id, status, rating, note }]),
      ])
    }

    await connectSupabaseFixture(page.context(), database)
    await page.goto('/')
    await signIn(page, coachEmail)
    await page.getByRole('link', { name: 'Plantilla de Cadete A' }).click()
    await page.getByRole('link', { name: 'Historial de Alex Martín' }).click()
    await expect(page.getByRole('heading', { name: 'Historial de Alex Martín' })).toBeVisible()
    await expect(page.getByText('Cadete A · Dorsal 8')).toBeVisible()
    const totals = page.getByRole('region', { name: 'Totales de partidos' })
    await expect(totals.locator('dd')).toHaveText(['1', '70', '2', '1', '1', '8/10'])
    const matches = page.getByRole('region', { name: 'Partidos', exact: true })
    await expect(matches.getByRole('heading', { level: 3 })).toHaveText(['CD Robles', 'CD Alameda'])
    await expect(matches.getByText('Tarjeta desde el banquillo.')).toBeVisible()
    await expect(matches.getByText('Buen desmarque al espacio.')).toBeVisible()
    await expect(matches.getByText(/70 min.*Nota 8\/10/)).toBeVisible()
    const trainings = page.getByRole('region', { name: 'Entrenamientos' })
    await expect(trainings.getByText('Valoración media · 9/10')).toBeVisible()
    await expect(trainings.getByText('1 presencia · 1 ausencia · 1 pendiente')).toBeVisible()
    await expect(trainings.getByText('Presente · Nota 9/10')).toBeVisible()
    await expect(trainings.getByText('Ausente · Sin nota')).toBeVisible()
    await expect(trainings.getByText('Pendiente de confirmar.')).toBeVisible()
    await expect(trainings.getByText('Buen control orientado.')).toBeVisible()
    await capture(page, '18-historial-jugador', true)
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await capture(page, '19-historial-movil', true)

    await trainings.getByRole('link', { name: 'Abrir asistencia del 10 de diciembre de 2026' }).click()
    await expect(page.getByRole('heading', { name: 'Asistencia al entrenamiento' })).toBeVisible()
    await page.goto(`/#/equipos/${cadete}/plantilla/${hugo.id}/historial`)
    await expect(page.getByText('Aún no hay estadísticas de partidos para este jugador.')).toBeVisible()
    await expect(page.getByText('Aún no hay registros de asistencia para este jugador.')).toBeVisible()
    await expect(totals.getByText('Sin notas', { exact: true })).toBeVisible()
    await expect(trainings.getByText('Valoración media · Sin notas')).toBeVisible()
    const foreign = `/#/equipos/${infantil}/plantilla/${julia.id}/historial`
    await page.goto(foreign)
    await expect(page.getByText('Historial no disponible para este jugador.')).toBeVisible()
    await expect(page.getByText('Julia Sánchez')).toHaveCount(0)
    await page.goto(`/#/equipos/${cadete}/plantilla/${julia.id}/historial`)
    await expect(page.getByText('Historial no disponible para este jugador.')).toBeVisible()

    await connectSupabaseFixture(directorContext, database)
    const directorPage = await directorContext.newPage()
    await directorPage.goto(foreign)
    await signIn(directorPage, directorEmail)
    await expect(directorPage.getByRole('heading', { name: 'Historial de Julia Sánchez' })).toBeVisible()
  } finally {
    await directorContext.close()
    await page.close()
    await database.close()
  }
})
