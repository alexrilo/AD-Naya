import { useEffect, useState } from 'react'

const lifetime = 48 * 60 * 60 * 1000

// Only restore a draft against the version it was edited from.
export function useLocalDraft<T>(scope: string, revision: number | null, initial: T) {
  const key = 'naya:draft:v1:' + scope
  const [recovered] = useState<T | null>(() => {
    try {
      const item = JSON.parse(localStorage.getItem(key) ?? 'null')
      if (item && item.revision === revision && item.expires > Date.now()) return item.value as T
    } catch { /* Storage can be disabled by the browser. */ }
    return null
  })
  const [value, setValue] = useState(recovered ?? initial)
  const [failed, setFailed] = useState(false)

  function clear() {
    try { localStorage.removeItem(key) } catch { /* Local storage unavailable. */ }
  }

  useEffect(() => {
    try {
      if (value === initial) localStorage.removeItem(key)
      else localStorage.setItem(key, JSON.stringify({ revision, expires: Date.now() + lifetime, value }))
    } catch {
      if (!failed) queueMicrotask(() => setFailed(true))
      return
    }
    if (failed) queueMicrotask(() => setFailed(false))
  }, [failed, initial, key, revision, value])

  return { value, setValue, clear, recovered: recovered !== null, failed }
}
