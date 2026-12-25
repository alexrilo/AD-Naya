import { expect, test } from '@playwright/test'
import { createClubFixture } from '../database/clubFixture'
import { capture, signIn } from './browserFlow'
import { coachEmail, connectSupabaseFixture, directorEmail } from './supabaseFixture'

test('director manages teams and coach sees only assigned teams', async ({ browser, page }) => {
  const database = await createClubFixture()
  const coachContext = await browser.newContext({ viewport: { width: 390, height: 844 } })
  try {
    await connectSupabaseFixture(page.context(), database)
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
    await capture(page, '01-iniciar-sesion')

    await signIn(page, directorEmail)
    await expect(page.getByText('Dirección deportiva')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Cadete A' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Infantil C' })).toBeVisible()
    await capture(page, '02-equipos-direccion')

    await page.setViewportSize({ width: 390, height: 844 })
    const newTeam = page.getByRole('button', { name: 'Nuevo equipo' })
    await newTeam.click()
    await expect(page.getByLabel('Nombre del equipo')).toBeFocused()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    if (process.env.NAYA_CAPTURE_GUIDE === '1') {
      await page.screenshot({ path: '.impeccable/review/teams-director-mobile.png', animations: 'disabled' })
    }
    await page.getByRole('button', { name: 'Cancelar' }).click()
    await expect(newTeam).toBeFocused()
    await page.setViewportSize({ width: 1440, height: 900 })

    await page.getByRole('button', { name: 'Nuevo equipo' }).click()
    await page.getByLabel('Nombre del equipo').fill('Juvenil A')
    await page.getByRole('checkbox', { name: 'Ana Ruiz' }).check()
    await page.getByRole('checkbox', { name: 'Hugo Martín' }).check()
    await capture(page, '03-crear-equipo')
    await page.getByRole('button', { name: 'Guardar equipo' }).click()
    await expect(page.getByText('Equipo creado.')).toBeVisible()

    await page.getByRole('button', { name: 'Editar Juvenil A' }).click()
    await expect(page.getByRole('checkbox', { name: 'Hugo Martín' })).toBeChecked()
    await page.getByLabel('Nombre del equipo').fill('Juvenil B')
    await page.getByRole('checkbox', { name: 'Hugo Martín' }).uncheck()
    await page.getByRole('button', { name: 'Guardar equipo' }).click()
    await expect(page.getByRole('heading', { name: 'Juvenil B' })).toBeVisible()

    await connectSupabaseFixture(coachContext, database)
    const coachPage = await coachContext.newPage()
    await coachPage.goto(new URL('/', page.url()).href)
    await signIn(coachPage, coachEmail)
    await expect(coachPage.getByRole('heading', { name: 'Mis equipos' })).toBeVisible()
    await expect(coachPage.getByRole('heading', { level: 2 })).toHaveText(['Cadete A', 'Juvenil B'])
    await expect(coachPage.getByRole('button', { name: 'Nuevo equipo' })).toHaveCount(0)
    await expect(coachPage.getByRole('button', { name: /^Editar/ })).toHaveCount(0)
    await expect(coachPage.getByRole('heading', { name: 'Infantil C' })).toHaveCount(0)
    expect(await coachPage.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await capture(coachPage, '04-mis-equipos')

    await coachPage.reload()
    await expect(coachPage.getByRole('heading', { name: 'Juvenil B' })).toBeVisible()
    await coachPage.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(coachPage.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
  } finally {
    await coachContext.close()
    await page.close()
    await database.close()
  }
})
