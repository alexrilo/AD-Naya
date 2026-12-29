import { expect, test } from '@playwright/test'
import { createClubFixture } from '../database/clubFixture'
import { coachEmail, connectSupabaseFixture } from './supabaseFixture'

test('Google returns via PKCE and keeps the existing coach permissions', async ({ page }) => {
  const database = await createClubFixture()
  try {
    await connectSupabaseFixture(page.context(), database)
    await page.goto('/?error=access_denied&error_code=signup_disabled')
    await expect(page.getByRole('alert')).toContainText('no ha registrado')
    await page.goto('/')
    const google = page.getByRole('button', { name: 'Continuar con Google' })
    await expect(google).toBeVisible()
    await expect(page.locator('input')).toHaveCount(0)
    await expect(page.getByRole('button')).toHaveCount(1)
    await google.click()
    await expect(page.getByRole('heading', { name: 'Mis equipos' })).toBeVisible()
    await expect(page.getByText(coachEmail)).toBeVisible()
    await expect(page.getByText('Cadete A')).toBeVisible()
    await expect(page.getByText('Infantil C')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Registrar entrenador' })).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Mis equipos' })).toBeVisible()
  } finally {
    await page.close()
    await database.close()
  }
})
