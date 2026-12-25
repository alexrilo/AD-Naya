import { expect, test } from '@playwright/test'
import { cadete, createClubFixture, director, infantil, queryAs } from '../database/clubFixture'
import { capture, signIn } from './browserFlow'
import { coachEmail, connectSupabaseFixture, directorEmail } from './supabaseFixture'

test('director manages individual medical alerts, including undo and persistence', async ({ page }) => {
  const db = await createClubFixture()
  try {
    await queryAs(db, director, `
      select public.save_player_with_medical($1, null, 'Luz', 'Torres', null, null, current_date)
    `, [cadete])
    await connectSupabaseFixture(page.context(), db)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await signIn(page, directorEmail)
    const bell = page.getByRole('button', { name: /Notificaciones/ })
    const menu = page.getByRole('dialog', { name: 'Reconocimientos médicos' })
    const mark = menu.getByRole('button', { name: /Marcar como leída.+Luz Torres/ })
    const unread = menu.getByRole('button', { name: /Marcar como no leída.+Luz Torres/ })
    const remove = menu.getByRole('button', { name: /Eliminar.+Luz Torres/ })
    await expect(bell).toHaveAccessibleName('Notificaciones (1)')
    await bell.click()
    await mark.click({ timeout: 4000 })
    await expect(bell).toHaveAccessibleName('Notificaciones')
    await page.reload()
    await bell.click()
    await expect(unread).toBeVisible()
    await unread.click()
    await expect(bell).toHaveAccessibleName('Notificaciones (1)')
    await remove.click()
    await expect(menu.getByText('Luz Torres', { exact: true })).toHaveCount(0)
    await expect(bell).toHaveAccessibleName('Notificaciones')
    await menu.getByRole('button', { name: 'Deshacer' }).click()
    await expect(mark).toBeVisible()
    expect(await menu.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
    await remove.click()
    await expect(menu.getByRole('button', { name: 'Deshacer' })).toBeVisible()
    await page.reload()
    await bell.click()
    await expect(menu.getByText(/No hay notificaciones/)).toBeVisible()
  } finally { await page.close(); await db.close() }
})

test('director reviews medical deadlines across teams and renews a player on a tablet', async ({ page }) => {
  const db = await createClubFixture()
  try {
    await queryAs(db, director, `
      with dates as (select (now() at time zone 'Europe/Madrid')::date as today)
      select public.save_player_with_medical(team_id, null, first_name, surname, null, null, expires) from dates cross join lateral (values
        ($1::uuid, 'Álex', 'Martín', today),
        ($2::uuid, 'Lucía', 'Santos', today + 9),
        ($2::uuid, 'Dani', 'López', today - 3),
        ($1::uuid, 'Sara', 'Blanco', today + 40),
        ($1::uuid, 'Hugo', 'Ruiz', null)
      ) as cases(team_id, first_name, surname, expires)
    `, [cadete, infantil])
    await connectSupabaseFixture(page.context(), db)
    await page.setViewportSize({ width: 1024, height: 768 })
    await page.goto('/')
    await signIn(page, directorEmail)
    const bell = page.getByRole('button', { name: /Notificaciones/ })
    await expect(bell).toContainText('3')
    await bell.click()
    const menu = page.getByRole('dialog', { name: 'Reconocimientos médicos' })
    await expect(menu.getByText('Caduca hoy')).toBeVisible()
    await expect(menu.getByText('En 9 días')).toBeVisible()
    await expect(menu.getByText('Hace 3 días')).toBeVisible()
    await expect(menu.getByText('Sara Blanco')).toHaveCount(0)
    await expect(menu.getByText('Hugo Ruiz')).toHaveCount(0)
    await expect(menu.getByText('Lucía Santos')).toBeVisible()
    await capture(page, '28-notificaciones-medicas')
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await menu.getByRole('link', { name: /Cadete A/ }).click()
    await page.getByRole('button', { name: 'Editar Álex Martín' }).click()
    const expiry = page.getByLabel(/Caducidad del reconocimiento médico/)
    await expect(expiry).not.toHaveValue('')
    await capture(page, '29-fecha-reconocimiento', true)
    await expiry.fill('2099-12-01')
    await page.getByRole('button', { name: 'Guardar jugador' }).click()
    await expect(page.getByText('Cambios guardados.')).toBeVisible()
    await expect(bell).toContainText('2')
    await page.reload()
    await expect(page.getByText(/01\/12\/2099/)).toBeVisible()
    await page.getByRole('link', { name: 'Volver a equipos' }).click()
    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await signIn(page, coachEmail)
    await expect(page.getByRole('heading', { name: 'Mis equipos' })).toBeVisible()
    await expect(bell).toHaveCount(0)
    await page.getByRole('link', { name: 'Plantilla de Cadete A' }).click()
    await page.getByRole('button', { name: 'Editar Álex Martín' }).click()
    await expect(expiry).toHaveCount(0)
    await expect(page.getByText(/01\/12\/2099/)).toHaveCount(0)
  } finally {
    await page.close()
    await db.close()
  }
})
