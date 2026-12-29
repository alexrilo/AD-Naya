import { expect, test } from '@playwright/test'
import { capture } from './browserFlow'

test('the login links to public information and privacy', async ({ page }) => {
  await page.goto('/')
  const footer = page.getByRole('contentinfo')
  await expect(footer.getByRole('link', { name: 'Sobre AD Naya' })).toHaveAttribute('href', '/informacion')
  await expect(footer.getByRole('link', { name: 'Política de privacidad' })).toHaveAttribute('href', '/privacidad')
  await footer.getByRole('link', { name: 'Sobre AD Naya' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('AD Naya')
  await page.getByRole('link', { name: 'Iniciar sesión' }).click()
  await expect(page.getByRole('button', { name: 'Continuar con Google' })).toBeVisible()
})

test.describe('public pages without a session or JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test('read about Gmail, follow the privacy link and find how to revoke access', async ({ page }) => {
    const external: string[] = []
    page.on('request', req => {
      if (new URL(req.url()).hostname !== '127.0.0.1') external.push(req.url())
    })
    await page.goto('/informacion')
    await expect(page).toHaveTitle(/AD Naya/)
    await expect(page.getByRole('main')).toContainText('Gmail')
    await capture(page, '33-informacion', true)
    const privacy = page.getByRole('link', { name: 'Política de privacidad', exact: true })
    await expect(privacy).toHaveAttribute('href', '/privacidad')
    await privacy.click()
    await expect(page).toHaveURL(/\/privacidad$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Política de privacidad')
    await expect(page.getByRole('main')).toContainText('Desconectar')
    await expect(page.locator('a[href="https://myaccount.google.com/connections"]')).toBeVisible()
    await capture(page, '34-privacidad')
    await page.getByRole('link', { name: 'Gmail y permisos' }).click()
    await expect(page).toHaveURL(/#gmail$/)
    await expect(page.locator('#gmail')).toBeInViewport()
    await page.reload()
    await expect(page.locator('#gmail')).toBeInViewport()
    expect(external).toEqual([])
  })
})

test('the login, information and privacy fit phones and tablets', async ({ page }) => {
  for (const path of ['/', '/informacion', '/privacidad']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    for (const width of [320, 390, 768, 1024]) {
      await page.setViewportSize({ width, height: 844 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
  }
})
