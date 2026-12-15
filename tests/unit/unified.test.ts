import { it, expect } from 'vitest'
import { audioResults, asksVersion } from '../../src/unified.ts'
import type { Track } from '../../src/model.ts'
const t = {
  artist: 'Artista QA',
  title: 'Tema',
  version: 'as-listed',
  seconds: 120,
  id: '1',
  free: true,
  status: 'detected',
  isrc: 'QA',
} as Track
it('filtra intromisiones y versiones de terceros en búsquedas de artista', () => {
  const rows = [
    { ...t, artist: 'DJ', title: 'JC Reyes - Coronamos - Hype Intro' },
    { ...t, id: '2', artist: 'alexamreyes3', title: 'door closing' },
    { ...t, id: '3', artist: 'Otro', title: 'JC Reyes' },
  ]
  expect(audioResults(rows, 'jc reyes', false, true)).toEqual([])
  // Activar versiones no desactiva la identidad del artista solicitado.
  expect(audioResults(rows, 'jc reyes', true, true)).toEqual([])
  // Una búsqueda libre sí puede incluir canciones que mencionen ese nombre.
  expect(audioResults(rows, 'jc reyes', true, false).map((x) => x.id)).toEqual(['3', '1'])
  expect(asksVersion('Tema Remix')).toBe(true)
})
it('combina, conserva versiones distintas y descarta filas sin permiso', () => {
  const hits = audioResults(
    [
      t,
      { ...t, id: '2', source: 'Archive' },
      { ...t, id: '3', seconds: 135 },
      { ...t, id: '4', free: false },
      { ...t, id: '5', status: 'unavailable' },
      { ...t, id: '6', version: 'remix' },
    ],
    'Ártista QA',
    false,
  )
  expect(hits.map((x) => x.id)).toEqual(['1', '3'])
})
