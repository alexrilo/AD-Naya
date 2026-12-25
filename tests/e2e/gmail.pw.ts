import { expect, test } from '@playwright/test'
import { createClubFixture } from '../database/clubFixture'
import { capture, signIn } from './browserFlow'
import { coachEmail, connectSupabaseFixture, directorEmail } from './supabaseFixture'

test('a fresh Google authorization is available after partial consent or a failed save', async ({ page }) => {
  const db = await createClubFixture()
  try {
    await connectSupabaseFixture(page.context(), db)
    await page.goto('/')
    const origin = new URL(page.url()).origin
    const states = new Set<string>()
    await page.route('**/functions/v1/gmail-settings', async route => {
      const body = route.request().postDataJSON()
      if (body.action === 'start') {
        const state = crypto.randomUUID()
        states.add(state)
        return route.fulfill({ json: { state, url: 'https://accounts.google.com/o/oauth2/v2/auth?state=' + state } })
      }
      if (body.action === 'finish') {
        if (states.size === 1) return route.fulfill({ status: 400, json: { error: 'consent' } })
        if (states.size === 2) return route.fulfill({ status: 503, json: { error: 'save' } })
        return route.fulfill({ json: { email: 'club@example.test' } })
      }
      return route.fulfill({ json: { email: null } })
    })
    await page.route('https://accounts.google.com/**', route => route.fulfill({
      status: 303, headers: { location: origin + '/#gmail-return' + new URL(route.request().url()).search + '&code=fake' },
    }))
    await signIn(page, directorEmail)
    await page.getByRole('button', { name: 'Configuración del correo' }).click()
    const modal = page.getByRole('dialog', { name: 'Correo del club' })
    await modal.getByRole('button', { name: 'Conectar con Google' }).click()
    await expect(modal.getByRole('alert')).toContainText('enviar correos')
    const retry = modal.getByRole('button', { name: 'Volver a conectar con Google' })
    await retry.click()
    await expect(modal.getByRole('alert')).toContainText('guardar')
    await retry.click()
    await expect(modal.getByText('club@example.test')).toBeVisible()
    expect(states.size).toBe(3)
  } finally { await page.close(); await db.close() }
})

test('director connects Gmail, returns to settings and confirms disconnect', async ({ page }) => {
  const db = await createClubFixture()
  try {
    await connectSupabaseFixture(page.context(), db)
    let email: string | null = null
    const state = crypto.randomUUID()
    await page.route('**/functions/v1/gmail-settings', async route => {
      const body = route.request().postDataJSON()
      if (body.action === 'start') {
        await route.fulfill({ json: { state, url: 'https://accounts.google.com/o/oauth2/v2/auth?state=' + state } })
        return
      }
      if (body.action === 'finish' && body.code === 'temporary' && body.state === state) email = 'club@example.test'
      if (body.action === 'disconnect') email = null
      await route.fulfill({ json: { email } })
    })
    await page.setViewportSize({ width: 1024, height: 768 })
    await page.goto('/')
    const origin = new URL(page.url()).origin
    await page.route('https://accounts.google.com/**', route => route.fulfill({
      status: 303, headers: { location: origin + '/#gmail-return?state=' + state + '&code=temporary' },
    }))
    await signIn(page, directorEmail)
    const open = page.getByRole('button', { name: 'Configuración del correo' })
    await open.click({ timeout: 5000 })
    const modal = page.getByRole('dialog', { name: 'Correo del club' })
    const connect = modal.getByRole('button', { name: 'Conectar con Google' })
    await expect(connect).toBeVisible()
    await expect(modal.getByRole('link', { name: 'Política de privacidad' })).toHaveAttribute('href', '/privacidad#gmail')
    await capture(page, '31-conectar-gmail')
    await connect.click()
    await expect(modal.getByText('club@example.test')).toBeVisible()
    expect(page.url()).not.toContain('temporary')
    await capture(page, '32-gmail-conectado')
    await page.setViewportSize({ width: 390, height: 844 })
    await modal.getByRole('button', { name: 'Desconectar', exact: true }).click()
    expect(email).toBe('club@example.test')
    await modal.getByRole('button', { name: 'Confirmar desconexión' }).click()
    await expect(connect).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await modal.getByRole('button', { name: 'Cerrar' }).click()
    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await signIn(page, coachEmail)
    await expect(page.getByRole('link', { name: 'Plantilla de Cadete A' })).toBeVisible()
    await expect(open).toHaveCount(0)
  } finally { await page.close(); await db.close() }
})
