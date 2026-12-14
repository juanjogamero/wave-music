import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { videoId, selectVideos, parseIndex, variant } from '../../src/youtube.ts'
const index = JSON.parse(readFileSync('public/youtube.json', 'utf8'))
const rows = parseIndex({ ...index, updated: Date.now() / 1000 })
it('JC Reyes aparece por canal y por título sin depender de Audius', () => {
  const matches = selectVideos(rows, 'jc reyes')
  expect(matches.length).toBeGreaterThan(2)
  expect(matches[0].channelId).toBe('UCca7FqUEssNMZueJT8Jn4KA')
  expect(variant(matches[0])).toBe(false)
  expect(selectVideos(rows, 'jc reyes jaque mate').some((x) => x.id === 'IsaBrMthhLI')).toBe(true)
  expect(selectVideos(rows, 'J.C. Reyes')[0].id).toBe(matches[0].id)
})
it('solo acepta IDs válidos en dominios de YouTube', () => {
  for (const url of [
    'https://music.youtube.com/watch?v=IsaBrMthhLI&si=1',
    'https://youtu.be/IsaBrMthhLI',
    'https://www.youtube.com/shorts/IsaBrMthhLI',
  ])
    expect(videoId(url)).toBe('IsaBrMthhLI')
  for (const url of [
    'https://youtube.com.bad.test/watch?v=IsaBrMthhLI',
    'http://youtube.com/watch?v=IsaBrMthhLI',
    'https://youtube.com/watch?v=../x',
  ])
    expect(videoId(url)).toBeUndefined()
})
it('excluye índices obsoletos y vídeos manipulados', () => {
  expect(() => parseIndex({ ...index, updated: 0 })).toThrow()
  expect(parseIndex({ updated: Date.now() / 1000, items: [{ ...rows[0], id: '../test' }] })).toEqual([])
})
