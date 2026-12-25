import { expect, test } from '@playwright/test'
import { cadete, coachA, coachB, createClubFixture, director, queryAs } from '../database/clubFixture'
import { capture, signIn } from './browserFlow'
import { coachEmail, connectSupabaseFixture, directorEmail } from './supabaseFixture'

test('team details show the squad and assigned coaches only to authorized accounts', async ({ browser, page }) => {
  const database = await createClubFixture()
  const coachContext = await browser.newContext({ viewport: { width: 390, height: 844 } })
  try {
    await queryAs(database, director, 'select public.save_club_team($1, $2, $3)', [cadete, 'Cadete A', [coachA, coachB]])
    await queryAs(database, director, `
      insert into public.players (team_id, first_name, last_name, jersey_number)
      values ($1, 'Alex', 'Martín', '8'), ($1, 'Hugo', 'Ruiz', '10'), ($1, 'Julia', 'Sánchez', '4')
    `, [cadete])
    await connectSupabaseFixture(page.context(), database)
    await page.goto('/')
    await signIn(page, directorEmail)
    const otherTeam = page.getByRole('link', { name: 'Infantil C', exact: true })
    await otherTeam.click()
    await expect(page.getByRole('heading', { name: 'Infantil C', level: 1 })).toBeVisible()
    await expect(page.getByText('Hugo Martín')).toBeVisible()
    await expect(page.getByText('Este equipo aún no tiene jugadores.')).toBeVisible()
    const otherTeamURL = page.url()
    await page.getByRole('link', { name: 'Volver a equipos' }).click()
    await page.getByRole('link', { name: 'Cadete A', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Cadete A', level: 1 })).toBeVisible()
    const assigned = page.getByRole('region', { name: 'Entrenadores asignados' })
    await expect(assigned.getByRole('listitem')).toHaveText(['Ana Ruiz', 'Hugo Martín'])
    const squad = page.getByRole('region', { name: 'Plantilla', exact: true })
    await expect(squad.getByText('Dorsal 8')).toBeVisible()
    const navigation = page.getByRole('navigation', { name: 'Gestión del equipo' })
    await expect(navigation.getByRole('link')).toHaveText(['Gestionar plantilla', 'Entrenamientos', 'Partidos'])
    await capture(page, '22-ficha-equipo', true)

    await connectSupabaseFixture(coachContext, database)
    const coach = await coachContext.newPage()
    await coach.goto(new URL('/', page.url()).href)
    await signIn(coach, coachEmail)
    await coach.getByRole('link', { name: 'Cadete A', exact: true }).click()
    await expect(coach.getByRole('region', { name: 'Entrenadores asignados' }).getByRole('listitem'))
      .toHaveText(['Ana Ruiz', 'Hugo Martín'])
    const coachTeamURL = coach.url()
    const mobileSquad = coach.getByRole('region', { name: 'Plantilla', exact: true })
    await expect(mobileSquad.getByRole('heading', { level: 3 })).toHaveText(['Alex Martín', 'Hugo Ruiz', 'Julia Sánchez'])
    for (const width of [320, 390]) {
      await coach.setViewportSize({ width, height: 844 })
      expect(await coach.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
    await capture(coach, '23-ficha-equipo-movil', true)
    await mobileSquad.getByRole('link', { name: 'Historial de Alex Martín' }).click()
    await expect(coach.getByRole('heading', { name: 'Historial de Alex Martín' })).toBeVisible()
    await coach.goto(otherTeamURL)
    await expect(coach.getByText('Ficha de equipo no disponible.')).toBeVisible()
    await expect(coach.getByText('Hugo Martín')).toHaveCount(0)

    await queryAs(database, director, 'select public.save_club_team($1, $2, $3)', [cadete, 'Cadete A', [coachB]])
    await coach.goto(coachTeamURL)
    await expect(coach.getByText('Ficha de equipo no disponible.')).toBeVisible()
    await expect(coach.getByText('Alex Martín')).toHaveCount(0)
  } finally {
    await coachContext.close()
    await page.close()
    await database.close()
  }
})
