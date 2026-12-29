import { expect, test } from '@playwright/test'
import { createClubFixture } from '../database/clubFixture'
import { capture, signIn } from './browserFlow'
import { connectSupabaseFixture, directorEmail } from './supabaseFixture'

test('a director registers a coach who can sign in and see only their assigned team', async ({ browser, page }) => {
  const database = await createClubFixture()
  const coachContext = await browser.newContext()
  const email = 'paula@example.test'
  const password = 'Cuenta-de-prueba!42'
  try {
    await connectSupabaseFixture(page.context(), database)
    await page.goto('/')
    await signIn(page, directorEmail)
    const trigger = page.getByRole('button', { name: 'Registrar entrenador' })
    await trigger.click()
    const editor = page.getByRole('form', { name: 'Registrar entrenador' })
    await expect(editor.getByLabel('Nombre y apellidos')).toBeFocused()
    await editor.getByRole('button', { name: 'Cancelar' }).click()
    await expect(trigger).toBeFocused()
    await trigger.click()
    await editor.getByLabel('Acceso con Google').check()
    await expect(editor.getByLabel('Contraseña inicial')).toHaveCount(0)
    await editor.getByLabel('Nombre y apellidos').fill('Lucía Díaz')
    await editor.getByLabel('Correo electrónico').fill('lucia@example.test')
    await capture(page, '37-alta-google')
    await editor.getByRole('button', { name: 'Crear cuenta' }).click()
    await expect(page.getByText('Entrenador registrado. Edita un equipo para asignarlo.')).toBeVisible()
    await trigger.click()
    await editor.getByLabel('Nombre y apellidos').fill('Paula Martín')
    await editor.getByLabel('Correo electrónico').fill(directorEmail)
    await editor.getByLabel('Contraseña inicial').fill(password)
    await editor.getByRole('button', { name: 'Crear cuenta' }).click()
    await expect(editor.getByRole('alert')).toContainText('Ya existe una cuenta')
    await editor.getByLabel('Correo electrónico').fill(email)
    await expect(editor.getByLabel('Contraseña inicial')).toHaveAttribute('type', 'password')
    await capture(page, '20-registrar-entrenador')
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await capture(page, '21-registrar-entrenador-movil', true)
    await editor.getByRole('button', { name: 'Crear cuenta' }).click()
    await expect(page.getByText('Entrenador registrado. Edita un equipo para asignarlo.')).toBeVisible()

    await connectSupabaseFixture(coachContext, database)
    const coach = await coachContext.newPage()
    await coach.goto('/')
    await coach.getByLabel('Correo electrónico').fill(email)
    await coach.getByLabel('Contraseña', { exact: true }).fill(password)
    await coach.getByRole('button', { name: 'Iniciar sesión' }).click()
    await expect(coach.getByRole('heading', { name: 'Aún no tienes equipos asignados' })).toBeVisible()
    await expect(coach.getByRole('button', { name: 'Registrar entrenador' })).toHaveCount(0)

    await page.getByRole('button', { name: 'Editar Cadete A' }).click()
    await page.getByRole('checkbox', { name: 'Paula Martín' }).check()
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.evaluate(() => window.scrollTo(0, 0))
    await capture(page, '24-asignar-entrenador')
    await page.getByRole('button', { name: 'Guardar equipo' }).click()
    await expect(page.getByText('Cambios guardados.')).toBeVisible()
    await coach.reload()
    await expect(coach.getByRole('heading', { name: 'Cadete A' })).toBeVisible()
    await expect(coach.getByRole('heading', { name: 'Infantil C' })).toHaveCount(0)
  } finally {
    await coachContext.close()
    await page.close()
    await database.close()
  }
})
