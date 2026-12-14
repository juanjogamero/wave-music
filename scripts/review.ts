import { readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { remote, eligible } from '../api/providers.ts'
const rows = readFileSync('reports/coverage.jsonl', 'utf8')
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l))
const review = []
for (const row of rows) {
  for (const candidate of row.literal || []) {
    const path = 'https://api.audius.co/v1/tracks/' + candidate.id
    try {
      const { data: x } = await remote('Audius', path)
      await delay(1050)
      const { data: a } = await remote('Audius', path + '/access-info')
      review.push({
        n: row.n,
        title: x.title,
        artist: x.user.name,
        handle: x.user.handle,
        verified: x.user.is_verified,
        isrc: x.isrc,
        source: 'https://audius.co' + x.permalink,
        duration: x.duration,
        access: eligible(x) && eligible(a),
        license: x.license,
        date: new Date(),
      })
    } catch {
      review.push({ n: row.n, status: 'error' })
    }
    await delay(1100)
  }
}
writeFileSync('reports/candidates.json', JSON.stringify(review, null, 2))
console.log(review)
