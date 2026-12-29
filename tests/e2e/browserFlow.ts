import type { Page } from '@playwright/test'
import { selectGoogleAccount } from './supabaseFixture'

export async function signIn(page: Page, email: string) {
  selectGoogleAccount(page.context(), email)
  await page.getByRole('button', { name: 'Continuar con Google' }).click()
  await page.getByRole('button', { name: 'Cerrar sesión' }).waitFor()
}

export async function capture(page: Page, filename: string, fullPage = false) {
  if (process.env.NAYA_CAPTURE_GUIDE === '1') {
    await page.screenshot({ path: `docs/capturas/${filename}.png`, animations: 'disabled', fullPage })
  }
}
