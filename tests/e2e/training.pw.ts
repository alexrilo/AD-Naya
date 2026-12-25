import { expect, test } from '@playwright/test'
import { cadete, createClubFixture, director, infantil, queryAs } from '../database/clubFixture'
import { capture, signIn } from './browserFlow'
import { coachEmail, connectSupabaseFixture, directorEmail } from './supabaseFixture'

test('a coach can recover and edit a saved plan after signing out', async ({ browser, page }) => {
  const database = await createClubFixture()
  const coachContext = await browser.newContext({ viewport: { width: 390, height: 844 } })
  try {
    await queryAs(database, director, 'select public.save_training_plan($1, null, null, $2, $3)', [
      infantil, '2026-12-11', JSON.stringify([{ name: 'Finalización', description: 'Remates a portería.' }]),
    ])
    await connectSupabaseFixture(page.context(), database)
    await page.goto('/')
    await signIn(page, directorEmail)
    const otherTeamHref = await page.getByRole('link', { name: 'Entrenamientos de Infantil C' }).getAttribute('href')
    expect(otherTeamHref).toBeTruthy()
    const otherTeamURL = new URL(otherTeamHref!, page.url()).href

    await connectSupabaseFixture(coachContext, database)
    const coach = await coachContext.newPage()
    await coach.goto(new URL('/', page.url()).href)
    await signIn(coach, coachEmail)
    await coach.getByRole('link', { name: 'Entrenamientos de Cadete A' }).click()
    await expect(coach.getByRole('link', { name: 'Entrenamientos de Infantil C' })).toHaveCount(0)
    await coach.getByRole('button', { name: 'Nuevo plan' }).click()
    await coach.getByLabel('Fecha').fill('2026-12-10')
    const addExercise = coach.getByRole('button', { name: 'Añadir ejercicio' })
    await addExercise.click()
    await coach.getByRole('button', { name: 'Quitar ejercicio 1' }).press('Enter')
    await expect(addExercise).toBeFocused()
    await addExercise.click()
    const first = coach.getByRole('group', { name: 'Ejercicio 1' })
    await expect(first.getByLabel('Nombre', { exact: true })).toBeFocused()
    await first.getByLabel('Nombre', { exact: true }).fill('Pases en triángulo')
    await first.getByLabel('Descripción (opcional)').fill('Practicar el control orientado en grupos de tres.')
    expect(await coach.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await capture(coach, '08-nuevo-plan', true)
    if (process.env.NAYA_CAPTURE_GUIDE === '1') {
      await coach.screenshot({ path: '.impeccable/review/training-mobile.png', animations: 'disabled' })
    }

    await addExercise.click()
    const second = coach.getByRole('group', { name: 'Ejercicio 2' })
    await second.getByLabel('Nombre', { exact: true }).fill('Posesión')
    await second.getByLabel('Descripción (opcional)').fill('Rondas de cuatro minutos en espacio reducido.')
    await coach.getByRole('button', { name: 'Guardar plan' }).click()
    await expect(coach.getByText('Plan guardado.')).toBeVisible()
    await expect(coach.getByRole('heading', { name: '10 de diciembre de 2026' })).toBeVisible()

    const savedURL = coach.url()
    await coach.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(coach.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
    await coach.close()
    const reopened = await coachContext.newPage()
    await reopened.goto(savedURL)
    await signIn(reopened, coachEmail)
    await reopened.getByText('Ver ejercicios').click()
    await expect(reopened.getByText('Pases en triángulo')).toBeVisible()
    await expect(reopened.getByText('Posesión', { exact: true })).toBeVisible()
    await expect(reopened.getByText('Practicar el control orientado en grupos de tres.')).toBeVisible()
    await expect(reopened.getByText(/Creado por ti/)).toBeVisible()
    await reopened.setViewportSize({ width: 1440, height: 900 })
    await capture(reopened, '07-planes-guardados')
    await reopened.evaluate(() => {
      window.print = () => {
        document.body.dataset.printed = Array.from(document.querySelectorAll('.training-print h2'))
          .map((heading) => heading.textContent).join('|')
      }
    })
    await reopened.getByRole('button', { name: /Imprimir sesión/ }).click()
    await expect(reopened.locator('body')).toHaveAttribute('data-printed', 'Pases en triángulo|Posesión')
    await expect(reopened.locator('.training-print')).toHaveCount(0)

    await reopened.getByRole('button', { name: /editar el plan/i }).click()
    await reopened.getByRole('button', { name: 'Quitar ejercicio 2' }).press('Enter')
    await expect(reopened.getByRole('group', { name: 'Ejercicio 1' }).getByLabel('Nombre', { exact: true })).toBeFocused()
    if (process.env.NAYA_CAPTURE_GUIDE === '1') {
      await reopened.screenshot({ path: '.impeccable/review/training-remove-focus.png', animations: 'disabled' })
    }
    await reopened.getByLabel('Fecha').fill('2026-12-12')
    await reopened.getByRole('button', { name: 'Guardar plan' }).click()
    await expect(reopened.getByText('Cambios guardados.')).toBeVisible()
    await expect(reopened.getByRole('heading', { name: '12 de diciembre de 2026' })).toBeVisible()

    await reopened.goto(otherTeamURL)
    await expect(reopened.getByRole('heading', { name: 'Entrenamientos no disponibles' })).toBeVisible()
    await expect(reopened.getByRole('button', { name: 'Nuevo plan' })).toHaveCount(0)
    await expect(reopened.getByText('Finalización')).toHaveCount(0)

    await page.goto(savedURL)
    await expect(page.getByRole('heading', { name: '12 de diciembre de 2026' })).toBeVisible()
    await page.getByText('Ver ejercicios').click()
    await expect(page.getByText('Pases en triángulo')).toBeVisible()
    await expect(page.getByText('Posesión', { exact: true })).toHaveCount(0)
    await page.goto(otherTeamURL)
    await page.getByText('Ver ejercicios').click()
    await expect(page.getByText('Finalización')).toBeVisible()
  } finally {
    await coachContext.close()
    await page.close()
    await database.close()
  }
})

test('a coach draws the board while creating an exercise and the plan keeps it', async ({ page }) => {
  const database = await createClubFixture()
  try {
    await queryAs(database, director, 'select public.save_training_plan($1, null, null, $2, $3)', [
      cadete, '2026-12-10', '[]',
    ])
    await queryAs(database, director, `
      insert into public.players (team_id, first_name, last_name, jersey_number)
      values ($1, 'Alex', 'Martín', '8')
    `, [cadete])
    await connectSupabaseFixture(page.context(), database)
    await page.goto('/')
    await signIn(page, coachEmail)
    await page.getByRole('link', { name: 'Entrenamientos de Cadete A' }).click()
    await page.getByRole('button', { name: 'Nuevo plan' }).click()
    await page.getByLabel('Fecha').fill('2026-12-13')
    await page.getByRole('button', { name: 'Añadir ejercicio' }).click()
    const exercise = page.getByRole('group', { name: 'Ejercicio 1' })
    await exercise.getByLabel('Nombre', { exact: true }).fill('Rondo de salida')
    await exercise.getByRole('button', { name: 'Configurar pizarra' }).click()
    const pitch = exercise.getByRole('group', { name: 'Campo táctico' })
    const controls = exercise.getByRole('complementary', { name: 'Herramientas de la pizarra' })
    for (const width of [1440, 900, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      const field = (await pitch.boundingBox())!
      const sidebar = (await controls.boundingBox())!
      expect(field.width).toBeGreaterThan(width < 500 ? width - 90 : 420)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      if (width < 500) {
        expect(sidebar.y).toBeGreaterThan(field.y + field.height)
      } else {
        expect(sidebar.x).toBeGreaterThan(field.x + field.width)
      }
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await exercise.getByLabel('Tipo de campo').selectOption('half')
    await exercise.getByRole('button', { name: 'Añadir ficha libre' }).click()
    await exercise.getByLabel('Vincular con la plantilla').selectOption({ label: 'Alex Martín' })
    await exercise.getByRole('button', { name: 'Amarillo' }).click()
    await exercise.getByLabel('Etiqueta').fill('Pivote')
    await exercise.getByRole('button', { name: 'Añadir cono' }).click()
    await exercise.getByRole('button', { name: 'Deshacer' }).click()
    await expect(pitch.getByRole('button', { name: 'Cono' })).toHaveCount(0)
    await exercise.getByRole('button', { name: 'Rehacer' }).click()
    await exercise.getByText('Ficha del ejercicio', { exact: true }).click()
    await exercise.getByLabel('Objetivo').fill('Salir de la presión')
    await exercise.getByLabel('Duración').fill('12 min')
    const field = (await pitch.boundingBox())!
    await exercise.getByRole('button', { name: 'Dibujar pase' }).click()
    await pitch.click({ position: { x: field.width * 0.26, y: field.height * 0.33 } })
    await pitch.click({ position: { x: field.width * 0.68, y: field.height * 0.61 } })
    await expect(exercise.getByRole('button', { name: 'Quitar Pase 1' })).toBeVisible()
    await capture(page, '12-pizarra-durante-creacion-movil', true)
    await page.setViewportSize({ width: 1440, height: 1100 })
    await capture(page, '11-pizarra-durante-creacion', true)
    await page.getByRole('button', { name: 'Guardar plan' }).click()
    await expect(page.getByText('Plan guardado.')).toBeVisible()
    await page.getByText('Ver ejercicios').click()
    await page.getByRole('link', { name: 'Pizarra de Rondo de salida' }).click()
    await expect(page.getByRole('heading', { name: 'Pizarra de Rondo de salida' })).toBeVisible()
    const marker = page.getByRole('button', { name: 'Alex Martín', exact: true })
    await expect(marker).toHaveAttribute('data-color', 'yellow')
    await expect(marker).toContainText('Pivote')
    await expect(page.getByLabel('Tipo de campo')).toHaveValue('half')
    await expect(page.getByLabel('Objetivo')).toHaveValue('Salir de la presión')
    await expect(page.getByRole('button', { name: 'Cono', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Quitar Pase 1' })).toBeVisible()
  } finally {
    await page.close()
    await database.close()
  }
})
