import { appendFileSync, mkdirSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
const app = process.env.WAVE_FRONTEND,
  api = process.env.WAVE_HEALTH
if (!app || !api) throw Error('Indica WAVE_FRONTEND y WAVE_HEALTH')
mkdirSync('.data', { recursive: true })
async function ping(url: string, web: boolean) {
  const t = performance.now()
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10000), cache: 'no-store' })
    const ok =
      res.ok &&
      (web ? (await res.text()).includes('WAVE Music') : ((await res.json()) as any).ok === true)
    return { ok, status: res.status, ms: Math.round(performance.now() - t) }
  } catch {
    return { ok: false, ms: Math.round(performance.now() - t) }
  }
}
const end = Date.now() + 30 * 86400000
do {
  const at = new Date(),
    [frontend, backend] = await Promise.all([ping(app, true), ping(api, false)])
  const report = { at, frontend, backend, audio: null }
  appendFileSync('.data/monitor.jsonl', JSON.stringify(report) + '\n', { mode: 0o600 })
  if (!frontend.ok || !backend.ok) console.error(JSON.stringify(report))
  if (process.argv.includes('--once')) break
  await wait(Math.max(0, 60000 - (Date.now() - at.getTime())))
} while (Date.now() < end)
