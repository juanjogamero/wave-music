import { it, expect } from 'vitest'
import { musicCandidates } from '../../src/CatalogReview.tsx'
import type { Video } from '../../src/youtube.ts'
const base: Video = { id: '4wQoYtsjGbI', title: 'JC REYES - SI ME QUIERES', artist: 'JC Reyes', channel: 'JC REYES', channelId: 'UCca7FqUEssNMZueJT8Jn4KA', date: '2026-09-10' }
it('prioriza publicaciones musicales y oculta remixes, anuncios de novedades y duplicados', () => {
  const rows = [base, base, { ...base, id: 'CiO1c1loEW0', title: 'JC REYES - SI ME QUIERES REMIX' }, { ...base, id: 'IsaBrMthhLI', title: 'JC REYES - TEASER' }]
  expect(musicCandidates(rows, 'JC Reyes').map(x => x.id)).toEqual([base.id])
  expect(musicCandidates(rows, 'JC Reyes', true)).toHaveLength(2)
})
it('no presenta como ficha musical un enlace que no existe en el índice', () => {
  expect(musicCandidates([base], 'https://youtu.be/IsaBrMthhLI')).toEqual([])
})

it('incluye canciones antiguas con título simple cuando la API confirma categoría musical', () => {
  const song = { ...base, title: 'Coronamos', date: '2018-01-01', music: true }
  expect(musicCandidates([song], 'JC Reyes')).toEqual([song])
  expect(musicCandidates([{ ...song, music: false }], 'JC Reyes')).toEqual([])
})
