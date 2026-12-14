import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAudius, metrics } from '../../src/audius.ts'

afterEach(() => {
  vi.unstubAllGlobals()
  delete metrics.Audius
})
describe('catálogo de perfiles Audius', () => {
  it('complementa la búsqueda global con un perfil exacto y sus pistas', async () => {
    const user = { id: 'QAprofile', name: 'Artista Catalogo QA', is_verified: true }
    const song = {
      id: 'QAsong', user, title: 'Tema de prueba', duration: 180,
      is_stream_gated: false, access: { stream: true }, permalink: '/qa/song',
    }
    const fetcher = vi.fn(async (value: string) => {
      const url = new URL(value)
      const data = url.pathname.endsWith('/search/full') ? { tracks: [], users: [], albums: [], playlists: [] }
        : url.pathname.endsWith('/users/search') ? [user]
        : url.pathname.endsWith('/users/QAprofile/tracks') ? [song] : []
      return new Response(JSON.stringify({ data }), { status: 200 })
    })
    vi.stubGlobal('fetch', fetcher)
    const { fullSearch, artistTracks } = createAudius((ns, id) => ns + '-' + id, () => ({}))
    const result = await fullSearch(user.name, 0)
    expect(result.artists.map((a) => a.id)).toEqual([user.id])
    expect(result.tracks.map((t) => t.id)).toEqual(['a-QAsong'])
    expect(result.tracks[0].free).toBe(true)
    await artistTracks(user.id, 24)
    expect(fetcher.mock.calls.some(([value]) => new URL(value).searchParams.get('offset') === '24')).toBe(true)
  })
})
