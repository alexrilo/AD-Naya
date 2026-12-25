// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { checkProduction } from './pages.mjs'

const sha = 'a'.repeat(40)
const env = {
  CF_PAGES: '1', CF_PAGES_BRANCH: 'main', CF_PAGES_COMMIT_SHA: sha,
  VITE_SUPABASE_URL: 'https://example.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
}
const run = {
  head_sha: sha, head_branch: 'main', event: 'push',
  status: 'completed', conclusion: 'success',
}
const runs = (...workflow_runs) => Response.json({ workflow_runs })
const wait = async () => {}

it('allows local builds, GitHub Actions and Pages previews without production credentials', async () => {
  const request = vi.fn()
  await checkProduction({}, request, wait)
  await checkProduction({ CF_PAGES: '1', CF_PAGES_BRANCH: 'feature' }, request, wait)
  expect(request).not.toHaveBeenCalled()
})

it('waits for the main push, then checks that the tested commit is still current', async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(runs({ ...run, head_branch: 'test' }, { ...run, event: 'pull_request' }, { ...run, head_sha: 'b'.repeat(40) }))
    .mockResolvedValueOnce(runs({ ...run, status: 'in_progress', conclusion: null }))
    .mockResolvedValueOnce(runs(run))
    .mockResolvedValueOnce(Response.json({ sha }))
  await checkProduction(env, request, wait)
  expect(request.mock.calls[0][0]).toContain('/actions/workflows/ci.yml/runs?')
  expect(request.mock.calls[3][0]).toContain('/commits/main')
})

it.each(['failure', 'cancelled', 'timed_out', 'skipped'])('stops the build when the result is %s', async conclusion => {
  const request = vi.fn(async () => runs({ ...run, conclusion }))
  await expect(checkProduction(env, request, wait)).rejects.toThrow(conclusion)
  expect(request).toHaveBeenCalledTimes(1)
})

it('never deploys a previous head over a more recent push', async () => {
  const request = vi.fn().mockResolvedValueOnce(runs(run)).mockResolvedValueOnce(Response.json({ sha: 'b'.repeat(40) }))
  await expect(checkProduction(env, request, wait)).rejects.toThrow(/otro commit/)
})

it('blocks missing runs and unavailable GitHub results after bounded retries', async () => {
  await expect(checkProduction(env, async () => runs(), wait)).rejects.toThrow(/verificar/)
  await expect(checkProduction(env, async () => new Response(null, { status: 503 }), wait)).rejects.toThrow(/verificar/)
})

it.each(Object.keys(env).filter(key => key !== 'CF_PAGES'))('blocks production with missing %s', async key => {
  await expect(checkProduction({ ...env, [key]: '' }, vi.fn(), wait)).rejects.toThrow(key)
})
