import { setTimeout as sleep } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

const repo = 'https://api.github.com/repos/alexrilo/AD-Naya'

async function getJson(request, path) {
  const response = await request(repo + path, {
    headers: { 'User-Agent': 'ad-naya-pages', Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error('GitHub HTTP ' + response.status)
  return response.json()
}

// Pages starts a build in parallel with Actions. Only a successful push run
// for the exact production commit can release it, never a PR or preview.
export async function checkProduction(env, request = fetch, wait = sleep) {
  if (env.CF_PAGES !== '1') return
  if (!env.CF_PAGES_BRANCH) throw new Error('Falta CF_PAGES_BRANCH')
  if (env.CF_PAGES_BRANCH !== 'main') return

  const sha = env.CF_PAGES_COMMIT_SHA
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('CF_PAGES_COMMIT_SHA incorrecto')
  if (!env.VITE_SUPABASE_URL?.startsWith('https://')) throw new Error('Revisa VITE_SUPABASE_URL')
  if (!env.VITE_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')) {
    throw new Error('Revisa VITE_SUPABASE_PUBLISHABLE_KEY')
  }

  const path = '/actions/workflows/ci.yml/runs?branch=main&event=push&head_sha=' + sha
  console.log('Esperando a GitHub Actions para ' + sha)
  for (let attempt = 0; attempt < 20; attempt++) {
    if (attempt) await wait(30_000)
    let runs
    try {
      runs = (await getJson(request, path)).workflow_runs
    } catch (error) {
      console.warn('Consulta de CI pendiente:', error.message)
      continue
    }
    const run = runs.find(r => r.head_sha === sha && r.head_branch === 'main' && r.event === 'push')
    if (run?.status !== 'completed') continue
    if (run.conclusion !== 'success') throw new Error('CI: ' + run.conclusion)
    const head = await getJson(request, '/commits/main')
    if (head.sha !== sha) throw new Error('La rama main ya apunta a otro commit.')
    console.log('CI superada. Se puede publicar ' + sha)
    return
  }
  throw new Error('No se pudo verificar la CI. Revisa GitHub Actions y reintenta el despliegue.')
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await checkProduction(process.env)
}
