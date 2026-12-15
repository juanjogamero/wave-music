import { describe, expect, it } from 'vitest'
import { audioResults, nameMatches, searchMatches } from '../../src/unified.ts'
import type { Track } from '../../src/model.ts'

const track = (id: string, artist: string, title: string, extra: Partial<Track> = {}): Track => ({
  id, ref: id, artistId: artist, artist, title, source: 'Audius',
  genre: 'Latin', seconds: 180, date: '', year: 0, version: 'as-listed',
  status: 'detected', territory: 'Sin verificar', free: true, link: '',
  ...extra,
})

describe('relevancia del catálogo', () => {
  it('no confunde Yan Block con Kenyan, Yang, blockchain o Block Party', () => {
    const rows = [
      track('1', 'Yaga', 'Block Party feat. Daddy Yankee'),
      track('2', 'DeFi Radio', 'Blockchain for Kenyan farmers'),
      track('3', 'BlockChannel', 'Interview with Andrew Yang', { genre: 'Podcasts' }),
      track('4', 'Yan Block', 'Tema de prueba'),
      track('5', 'Otro artista', 'Colaboración con Yan Block'),
    ]
    expect(audioResults(rows, 'yan block', true).map((t) => t.id)).toEqual(['4', '5'])
  })

  it('prioriza el artista exacto y no confunde palabras dentro de otras', () => {
    expect(nameMatches('Estopa', 'estopa')).toBe(true)
    expect(nameMatches('Estopaman2', 'estopa')).toBe(false)
    expect(nameMatches('Estela', 'estopa')).toBe(false)
    expect(nameMatches('JCReyes', 'jc reyes')).toBe(true)
    expect(nameMatches('JC Reyes & otro', 'jc reyes')).toBe(true)
    expect(searchMatches('canción artista', ['Artista', 'Canción'])).toBe(true)
  })

  it('respeta acceso, duración y la opción de versiones', () => {
    const rows = [
      track('a', 'JC Reyes', 'Tema', { free: false }),
      track('b', 'JC Reyes', 'Tema', { status: 'unavailable' }),
      track('c', 'JC Reyes', 'Tema remix', { version: 'remix' }),
      track('d', 'JC Reyes', 'Tema'),
      track('e', 'JC Reyes', 'Otro', { seconds: 0 }),
    ]
    expect(audioResults(rows, 'jc reyes', false, true).map((t) => t.id)).toEqual(['d'])
    expect(audioResults(rows, 'jc reyes', true).map((t) => t.id)).toEqual(['d', 'c'])
  })

  it('no introduce podcasts al buscar música aunque tengan el nombre exacto', () => {
    const rows = [
      track('p', 'Estopa', 'Entrevista', { genre: 'Podcasts' }),
      track('m', 'Estopa', 'Canción'),
    ]
    expect(audioResults(rows, 'Estopa', false).map((t) => t.id)).toEqual(['m'])
  })

  it('una consulta de artista conocido excluye menciones y remixes de otros autores incluso con versiones activadas', () => {
    const rows = [track('x', 'Otro artista', 'Yan Block remix'), track('y', 'Yang', 'Block Party'), track('z', 'Yan Block', 'Tema de prueba')]
    expect(audioResults(rows, 'Yan Block', true, true).map(t => t.id)).toEqual(['z'])
    expect(audioResults(rows.slice(0,2), 'Yan Block', true, true)).toEqual([])
  })

  it('conserva búsquedas por género y consultas con artista y canción', () => {
    const row = track('a', 'Artista', 'Canción', { genre: 'Latin' })
    expect(audioResults([row], 'latin', false)).toEqual([row])
    expect(audioResults([row], 'cancion artista', false)).toEqual([row])
  })
})
