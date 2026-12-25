import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { cadete, coachA, createClubFixture, director, infantil, queryAs } from '../database/clubFixture'
import { capture, signIn } from './browserFlow'
import { coachEmail, connectSupabaseFixture } from './supabaseFixture'

async function moveMarker(page: Page, pitch: Locator, name: string, x: number, y: number) {
  const marker = await pitch.getByRole('button', { name, exact: true }).boundingBox()
  const field = await pitch.boundingBox()
  expect(marker).toBeTruthy()
  expect(field).toBeTruthy()
  await page.mouse.move(marker!.x + marker!.width / 2, marker!.y + marker!.height / 2)
  await page.mouse.down()
  await page.mouse.move(field!.x + field!.width * x, field!.y + field!.height * y, { steps: 5 })
  await page.mouse.up()
}

test('a coach saves player positions and both arrow types on an accessible exercise', async ({ browser, page }) => {
  const database = await createClubFixture()
  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
  try {
    await queryAs(database, director, `
      insert into public.players (team_id, first_name, last_name, jersey_number)
      values ($1, 'Álex', 'Martín', '8'), ($1, 'Dani', 'López', '5'), ($1, 'Hugo', 'Ruiz', '10')
    `, [cadete])
    await queryAs(database, coachA, 'select public.save_training_plan($1, null, null, $2, $3)', [
      cadete, '2026-12-10', JSON.stringify([{
        name: 'Pases en triángulo',
        description: 'Álex pasa a Hugo y Hugo pasa a Dani. Dani se abre para dar una línea de pase.',
      }]),
    ])
    const [{ id: otherPlanId }] = await queryAs<{ id: string }>(
      database, director, 'select public.save_training_plan($1, null, null, $2, $3) as id',
      [infantil, '2026-12-11', JSON.stringify([{ name: 'Finalización', description: '' }])],
    )
    const [{ id: otherExerciseId }] = await queryAs<{ id: string }>(
      database, director, 'select id from public.training_exercises where plan_id = $1', [otherPlanId],
    )

    await connectSupabaseFixture(page.context(), database)
    await page.goto('/')
    await signIn(page, coachEmail)
    await page.getByRole('link', { name: 'Entrenamientos de Cadete A' }).click()
    await page.getByText('Ver ejercicios').click()
    await page.getByRole('link', { name: 'Pizarra de Pases en triángulo' }).click()
    await expect(page.getByRole('heading', { name: 'Pizarra de Pases en triángulo' })).toBeVisible()

    const pitch = page.getByRole('group', { name: 'Campo táctico' })
    const picker = page.getByLabel('Jugador de la plantilla')
    for (const name of ['Álex Martín', 'Dani López', 'Hugo Ruiz']) {
      await picker.selectOption({ label: name })
      await page.getByRole('button', { name: 'Colocar jugador' }).click()
      await expect(pitch.getByRole('button', { name, exact: true })).toBeVisible()
    }

    await moveMarker(page, pitch, 'Álex Martín', 0.26, 0.36)
    await moveMarker(page, pitch, 'Hugo Ruiz', 0.57, 0.28)
    await moveMarker(page, pitch, 'Dani López', 0.51, 0.70)
    await pitch.getByRole('button', { name: 'Dani López', exact: true }).press('ArrowRight')
    await expect(pitch.getByRole('button', { name: 'Dani López', exact: true })).toHaveAttribute('style', /left: 54%/)

    const field = (await pitch.boundingBox())!
    await page.getByRole('button', { name: 'Dibujar pase', exact: true }).click()
    await pitch.click({ position: { x: field.width * 0.31, y: field.height * 0.35 } })
    await pitch.click({ position: { x: field.width * 0.53, y: field.height * 0.28 } })
    await pitch.click({ position: { x: field.width * 0.57, y: field.height * 0.36 } })
    await pitch.click({ position: { x: field.width * 0.54, y: field.height * 0.62 } })
    await page.getByRole('button', { name: 'Dibujar movimiento', exact: true }).click()
    await pitch.click({ position: { x: field.width * 0.59, y: field.height * 0.70 } })
    await pitch.click({ position: { x: field.width * 0.77, y: field.height * 0.78 } })
    await expect(page.getByRole('button', { name: 'Quitar Movimiento 3' })).toBeVisible()
    await pitch.press('Enter')
    await pitch.press('ArrowRight')
    await pitch.press('Enter')
    await expect(page.getByRole('button', { name: 'Quitar Movimiento 4' })).toBeVisible()
    await page.getByRole('button', { name: 'Quitar Movimiento 4' }).press('Enter')
    await expect(page.getByRole('button', { name: 'Mover jugadores' })).toBeFocused()
    await page.getByRole('button', { name: 'Mover jugadores' }).click()
    await page.getByRole('button', { name: 'Guardar pizarra' }).click()
    await expect(page.getByText('Pizarra guardada.', { exact: true })).toBeVisible()
    await capture(page, '09-pizarra-tactica', true)
    if (process.env.NAYA_CAPTURE_GUIDE === '1') {
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: '.impeccable/review/tactics-desktop.png', animations: 'disabled' })
    }

    const boardURL = page.url()
    await page.reload()
    await expect(pitch.getByRole('button', { name: 'Dani López', exact: true })).toHaveAttribute('style', /left: 54%/)
    await expect(page.getByRole('button', { name: 'Quitar Pase 2' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Quitar Movimiento 3' })).toBeVisible()
    await expect(pitch.locator('.pitch-arrow-number')).toHaveText(['1', '2', '3'])

    await page.getByRole('button', { name: 'Añadir zona' }).click()
    await page.getByLabel(/Ancho/).press('ArrowRight')
    await expect(pitch.getByRole('button', { name: 'Zona' })).toHaveAttribute('style', /width: 32%/)
    await page.getByRole('button', { name: 'Añadir balón' }).click()
    await pitch.scrollIntoViewIfNeeded()
    await moveMarker(page, pitch, 'Balón', 0.26, 0.25)
    await pitch.getByRole('button', { name: 'Álex Martín' }).click()
    await page.getByLabel('Etiqueta').fill('Interior')
    await page.getByLabel('Dorsal', { exact: true }).fill('6')
    await page.getByRole('button', { name: 'Amarillo' }).click()
    await expect(pitch.getByRole('button', { name: 'Álex Martín' })).toContainText('6Interior')
    await capture(page, '09b-personalizar-ficha', true)
    await page.evaluate(() => {
      window.print = () => {
        const copy = document.querySelector('.training-print')!.cloneNode(true)
        document.body.appendChild(copy)
      }
    })
    await page.getByRole('button', { name: /Imprimir ejercicio/ }).click()
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.training-print figcaption')).toContainText('6 · Álex Martín (Interior)')
    await expect(page.locator('.training-print .pitch-player')).toHaveCount(5)
    expect((await page.pdf({ format: 'A4' })).length).toBeGreaterThan(10000)
    await page.evaluate(() => document.querySelector('.training-print')?.remove())
    await page.emulateMedia({ media: 'screen' })

    await connectSupabaseFixture(mobileContext, database)
    const mobile = await mobileContext.newPage()
    await mobile.goto(boardURL)
    await signIn(mobile, coachEmail)
    const mobilePitch = mobile.getByRole('group', { name: 'Campo táctico' })
    await expect(mobilePitch.getByRole('button', { name: 'Álex Martín', exact: true })).toBeVisible()
    await mobile.evaluate(() => window.scrollTo(0, 0))
    const firstViewport = (await mobilePitch.boundingBox())!
    expect(firstViewport.y + firstViewport.height).toBeLessThanOrEqual(844)
    expect(await mobile.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await capture(mobile, '10-pizarra-movil', true)
    if (process.env.NAYA_CAPTURE_GUIDE === '1') {
      await mobile.evaluate(() => window.scrollTo(0, 0))
      await mobile.screenshot({ path: '.impeccable/review/tactics-mobile.png', animations: 'disabled' })
    }

    await mobilePitch.scrollIntoViewIfNeeded()
    const dragField = (await mobilePitch.boundingBox())!
    const mobileMarker = (await mobilePitch.getByRole('button', { name: 'Álex Martín', exact: true }).boundingBox())!
    const touch = await mobileContext.newCDPSession(mobile)
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart', touchPoints: [{ x: mobileMarker.x + mobileMarker.width / 2, y: mobileMarker.y + mobileMarker.height / 2 }],
    })
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove', touchPoints: [{ x: dragField.x + dragField.width * 0.92, y: dragField.y + dragField.height * 0.88 }],
    })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const edgeMarker = mobilePitch.getByRole('button', { name: 'Álex Martín', exact: true })
    await expect(edgeMarker).toHaveAttribute('data-label-side', 'right')
    await expect(edgeMarker).toHaveAttribute('data-label-above', 'true')
    expect(await mobile.evaluate(() => document.documentElement.scrollWidth)).toBe(390)

    const movementTool = mobile.getByRole('button', { name: 'Dibujar movimiento', exact: true })
    await movementTool.tap()
    await expect(movementTool).toHaveAttribute('aria-pressed', 'true')
    if (process.env.NAYA_CAPTURE_GUIDE === '1') {
      await mobile.evaluate(() => window.scrollTo(0, 0))
      await mobile.screenshot({ path: '.impeccable/review/tactics-drawing-start.png', animations: 'disabled' })
    }
    await mobilePitch.scrollIntoViewIfNeeded()
    const mobileField = (await mobilePitch.boundingBox())!
    const mobileFieldTop = await mobilePitch.evaluate((field) => (field as HTMLElement).offsetTop)
    await mobilePitch.tap({ position: { x: mobileField.width * 0.16, y: mobileField.height * 0.61 } })
    await expect(mobile.getByText(/Marca el destino de la flecha/)).toBeVisible()
    expect(await mobilePitch.evaluate((field) => (field as HTMLElement).offsetTop)).toBe(mobileFieldTop)
    if (process.env.NAYA_CAPTURE_GUIDE === '1') {
      await mobile.evaluate(() => window.scrollTo(0, 0))
      await mobile.screenshot({ path: '.impeccable/review/tactics-drawing-destination.png', animations: 'disabled' })
    }
    await mobilePitch.tap({ position: { x: mobileField.width * 0.19, y: mobileField.height * 0.76 } })
    await expect(mobile.getByRole('button', { name: 'Quitar Movimiento 4' })).toBeVisible()

    await mobile.goto(new URL(`/#/equipos/${infantil}/entrenamientos/${otherExerciseId}/pizarra`, boardURL).href)
    await expect(mobile.getByRole('heading', { name: 'Pizarra no disponible' })).toBeVisible()
    await expect(mobile.getByRole('button', { name: 'Guardar pizarra' })).toHaveCount(0)
  } finally {
    await mobileContext.close()
    await page.close()
    await database.close()
  }
})
