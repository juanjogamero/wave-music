import { readFileSync, appendFileSync, existsSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { norm } from '../src/identity.ts'
const src = JSON.parse(readFileSync('tests/references.json', 'utf8')) as {
  artist: string
  title: string
  stratum: string
}[]
const path = process.env.OUTPUT || 'reports/coverage.jsonl'
const done = new Set(
  existsSync(path)
    ? readFileSync(path, 'utf8')
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l).n)
    : [],
)
let cursor = 0,
  next = 0,
  paused = false
async function worker() {
  while (cursor < src.length && !paused) {
    const n = cursor++,
      ref = src[n]
    if (done.has(n)) continue
    const slot = Math.max(next, Date.now())
    next = slot + 1250
    await sleep(slot - Date.now())
    if (paused) return
    const q = ref.artist + ' ' + ref.title
    const t = performance.now()
    let result: any = {
      n,
      ...ref,
      at: new Date(),
      provider: 'Audius',
      verifiedRecording: null,
      complete: null,
      territoryES: null,
      ads: null,
      playMs: null,
      skips: null,
      mobile: null,
    }
    try {
      const res = await fetch(
        'https://api.audius.co/v1/tracks/search?' + new URLSearchParams({ query: q, limit: '10' }),
        { signal: AbortSignal.timeout(24000) },
      )
      result.http = res.status
      if (res.status === 429 || res.status === 401 || res.status === 403) {
        paused = true
        console.error('Detenido por límite o acceso', res.status)
        return
      }
      if (res.ok) {
        const { data } = (await res.json()) as any
        result.hits = data.length
        const exact = data.filter(
          (s: any) => norm(s.title) === norm(ref.title) && norm(s.user.name) === norm(ref.artist),
        )
        result.literal = exact.map((s: any) => ({
          id: s.id,
          streamFlag: s.access?.stream === true && s.is_streamable === true && !s.is_stream_gated,
          duration: s.duration,
          isrc: s.isrc,
        }))
      }
    } catch (e) {
      result.error = (e as Error).name
    }
    result.searchMs = Math.round(performance.now() - t)
    appendFileSync(path, JSON.stringify(result) + '\n')
    if (n % 50 === 0) console.log(n, result.http, result.hits)
  }
}
await Promise.all(Array.from({ length: 5 }, worker))
