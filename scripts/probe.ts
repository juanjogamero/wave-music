import { audius, resolve } from '../api/providers.ts'
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
const query = process.argv[2] || 'Ronnie Stelly'
const tracks = await audius.search(query, 0)
const track = tracks.find((t) => t.ref === (process.argv[3] || 'ZRRBr6'))
if (!track) throw Error('La búsqueda no devolvió la referencia')
const data = await resolve(track, [])
const browser = await chromium.launch({
  proxy:
    process.env.QA_PROXY === '1'
      ? { server: (process.env.HTTPS_PROXY || process.env.https_proxy)!, bypass: '127.0.0.1,localhost' }
      : undefined,
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--autoplay-policy=no-user-gesture-required'],
})
const page = await browser.newPage({ ignoreHTTPSErrors: process.env.QA_PROXY === '1' })
const report: any = {
  qaProxy: process.env.QA_PROXY === '1',
  at: new Date(),
  query,
  ref: track.ref,
  artist: track.artist,
  title: track.title,
  duration: track.seconds,
  searchHits: tracks.length,
  access: data.status,
  browser: browser.version(),
  attempts: [],
  ads: null,
  territoryES: null,
}
for (const [i, url] of data.urls.entries()) {
  const play = (await page.evaluate(
    async ({ url, seconds }) =>
      new Promise((resolve) => {
        const a = new Audio(),
          start = performance.now()
        let ms: number | null = null,
          stalls = 0
        const done = (status: string) => {
          resolve({ status, startMs: ms, seconds: a.currentTime, duration: a.duration, stalls })
          a.pause()
        }
        a.onplaying = () => {
          ms ??= Math.round(performance.now() - start)
        }
        a.onstalled = () => stalls++
        a.onended = () => done(Math.abs(a.duration - seconds) < 2 ? 'complete' : 'duration-mismatch')
        a.onerror = () => done('error ' + a.error?.code)
        setTimeout(() => done('timeout'), (seconds + 55) * 1000)
        a.src = url
        a.play().catch((e) => done(e.name))
      }),
    { url, seconds: track.seconds },
  )) as any
  report.attempts.push({ route: i, ...play })
  if (play.status === 'complete') break
}
console.log(report)
writeFileSync('reports/playback.json', JSON.stringify(report, null, 2))
await browser.close()
if (!report.attempts.some((x: any) => x.status === 'complete')) process.exitCode = 1
