import { describe, expect, it } from 'vitest'
import { makeYtdlpSearch, mapEntry, parseTitle } from '../../api/ytdlp-search.ts'

const entry = (o: Record<string, unknown> = {}) => ({
  id: 'abcdefghijk', title: 'Quevedo: Bzrp Music Sessions, Vol. 52', channel: 'Bizarrap', channel_id: 'UC' + 'a'.repeat(22),
  duration: 205, thumbnails: [{ url: 'https://i.ytimg.com/a.jpg' }], ...o,
})

describe('yt-dlp personal', () => {
  it('usa el nombre del canal Topic como artista', () => {
    expect(parseTitle('Quevedo - Topic', 'Punto G')).toMatchObject({ artist: 'Quevedo', title: 'Punto G', topic: true })
  })
  it('separa Artista - Título cuando el canal no es Topic', () => {
    expect(parseTitle('JC Reyes', 'JC Reyes - Sin ti (Video Oficial)')).toMatchObject({ artist: 'JC Reyes', title: 'Sin ti' })
  })
  it('descarta directos, cortos y vídeos muy largos', () => {
    expect(mapEntry(entry({ duration: 20 }))).toBeUndefined()
    expect(mapEntry(entry({ duration: 4000 }))).toBeUndefined()
    expect(mapEntry(entry({ live_status: 'is_live' }))).toBeUndefined()
    expect(mapEntry(entry({ id: 'corto' }))).toBeUndefined()
  })
  it('busca y resuelve sin tocar la red', async () => {
    const calls: string[][] = []
    const exec = (async (_bin: string, args: string[]) => {
      calls.push(args)
      return { stdout: args.includes('--no-playlist') ? JSON.stringify({ url: 'https://rr1.googlevideo.com/audio', http_headers: { 'User-Agent': 'UA' } }) : JSON.stringify(entry()) + '\nno-json\n', stderr: '' }
    }) as never
    const yt = makeYtdlpSearch(exec)
    const found = await yt.adapter.search('quevedo', 0)
    expect(found.tracks).toHaveLength(1)
    expect(found.tracks[0]).toMatchObject({ source: 'YouTube', ref: 'abcdefghijk', free: true, status: 'detected' })
    expect(calls[0]).toContain('ytsearch24:quevedo')
    expect(await yt.playback.resolve(found.tracks[0])).toEqual(['https://rr1.googlevideo.com/audio'])
    // Segunda resolución: sale de la caché en memoria, sin lanzar otro proceso.
    await yt.playback.resolve(found.tracks[0])
    expect(calls.filter((a) => a.includes('--no-playlist'))).toHaveLength(1)
  })
  it('no resuelve pistas de otra fuente ni referencias inválidas', async () => {
    const yt = makeYtdlpSearch((async () => ({ stdout: JSON.stringify({ url: 'https://x' }), stderr: '' })) as never)
    const t = mapEntry(entry())!
    expect(await yt.playback.resolve({ ...t, source: 'Audius' })).toEqual([])
    expect(await yt.playback.resolve({ ...t, ref: '../etc/passwd' })).toEqual([])
  })
  describe('modo VPS (proxy firmado)', () => {
    const json = JSON.stringify({ url: 'https://rr1.googlevideo.com/audio', http_headers: { 'User-Agent': 'UA' } })
    const exec = (async () => ({ stdout: json, stderr: '' })) as never
    const track = () => mapEntry(entry())!
    it('devuelve una URL firmada de la API y no la de YouTube', async () => {
      process.env.WAVE_PUBLIC_API_URL = 'https://api.ejemplo.es/api/'
      try {
        const yt = makeYtdlpSearch(exec)
        const [url] = await yt.playback.resolve(track())
        const u = new URL(url)
        expect(u.origin + u.pathname).toBe('https://api.ejemplo.es/api/ytdlp/audio/abcdefghijk')
        expect(yt.verify('abcdefghijk', Number(u.searchParams.get('exp')), u.searchParams.get('sig')!)).toBe(true)
        // Ni otra pista, ni otra firma, ni una caducidad manipulada.
        expect(yt.verify('zzzzzzzzzzz', Number(u.searchParams.get('exp')), u.searchParams.get('sig')!)).toBe(false)
        expect(yt.verify('abcdefghijk', Number(u.searchParams.get('exp')) + 1000, u.searchParams.get('sig')!)).toBe(false)
        expect(yt.verify('abcdefghijk', Number(u.searchParams.get('exp')), 'a'.repeat(64))).toBe(false)
      } finally {
        delete process.env.WAVE_PUBLIC_API_URL
      }
    })
    it('rechaza firmas caducadas', async () => {
      process.env.WAVE_PUBLIC_API_URL = 'https://api.ejemplo.es/api'
      try {
        let t = 1_000_000
        const yt = makeYtdlpSearch(exec, () => t)
        const u = new URL((await yt.playback.resolve(track()))[0])
        t += 4 * 3600000
        expect(yt.verify('abcdefghijk', Number(u.searchParams.get('exp')), u.searchParams.get('sig')!)).toBe(false)
      } finally {
        delete process.env.WAVE_PUBLIC_API_URL
      }
    })
    it('retransmite el audio con Range y reintenta una vez si la URL caduca', async () => {
      const seen: { url: string; range?: string }[] = []
      const fetcher = (async (url: string, init: RequestInit) => {
        seen.push({ url, range: (init.headers as Record<string, string>).Range })
        return seen.length === 1
          ? new Response(null, { status: 403 })
          : new Response('audio', { status: 206, headers: { 'content-type': 'audio/mp4', 'content-range': 'bytes 0-4/5' } })
      }) as never
      const headers: Record<string, string> = {}
      const chunks: Buffer[] = []
      const { Writable } = await import('node:stream')
      const res = Object.assign(new Writable({ write(c, _e, cb) { chunks.push(Buffer.from(c)); cb() } }), {
        statusCode: 0, setHeader: (k: string, v: string) => { headers[k.toLowerCase()] = v },
      })
      const yt = makeYtdlpSearch(exec, undefined, fetcher)
      expect(await yt.pipe('abcdefghijk', 'bytes=0-4', res as never)).toBe(true)
      await new Promise((r) => res.on('finish', r))
      expect(seen).toHaveLength(2)
      expect(seen[1].range).toBe('bytes=0-4')
      expect(res.statusCode).toBe(206)
      expect(headers['cross-origin-resource-policy']).toBe('cross-origin')
      expect(Buffer.concat(chunks).toString()).toBe('audio')
    })
    it('ignora rangos mal formados', async () => {
      const seen: (string | undefined)[] = []
      const fetcher = (async (_u: string, init: RequestInit) => {
        seen.push((init.headers as Record<string, string>).Range)
        return new Response('x', { status: 200 })
      }) as never
      const { Writable } = await import('node:stream')
      const res = Object.assign(new Writable({ write(_c, _e, cb) { cb() } }), { statusCode: 0, setHeader() {} })
      await makeYtdlpSearch(exec, undefined, fetcher).pipe('abcdefghijk', 'bytes=0-1,5-9; x', res as never)
      expect(seen).toEqual([undefined])
    })
  })
})

describe('coincidencia para pistas de iTunes', () => {
  const apple = { ...mapEntry(entry({ id: 'zzzzzzzzzzz' }))!, source: 'iTunes' as const, ref: '1700', id: 'it1', artist: 'Quevedo', title: 'Punto G', seconds: 205 }
  const make = (rows: unknown[]) => makeYtdlpSearch((async (_b: string, args: string[]) => ({
    stdout: args.includes('--no-playlist') ? JSON.stringify({ url: 'https://rr1.googlevideo.com/x' }) : rows.map((r) => JSON.stringify(r)).join('\n'), stderr: '',
  })) as never)
  it('elige el vídeo con mismo título, artista y duración parecida', async () => {
    const yt = make([
      entry({ id: 'aaaaaaaaaaa', title: 'Punto G (Letra)', channel: 'Fans', duration: 330 }),
      entry({ id: 'bbbbbbbbbbb', title: 'Punto G', channel: 'Quevedo - Topic', duration: 206 }),
    ])
    expect(await yt.forTrack(apple)).toEqual(['https://rr1.googlevideo.com/x'])
  })
  it('devuelve los vídeos candidatos para el reproductor oficial, sin extraer audio', async () => {
    const calls: string[][] = []
    const yt = makeYtdlpSearch((async (_b: string, args: string[]) => {
      calls.push(args)
      return { stdout: [
        entry({ id: 'aaaaaaaaaaa', title: 'Punto G (Letra)', channel: 'Fans', duration: 330 }),
        entry({ id: 'bbbbbbbbbbb', title: 'Punto G', channel: 'Quevedo - Topic', duration: 206 }),
        entry({ id: 'ccccccccccc', title: 'Punto G', channel: 'Quevedo', duration: 203 }),
      ].map((r) => JSON.stringify(r)).join('\n'), stderr: '' }
    }) as never)
    expect(await yt.embedFor(apple)).toEqual(['bbbbbbbbbbb', 'ccccccccccc'])
    expect(calls.every((a) => a.includes('--flat-playlist') && !a.includes('--no-playlist'))).toBe(true)
  })
  it('para el reproductor oficial acepta una duración distinta si el título y el artista coinciden', async () => {
    const yt = make([
      entry({ id: 'aaaaaaaaaaa', title: 'Otra canción', channel: 'Quevedo - Topic', duration: 205 }),
      entry({ id: 'bbbbbbbbbbb', title: 'Quevedo - Punto G (Video Oficial)', channel: 'Quevedo', duration: 228 }),
    ])
    expect(await yt.forTrack(apple)).toEqual([])
    expect(await yt.embedFor(apple)).toEqual(['bbbbbbbbbbb'])
  })
  it('una pista de YouTube recibe vídeos alternativos por si el sello bloquea la inserción', async () => {
    const own = { ...mapEntry(entry({ id: 'aaaaaaaaaaa', title: 'Punto G', channel: 'Quevedo', duration: 205 }))!, artist: 'Quevedo', title: 'Punto G', seconds: 205 }
    const yt = make([
      entry({ id: 'aaaaaaaaaaa', title: 'Punto G', channel: 'Quevedo', duration: 205 }),
      entry({ id: 'bbbbbbbbbbb', title: 'Quevedo - Punto G (Letra)', channel: 'Letras', duration: 210 }),
    ])
    expect(await yt.embedFor(own)).toEqual(['aaaaaaaaaaa', 'bbbbbbbbbbb'])
  })
  it('sin coincidencia clara no devuelve audio', async () => {
    const yt = make([entry({ id: 'aaaaaaaaaaa', title: 'Otra canción', channel: 'Quevedo - Topic', duration: 205 })])
    expect(await yt.forTrack(apple)).toEqual([])
  })
})
