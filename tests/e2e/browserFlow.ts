import type { Page } from '@playwright/test'
import { testPassword } from './supabaseFixture'

export async function signIn(page: Page, email: string) {
  await page.getByLabel('Correo electrónico').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill(testPassword)
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
}

export async function capture(page: Page, filename: string, fullPage = false) {
  if (process.env.NAYA_CAPTURE_GUIDE === '1') {
    await page.screenshot({ path: `docs/capturas/${filename}.png`, animations: 'disabled', fullPage })
  }
}
