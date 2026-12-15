import { it, expect } from 'vitest'
import { withoutYoutubeDuplicates } from '../../src/wave-catalog.ts'
import type { Track } from '../../src/model.ts'

const row = (source: string, artist: string, title: string, seconds: number, id: string) =>
  ({ id, source, artist, title, seconds, version: 'as-listed', free: true, status: 'detected' }) as unknown as Track

it('descarta la fila de YouTube que repite una canción de iTunes', () => {
  const rows = [
    row('iTunes', 'JC Reyes', 'Coronamos', 179, 'a'),
    row('YouTube', 'JC REYES', 'CORONAMOS', 178, 'b'),
    row('YouTube', 'JC REYES', 'Chula', 170, 'c'),
  ]
  expect(withoutYoutubeDuplicates(rows).map((t) => t.id)).toEqual(['a', 'c'])
})
it('conserva YouTube si la duración o la versión difieren', () => {
  const rows = [
    row('iTunes', 'Quevedo', 'Punto G', 205, 'a'),
    row('YouTube', 'Quevedo', 'Punto G', 260, 'b'),
    row('YouTube', 'Quevedo', 'Punto G (Remix)', 205, 'c'),
  ]
  expect(withoutYoutubeDuplicates(rows).map((t) => t.id)).toEqual(['a', 'b', 'c'])
})
it('no toca nada sin otros catálogos', () => {
  const rows = [row('YouTube', 'A', 'B', 100, 'a'), row('YouTube', 'A', 'B', 100, 'b')]
  expect(withoutYoutubeDuplicates(rows)).toHaveLength(2)
})
