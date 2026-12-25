import { expect, test } from '@playwright/test'
import { cadete, createClubFixture, director, queryAs } from '../database/clubFixture'
import { capture, signIn } from './browserFlow'
import { coachEmail, connectSupabaseFixture, directorEmail } from './supabaseFixture'

test('only the director can preview and send an attached appointment sheet', async ({ page }) => {
  const db = await createClubFixture()
  try {
    await queryAs(db, director, `
      insert into public.players(team_id, first_name, last_name, email) values
      ($1, 'Lucía', 'Santos', 'lucia@example.test'), ($1, 'Álex', 'Martín', null)
    `, [cadete])
    const sent: { to: string; text: string; sheet: File }[] = []
    await connectSupabaseFixture(page.context(), db, (message) => { sent.push(message) })
    await page.setViewportSize({ width: 1024, height: 768 })
    await page.goto('/')
    await signIn(page, directorEmail)
    await page.getByRole('link', { name: 'Plantilla de Cadete A' }).click()
    const openAlex = page.getByRole('button', { name: /Enviar aviso de reconocimiento a Álex/ })
    await expect(openAlex).toBeVisible()
    await capture(page, '30a-plantilla-avisos')
    await openAlex.click()
    const dialog = page.getByRole('dialog', { name: 'Enviar aviso de reconocimiento' })
    await expect(dialog.getByText(/no tiene correo/i)).toBeVisible()
    await dialog.getByRole('button', { name: 'Editar jugador' }).click()
    await expect(page.getByLabel('Correo electrónico (opcional)')).toBeVisible()
    await page.getByRole('button', { name: 'Cancelar' }).click()
    await expect(openAlex).toBeFocused()
    await page.getByRole('button', { name: /Enviar aviso de reconocimiento a Lucía/ }).click()
    await expect(dialog.getByText('lucia@example.test')).toBeVisible()
    await expect(dialog.getByText(/¡Hola, Lucía!/)).toBeVisible()
    const send = dialog.getByRole('button', { name: 'Enviar correo' })
    const upload = dialog.getByLabel('Ficha de la cita')
    await expect(send).toBeDisabled()
    await upload.setInputFiles({ name: 'ficha.pdf', mimeType: 'application/pdf', buffer: Buffer.from('incorrecto') })
    await expect(dialog.getByRole('alert')).toBeVisible()
    await expect(send).toBeDisabled()
    const sheet = Buffer.from('%PDF-1.4\nFicha de ejemplo\n%%EOF')
    await upload.setInputFiles({ name: 'Cita-Lucía.pdf', mimeType: 'application/pdf', buffer: sheet })
    await expect(send).toBeEnabled()
    await capture(page, '30-aviso-reconocimiento')
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
    expect(sent).toHaveLength(0)
    await send.click()
    await expect(page.getByText(/Aviso enviado a lucia@example.test/)).toBeVisible()
    expect(sent).toHaveLength(1)
    expect(sent[0].to).toBe('lucia@example.test')
    expect(sent[0].text).toContain('¡Hola, Lucía!')
    expect(Buffer.from(await sent[0].sheet.arrayBuffer())).toEqual(sheet)
    await page.route('**/functions/v1/gmail-settings', route => route.fulfill({
      json: { history: [{ created_at: '2026-12-25T10:00:00Z', status: 'accepted' }] },
    }))
    await page.getByRole('button', { name: /Enviar aviso de reconocimiento a Lucía/ }).click()
    await dialog.getByText('Últimos avisos de reconocimiento (1)').click()
    await expect(dialog.getByText(/2026.*Enviado/)).toBeVisible()
    await dialog.getByRole('button', { name: 'Cancelar' }).click()
    await page.getByRole('link', { name: 'Volver a equipos' }).click()
    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await signIn(page, coachEmail)
    await page.getByRole('link', { name: 'Plantilla de Cadete A' }).click()
    await expect(page.getByRole('heading', { name: 'Lucía Santos' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Enviar aviso de reconocimiento/ })).toHaveCount(0)
  } finally {
    await page.close()
    await db.close()
  }
})

test('shows why a configured mail service refused the appointment', async ({ page }) => {
  const db = await createClubFixture()
  try {
    await queryAs(db, director, `
      insert into public.players(team_id, first_name, last_name, email) values
      ($1, 'Lucía', 'Santos', 'lucia@example.test')
    `, [cadete])
    await connectSupabaseFixture(page.context(), db, () => { throw new Error('Unexpected send') })
    await page.goto('/')
    await signIn(page, directorEmail)
    await page.getByRole('link', { name: 'Plantilla de Cadete A' }).click()
    await page.getByRole('button', { name: /Enviar aviso de reconocimiento a Lucía/ }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Ficha de la cita').setInputFiles({
      name: 'ficha.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\nFicha\n%%EOF'),
    })
    const send = dialog.getByRole('button', { name: 'Enviar correo' })
    await expect(send).toBeEnabled()
    for (const [status, code, message] of [
      [409, 'reconnect', 'vuelve a conectar'],
      [502, 'mail-key', 'credenciales del club'],
      [502, 'mail-rejected', 'Gmail ha rechazado'],
    ] as const) {
      await page.route('**/functions/v1/send-medical-notice', route =>
        route.fulfill({ status, json: { code }, headers: { 'Access-Control-Allow-Origin': '*' } }), { times: 1 })
      await send.click()
      await expect(dialog.getByRole('alert')).toContainText(message)
      await expect(dialog.getByRole('link', { name: 'Revisar ficha.pdf' })).toBeVisible()
    }
  } finally {
    await page.close()
    await db.close()
  }
})

test('allows review without a provider and blocks submission until configured', async ({ page }) => {
  const db = await createClubFixture()
  try {
    await queryAs(db, director, `
      insert into public.players(team_id, first_name, last_name, email) values
      ($1, 'Lucía', 'Santos', 'lucia@example.test')
    `, [cadete])
    await connectSupabaseFixture(page.context(), db)
    await page.goto('/')
    await signIn(page, directorEmail)
    await page.getByRole('link', { name: 'Plantilla de Cadete A' }).click()
    await page.getByRole('button', { name: /Enviar aviso de reconocimiento a Lucía/ }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText(/configurar el servicio de correo/)).toBeVisible()
    await dialog.getByLabel('Ficha de la cita').setInputFiles({
      name: 'ficha.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\nFicha\n%%EOF'),
    })
    await expect(dialog.getByRole('link', { name: 'Revisar ficha.pdf' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Enviar correo' })).toBeDisabled()
    await dialog.getByRole('button', { name: 'Quitar' }).click()
    await expect(dialog.getByLabel('Ficha de la cita')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
  } finally {
    await page.close()
    await db.close()
  }
})
