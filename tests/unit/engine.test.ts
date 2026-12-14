import { it, expect, vi, afterEach } from 'vitest'
import { equivalent, norm } from '../../src/identity.ts'
import { eligible, resolve, remote, metrics } from '../../api/providers.ts'
import { parse, filter, affinity } from '../../src/discover.ts'
import { analyze, compatible } from '../../src/dsp.ts'
import type { Track, State } from '../../src/model.ts'
import { readFileSync } from 'node:fs'
const song = {
  id: 'a',
  source: 'Audius',
  artist: 'Grupo',
  title: 'Tema',
  version: 'mix',
  isrc: 'ESA001122330',
  seconds: 120,
  free: true,
  status: 'detected',
  year: 2013,
  genre: 'Techno',
  bpm: 142,
} as Track
const allow = {
  access: { stream: true },
  is_stream_gated: false,
  is_available: true,
  is_streamable: true,
}
afterEach(() => vi.unstubAllGlobals())
it('normaliza mayúsculas y tildes', () => expect(norm('  TÍTI  Me preguntó!')).toBe('titi me pregunto'))
it.each([
  { access: { stream: false } },
  { is_stream_gated: true },
  { is_available: false },
  { is_streamable: false },
  { is_unlisted: true },
  { is_delete: true },
  { stream_conditions: { token: 1 } },
])('bloquea accesos incompatibles %o', (fields) => {
  expect(eligible({ ...allow, ...fields })).toBe(false)
})
it('retiene grabaciones en revisión aunque la API dé permiso', async () => {
  expect((await resolve({ ...song, ref: 'A921v' }, [])).status).toBe('unavailable')
})
it('acepta pista pública sin condición', () => expect(eligible(allow)).toBe(true))
it('no trata los metadatos como audio', async () => {
  expect((await resolve({ ...song, source: 'MusicBrainz', free: false }, [])).status).toBe('unavailable')
})
it.each([
  { version: 'live' },
  { isrc: undefined },
  { artist: 'otro' },
  { title: 'Tema remix' },
  { seconds: 124 },
])('impide sustituir con %o', (d) => expect(equivalent(song, { ...song, ...d })).toBe(false))
it('prueba una fuente compatible tras un fallo, solo en una prueba aislada', async () => {
  const b = { ...song, id: 'b', source: 'SoundCloud' } as Track
  const r = await resolve(
    song,
    [b],
    [
      {
        name: 'Audius',
        resolve: async () => {
          throw Error()
        },
      },
      { name: 'SoundCloud', resolve: async () => ['test:transport'] },
    ],
  )
  expect(r.source).toBe('SoundCloud')
})
it('agrupa solicitudes idénticas y abre el circuito ante un 429', async () => {
  const f = vi.fn(async () => new Response('', { status: 429 }))
  vi.stubGlobal('fetch', f)
  await Promise.allSettled([remote('Test', 'test:one'), remote('Test', 'test:one')])
  expect(f).toHaveBeenCalledTimes(1)
  expect(metrics.Test.until).toBeGreaterThan(Date.now())
  await expect(remote('Test', 'test:two')).rejects.toThrow('pausa')
})
it('aplica reglas por década y ritmo', () => {
  expect(parse('Reggaetón de 2010 a 2018')).toMatchObject({ from: 2010, to: 2018, genre: 'reggaeton' })
  const xs = filter([song, { ...song, bpm: 140 }], parse('Techno de más de 140 BPM'), {
    plays: [],
  } as unknown as State)
  expect(xs.length).toBe(1)
})
it('no calcula afinidad sin favoritos compartidos', () =>
  expect(affinity({ likes: [], tracks: [] } as unknown as State, { id: '', name: '' })).toBeNull())
it('detecta el pulso temporal de una señal generada a 120 BPM', () => {
  const data = new Float32Array(48000 * 6)
  for (let i = 0; i < data.length; i += 24000) data.fill(0.8, i, i + 300)
  expect(analyze(data, 48000).bpm).toBe(120)
})
it('distingue tonos próximos en Camelot', () => {
  expect(compatible('1A', '12A')).toBe(true)
  expect(compatible('2B', '7A')).toBe(false)
})
it('incluye 500 referencias únicas y resultados emparejados', () => {
  const rows = JSON.parse(readFileSync('tests/references.json', 'utf8')),
    results = readFileSync('reports/coverage.jsonl', 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
  expect(new Set(rows.map((x: Track) => x.artist + '|' + x.title)).size).toBe(500)
  expect(new Set(results.map((x) => x.n)).size).toBe(500)
  for (const x of results) expect(x.title).toBe(rows[x.n].title)
})
