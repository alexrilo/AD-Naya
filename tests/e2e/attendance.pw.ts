import { expect, test } from '@playwright/test'
import { cadete, coachA, createClubFixture, director, infantil, queryAs } from '../database/clubFixture'
import { capture, signIn } from './browserFlow'
import { coachEmail, connectSupabaseFixture } from './supabaseFixture'

test('a coach records attendance from a saved plan and recovers it after reload', async ({ page }) => {
  const database = await createClubFixture()
  try {
    await queryAs(database, director, `
      insert into public.players (team_id, first_name, last_name, jersey_number)
      values ($1, 'Dani', 'López', '5'), ($1, 'Alex', 'Martín', '8'), ($1, 'Hugo', 'Ruiz', '10')
    `, [cadete])
    const [{ id: plan }] = await queryAs<{ id: string }>(database, coachA,
      "select public.save_training_plan($1, null, null, '2026-12-10', '[]') as id", [cadete])
    const [{ id: otherPlan }] = await queryAs<{ id: string }>(database, director,
      "select public.save_training_plan($1, null, null, '2026-12-10', '[]') as id", [infantil])

    await connectSupabaseFixture(page.context(), database)
    await page.goto('/')
    await signIn(page, coachEmail)
    await page.getByRole('link', { name: 'Entrenamientos de Cadete A' }).click()
    await page.getByRole('link', { name: /asistencia del 10 de diciembre/i }).click()
    await expect(page.getByRole('heading', { name: 'Asistencia al entrenamiento' })).toBeVisible()
    const player = page.getByRole('group', { name: /Alex Martín/ })
    const absent = page.getByRole('group', { name: /Dani López/ })
    const pending = page.getByRole('group', { name: /Hugo Ruiz/ })
    await expect(player.getByLabel('Nota', { exact: true })).toBeDisabled()
    await player.getByLabel('Asistencia').selectOption('present')
    await player.getByLabel('Nota', { exact: true }).selectOption('8')
    await player.getByLabel('Observación (opcional)').fill('Buen control orientado.')
    await absent.getByLabel('Asistencia').selectOption('absent')
    await absent.getByLabel('Observación (opcional)').fill('Avisó antes de la sesión.')
    await expect(pending.getByLabel('Asistencia')).toHaveValue('pending')
    const savedResponse = page.waitForResponse((response) => response.url().endsWith('/rpc/save_training_attendance'))
    await page.getByRole('button', { name: 'Guardar asistencia' }).click()
    const response = await savedResponse
    expect(await response.json()).toBe(1)
    await expect(page.getByText('Asistencia guardada.')).toBeVisible()
    await page.reload()
    await expect(player.getByLabel('Nota', { exact: true })).toHaveValue('8')
    await expect(absent.getByLabel('Asistencia')).toHaveValue('absent')
    await expect(absent.getByLabel('Observación (opcional)')).toHaveValue('Avisó antes de la sesión.')
    await expect(pending.getByLabel('Asistencia')).toHaveValue('pending')
    await capture(page, '13-asistencia-entrenamiento', true)

    await page.setViewportSize({ width: 390, height: 844 })
    await page.evaluate(() => window.scrollTo(0, 0))
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await expect(page.getByRole('button', { name: 'Guardar asistencia' })).toBeInViewport()
    await capture(page, '14-asistencia-movil')
    await player.getByLabel('Asistencia').selectOption('absent')
    await expect(player.getByLabel('Nota', { exact: true })).toHaveValue('')
    await expect(player.getByLabel('Nota', { exact: true })).toBeDisabled()
    await page.getByRole('button', { name: 'Guardar asistencia' }).click()
    await expect(page.getByText('Asistencia guardada.')).toBeVisible()

    await queryAs(database, director, "select public.save_training_attendance($1, $2, 2, '[]')", [cadete, plan])
    await player.getByLabel('Asistencia').selectOption('present')
    await page.getByRole('button', { name: 'Guardar asistencia' }).click()
    await expect(page.getByRole('alert')).toContainText('Otra persona guardó cambios')
    await page.getByRole('button', { name: 'Cargar versión guardada' }).click()
    await expect(player.getByLabel('Asistencia')).toHaveValue('pending')

    await page.goto(`/#/equipos/${infantil}/entrenamientos/${otherPlan}/asistencia`)
    await expect(page.getByText('Asistencia no disponible para este entrenamiento.')).toBeVisible()
  } finally {
    await page.close()
    await database.close()
  }
})
