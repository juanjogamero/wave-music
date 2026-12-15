import { afterEach, describe, expect, it, vi } from 'vitest'
import { itunes, mapSong, previewHost } from '../../api/itunes.ts'

const song = (o: Record<string, unknown> = {}) => ({
  wrapperType: 'track', kind: 'song', trackId: 1700, trackName: 'Punto G', artistName: 'Quevedo', artistId: 99,
  collectionName: 'Donde Quiero Estar', trackTimeMillis: 197000, releaseDate: '2022-09-14T07:00:00Z',
  primaryGenreName: 'Hip-Hop/Rap', trackExplicitness: 'notExplicit',
  previewUrl: 'https://audio-ssl.itunes.apple.com/p.m4a', artworkUrl100: 'https://is1-ssl.mzstatic.com/a/100x100bb.jpg',
  trackViewUrl: 'https://music.apple.com/es/album/x', ...o,
})
const reply = (results: unknown[]) => ({ ok: true, status: 200, json: async () => ({ results }) }) as Response
afterEach(() => vi.unstubAllGlobals())

describe('iTunes', () => {
  it('mapea una canción con preescucha reproducible', () => {
    expect(mapSong(song())).toMatchObject({
      source: 'iTunes', ref: '1700', artist: 'Quevedo', title: 'Punto G', seconds: 197, year: 2022,
      free: true, status: 'playable', preview: true, explicit: false,
      cover: 'https://is1-ssl.mzstatic.com/a/600x600bb.jpg',
    })
  })
  it('sin preescucha válida queda como ficha', () => {
    expect(mapSong(song({ previewUrl: 'https://evil.example/p.m4a' }))).toMatchObject({ free: false, status: 'detected' })
    expect(mapSong(song({ previewUrl: undefined }))).toMatchObject({ free: false })
    expect(mapSong({ wrapperType: 'artist' })).toBeUndefined()
  })
  it('solo acepta audio de dominios de Apple', () => {
    expect(previewHost('https://audio-ssl.itunes.apple.com/a.m4a')).toBe(true)
    expect(previewHost('https://a1.mzstatic.com/a.m4a')).toBe(true)
    expect(previewHost('http://audio-ssl.itunes.apple.com/a.m4a')).toBe(false)
    expect(previewHost('https://itunes.apple.com.evil.example/a')).toBe(false)
  })
  it('busca canciones, artistas y álbumes', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const u = new URL(url)
      const e = u.searchParams.get('entity')
      return reply(e === 'song' ? [song({ collectionId: 5, collectionName: 'Buenas Noches' })] : e === 'musicArtist' ? [{ wrapperType: 'artist', artistId: 99, artistName: 'Quevedo' }]
        : [])
    }))
    const r = await itunes.adapter.search('quevedo-test', 0)
    expect(r.tracks[0].title).toBe('Punto G')
    expect(r.artists).toEqual([{ id: '99', name: 'Quevedo', source: 'iTunes' }])
    expect(r.releases?.[0]).toMatchObject({ id: '5', name: 'Buenas Noches', album: true })
    expect(r.partial).toBe(false)
  })
  it('resuelve la preescucha por lookup y rechaza otras fuentes', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => reply([song()])))
    const t = mapSong(song())!
    expect(await itunes.playback.resolve(t)).toEqual(['https://audio-ssl.itunes.apple.com/p.m4a'])
    expect(await itunes.playback.resolve({ ...t, source: 'Audius' })).toEqual([])
    expect(await itunes.playback.resolve({ ...t, ref: '../x' })).toEqual([])
  })
})
