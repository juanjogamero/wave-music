import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { Readable } from 'node:stream'
import type { ServerResponse } from 'node:http'
import type { Track } from '../src/model.ts'
import type { PlaybackProvider } from '../src/audius.ts'
import type { SearchAdapter } from '../src/wave-catalog.ts'
import { norm } from '../src/identity.ts'

/*
 * Adaptador PERSONAL de yt-dlp: busca en YouTube y resuelve el audio.
 * Decisión del propietario (diciembre de 2026): uso privado, solo él accede, bajo su responsabilidad.
 * Está APAGADO por defecto. Se activa con WAVE_YTDLP_SEARCH=1.
 * No se guarda audio en disco ni se persiste ninguna URL.
 *
 * Dos modos de reproducción:
 *  - Directo (sin WAVE_PUBLIC_API_URL): el navegador recibe la URL temporal de YouTube.
 *    Está ligada a la IP que la pidió, así que solo sirve si servidor y navegador comparten IP (local).
 *  - Proxy (con WAVE_PUBLIC_API_URL): la API del VPS retransmite el audio por /ytdlp/audio/:ref con
 *    una firma de corta duración. Es el modo para frontend en GitHub Pages y API en un VPS.
 */
const run = promisify(execFile)
const videoRe = /^[a-zA-Z0-9_-]{11}$/
const PAGE = 24
const MATCH = 10 // resultados que basta pedir para emparejar una pista con su vídeo
const EMBEDS = 5 // vídeos candidatos: algunos sellos bloquean la inserción
const TOKEN_TTL = 3 * 3600000
export const ytdlpSearchEnabled = () => process.env.WAVE_YTDLP_SEARCH === '1'
// Modo reproductor oficial: yt-dlp solo busca (--flat-playlist) y el navegador reproduce el vídeo con el
// IFrame de YouTube. No se extrae audio ni se retransmite nada, así que no depende de la IP del servidor.
export const youtubeEmbedEnabled = () => process.env.WAVE_YOUTUBE_EMBED === '1'

const bin = () => process.env.WAVE_YTDLP_BIN || 'yt-dlp'
// Argumentos extra del propietario para yt-dlp, p. ej. el runtime de JavaScript.
// Ejemplo: WAVE_YTDLP_ARGS="--js-runtimes node"
const extra = () => (process.env.WAVE_YTDLP_ARGS || '').split(/\s+/).filter(Boolean)
const base = () => ['--ignore-config', '--no-cache-dir', '--no-warnings', '--socket-timeout', '10', '--retries', '1', ...extra()]

const key = (ref: string) => createHash('sha256').update('y|' + ref).digest('hex').slice(0, 32)
const clean = (s: string) =>
  s
    .replace(/\s*[(\[](?:official|video oficial|videoclip|lyric|letra|audio oficial|visualizer)[^)\]]*[)\]]/gi, '')
    .replace(/\s+/g, ' ')
    .trim()

// Los canales "Artista - Topic" son el audio oficial autogenerado por YouTube Music.
export function parseTitle(channel: string, rawTitle: string) {
  const topic = /\s-\sTopic$/i.test(channel)
  const channelName = channel.replace(/\s-\sTopic$/i, '').replace(/VEVO$/i, '').trim()
  const title = clean(rawTitle)
  const split = title.match(/^(.{1,80}?)\s[-–—]\s(.{1,200})$/)
  if (!topic && split) return { artist: split[1].trim(), title: split[2].trim(), topic }
  return { artist: channelName || 'Desconocido', title, topic }
}

export function mapEntry(x: any): Track | undefined {
  const ref = x?.id
  const seconds = Math.round(Number(x?.duration) || 0)
  // Descarta directos, vídeos largos, cortos y entradas sin duración.
  if (!videoRe.test(ref) || seconds < 45 || seconds > 900 || x.live_status === 'is_live') return
  const { artist, title } = parseTitle(String(x.channel || x.uploader || ''), String(x.title || ''))
  if (!title) return
  const thumbs: { url?: string }[] = Array.isArray(x.thumbnails) ? x.thumbnails : []
  const art = thumbs.map((t) => t.url).filter((u): u is string => typeof u === 'string' && u.startsWith('https://')).at(-1)
  return {
    source: 'YouTube',
    id: key(ref),
    ref,
    artistId: String(x.channel_id || ''),
    artist,
    title,
    seconds,
    version: /\b(remix|bootleg|mashup|sped up|slowed|rework|live|en vivo|acoustic|acústico)\b/i.test(title) ? 'variant' : 'as-listed',
    genre: '',
    year: 0,
    date: '',
    link: 'https://www.youtube.com/watch?v=' + ref,
    status: 'detected',
    territory: 'ES',
    free: true,
    thumb: art,
    cover: art,
  }
}

type Direct = { url: string; headers: Record<string, string> }
const upstreamHeaders = ['content-type', 'content-length', 'content-range', 'accept-ranges']

export function makeYtdlpSearch(exec: typeof run = run, now = () => Date.now(), fetcher: typeof fetch = fetch) {
  let running = 0
  const secret = randomBytes(32) // Las firmas dejan de valer al reiniciar la API.
  const cache = new Map<string, { until: number; value: Track[] }>()
  const direct = new Map<string, { until: number; value: Direct }>()
  const gate = async <T>(job: () => Promise<T>) => {
    if (running >= 3) throw Error('yt-dlp ocupado')
    running++
    try {
      return await job()
    } finally {
      running--
    }
  }
  const remember = <T>(m: Map<string, { until: number; value: T }>, k: string, value: T, ttl: number) => {
    if (m.size >= 120) m.delete(m.keys().next().value!)
    m.set(k, { until: now() + ttl, value })
  }

  async function find(term: string, offset: number, size = PAGE): Promise<Track[]> {
    const key = term + '|' + offset + '|' + size
    const hit = cache.get(key)
    if (hit && hit.until > now()) return hit.value
    const want = Math.min(100, offset + size)
    const { stdout } = await gate(() =>
      exec(bin(), [...base(), '--flat-playlist', '--dump-json', `ytsearch${want}:${term}`], {
        shell: false, timeout: 30000, maxBuffer: 8 * 1024 * 1024,
        env: { ...process.env, LANG: 'C.UTF-8' },
      }),
    )
    const rows = stdout
      .split('\n')
      .filter(Boolean)
      .flatMap((line) => {
        try {
          const t = mapEntry(JSON.parse(line))
          return t ? [t] : []
        } catch {
          return []
        }
      })
      .slice(offset, offset + size)
    remember(cache, key, rows, 30 * 60000)
    return rows
  }

  // Pide a yt-dlp la URL temporal de audio y las cabeceras que YouTube espera con ella.
  async function source(ref: string, fresh = false): Promise<Direct | undefined> {
    if (!videoRe.test(ref)) return
    const hit = direct.get(ref)
    if (!fresh && hit && hit.until > now()) return hit.value
    const { stdout } = await gate(() =>
      exec(
        bin(),
        [...base(), '--no-playlist', '-f', 'bestaudio[ext=m4a]/bestaudio', '--dump-json', '--', 'https://www.youtube.com/watch?v=' + ref],
        { shell: false, timeout: 30000, maxBuffer: 4 * 1024 * 1024, env: { ...process.env, LANG: 'C.UTF-8' } },
      ),
    )
    const info = JSON.parse(stdout.trim().split('\n').at(-1) || '{}')
    if (typeof info.url !== 'string' || !info.url.startsWith('https://') || info.has_drm) return
    const headers: Record<string, string> = {}
    for (const k of ['User-Agent', 'Accept', 'Accept-Language'])
      if (typeof info.http_headers?.[k] === 'string') headers[k] = info.http_headers[k]
    const value = { url: info.url as string, headers }
    // Solo en memoria y unas horas como máximo, nunca en la base de datos.
    remember(direct, ref, value, 20 * 60000)
    return value
  }

  const sign = (ref: string, exp: number) => createHmac('sha256', secret).update(ref + '|' + exp).digest('hex')
  function verify(ref: string, exp: number, sig: string) {
    if (!videoRe.test(ref) || !Number.isFinite(exp) || exp < now() || exp > now() + TOKEN_TTL + 60000) return false
    const a = Buffer.from(sign(ref, exp)), b = Buffer.from(sig)
    return a.length === b.length && timingSafeEqual(a, b)
  }
  const publicUrl = (ref: string) => {
    const exp = now() + TOKEN_TTL
    return process.env.WAVE_PUBLIC_API_URL!.replace(/\/+$/, '') + '/ytdlp/audio/' + ref + '?exp=' + exp + '&sig=' + sign(ref, exp)
  }

  // Retransmite el audio de YouTube al navegador respetando Range (saltos y búsqueda en la pista).
  async function pipe(ref: string, range: string | undefined, res: ServerResponse) {
    for (const fresh of [false, true]) {
      const src = await source(ref, fresh)
      if (!src) break
      const ctl = new AbortController()
      res.on('close', () => ctl.abort())
      const headers: Record<string, string> = { ...src.headers }
      if (range && /^bytes=\d{0,12}-\d{0,12}$/.test(range)) headers.Range = range
      const up = await fetcher(src.url, { headers, signal: ctl.signal, redirect: 'follow' })
      if (up.status === 403 || up.status === 410) {
        // URL caducada o rechazada: se descarta y se pide una nueva una sola vez.
        direct.delete(ref)
        await up.body?.cancel()
        continue
      }
      if ((up.status !== 200 && up.status !== 206) || !up.body) break
      res.statusCode = up.status
      for (const h of upstreamHeaders) {
        const v = up.headers.get(h)
        if (v) res.setHeader(h, v)
      }
      // La API y el frontend viven en sitios distintos (VPS y GitHub Pages).
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
      res.setHeader('Cache-Control', 'private, max-age=0')
      Readable.fromWeb(up.body as never).on('error', () => res.destroy()).pipe(res)
      return true
    }
    return false
  }

  const adapter: SearchAdapter = {
    name: 'YouTube',
    async search(term, offset) {
      const tracks = await find(term, offset)
      const artists = [...new Map(tracks.map((t) => [t.artist.toLowerCase(), t])).values()]
        .filter((t) => t.artistId)
        .map((t) => ({ id: t.artistId, name: t.artist, source: 'YouTube' as const }))
      return { tracks, artists, more: tracks.length >= PAGE && offset + PAGE < 100 }
    },
  }

  const playback: PlaybackProvider = {
    name: 'YouTube',
    async resolve(t) {
      if (t.source !== 'YouTube' || !videoRe.test(t.ref)) return []
      const src = await source(t.ref)
      if (!src) return []
      return [process.env.WAVE_PUBLIC_API_URL ? publicUrl(t.ref) : src.url]
    },
  }
  // Para pistas de otro catálogo (iTunes): busca la grabación equivalente en YouTube.
  // Exige duración parecida y que coincidan título y artista. Si no hay coincidencia clara, no devuelve nada.
  const matched = new Map<string, { until: number; value: Track[] }>()
  async function candidates(t: Track): Promise<Track[]> {
    if (t.source === 'YouTube') return [t]
    const hit = matched.get(t.id)
    if (hit && hit.until > now()) return hit.value
    const words = (x: string) => norm(x).split(' ').filter((w) => w.length > 1)
    const title = words(t.title.replace(/\(.*?\)|\[.*?\]/g, ''))
    const artist = words(t.artist)
    const wantVariant = t.version === 'variant'
    const pool = (await find(t.artist + ' ' + t.title, 0, MATCH)).filter((c) => {
      const text = norm(c.artist + ' ' + c.title)
      return (!t.seconds || Math.abs(c.seconds - t.seconds) <= 4) &&
        title.every((w) => text.includes(w)) && artist.every((w) => text.includes(w)) &&
        (c.version === 'variant') === wantVariant
    })
    const found = pool.sort((a, b) => Math.abs(a.seconds - t.seconds) - Math.abs(b.seconds - t.seconds))
    remember(matched, t.id, found, 6 * 3600000)
    return found
  }
  async function forTrack(t: Track): Promise<string[]> {
    const [found] = await candidates(t)
    return found ? playback.resolve(found) : []
  }
  // IDs de vídeo para el reproductor oficial. Hasta cinco por si el titular bloquea la inserción de alguno.
  // Primero la coincidencia estricta (duración ±4 s). Si no hay, una más flexible: mismo título completo y el
  // artista principal, con la duración como criterio de orden en lugar de filtro.
  async function embedFor(t: Track): Promise<string[]> {
    const out = new Map<string, Track>()
    for (const c of await candidates(t)) out.set(c.ref, c)
    // Sin coincidencia estricta, o si la pista ya es de YouTube (sin alternativas): nivel flexible.
    if (!out.size || t.source === 'YouTube') {
      const words = (x: string) => norm(x).split(' ').filter((w) => w.length > 1)
      const title = words(t.title.replace(/\(.*?\)|\[.*?\]/g, ''))
      const lead = words(t.artist).slice(0, 1)
      const wantVariant = t.version === 'variant'
      const pool = (await find(t.artist + ' ' + t.title, 0, MATCH)).filter((c) => {
        const text = norm(c.artist + ' ' + c.title)
        return title.length > 0 && title.every((w) => text.includes(w)) && lead.every((w) => text.includes(w)) &&
          (c.version === 'variant') === wantVariant && (!t.seconds || Math.abs(c.seconds - t.seconds) <= 45)
      })
      for (const c of pool.sort((a, b) => Math.abs(a.seconds - t.seconds) - Math.abs(b.seconds - t.seconds)))
        if (!out.has(c.ref)) out.set(c.ref, c)
    }
    return [...out.keys()].filter((r) => videoRe.test(r)).slice(0, EMBEDS)
  }
  return { adapter, playback, verify, pipe, forTrack, embedFor }
}

let shared: ReturnType<typeof makeYtdlpSearch> | undefined
// Una única instancia compartida entre la API de búsqueda y la ruta de audio.
export const sharedYtdlp = () => (shared ??= makeYtdlpSearch())
