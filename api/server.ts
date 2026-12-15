import express from 'express'
import type { Request, Response, NextFunction } from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import { WebSocketServer } from 'ws'
import type { WebSocket } from 'ws'
import { z } from 'zod'
import { createServer } from 'node:http'
import { resolve as path } from 'node:path'
import { connect, saveTracks } from './db.ts'
import { auth, authenticate, hash, invite, email, ensure, Failure, tid, uuid } from './auth.ts'
import { action, state, stats } from './library.ts'
import { waveApi } from './wave-v1.ts'
import { sharedYtdlp, ytdlpSearchEnabled } from './ytdlp-search.ts'
import { audius, musicbrainz, resolve, youtube, fullSearch, getSet, artistTracks } from './providers.ts'
import {
  overview,
  settings,
  administer,
  incident,
  radar,
  pushKey,
  subscribe,
  backup,
  restore,
} from './ops.ts'
import type { Track } from '../src/model.ts'
const env = process.env,
  port = Number(env.PORT || 8787),
  host = env.HOST || '127.0.0.1'
const local = ['127.0.0.1', 'localhost', '::1'].includes(host)
const origins = (
  env.APP_ORIGIN ||
  'http://127.0.0.1:8787,http://localhost:8787,http://localhost:5173,http://127.0.0.1:5173'
)
  .split(',')
  .map((o) => new URL(o).origin)
if (!local || env.NODE_ENV === 'production')
  ensure(
    env.APP_ORIGIN && origins.every((x) => x.startsWith('https://')),
    'Se requieren orígenes HTTPS explícitos',
  )
ensure(
  !!env.SUPABASE_URL === !!env.SUPABASE_SERVICE_KEY && (!env.SUPABASE_URL || env.DATABASE_URL),
  'Configura las tres variables de Supabase',
)
const db = await connect(),
  q = db.q
if (process.argv[2] === 'restore') {
  await restore(db, process.argv[3])
  await db.close()
  process.exit(0)
}
if (process.argv[2] === 'reset') {
  const to = email.parse(process.argv[3]),
    [a] = await q('select role from wave.accounts where email=$1 and not disabled', [to])
  ensure(a, 'Cuenta desconocida')
  const token = await invite(q, to, a.role, 'reset')
  console.log('Código temporal personal (30 min).\n' + token)
  await db.close()
  process.exit(0)
}
if (process.argv[2] === 'init') {
  const to = email.parse(process.argv[3])
  ensure(
    !(await q("select id from wave.accounts where role='admin'")).length,
    'Ya existe un administrador',
  )
  const token = await invite(q, to, 'admin')
  console.log('Código de alta inicial de un solo uso (48 h). Guárdalo de forma privada.\n' + token)
  await db.close()
  process.exit(0)
}
const app = express(),
  server = createServer(app)
if (env.TRUST_PROXY === '1') app.set('trust proxy', 1)
app.use(
  helmet({
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginResourcePolicy: { policy: 'same-site' },
    contentSecurityPolicy: {
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'", 'https://www.youtube.com'],
        'frame-src': ['https://www.youtube-nocookie.com', 'https://www.youtube.com'],
        'img-src': ["'self'", 'https:', 'data:', 'blob:'],
        'media-src': ["'self'", 'blob:', 'https:'],
        'connect-src': ["'self'", 'https:', 'wss:', 'ws://localhost:*', 'ws://127.0.0.1:*'],
        'upgrade-insecure-requests': null,
      },
    },
  }),
)
const api = express.Router()
api.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  const origin = req.get('Origin')
  ensure(!origin || origins.includes(origin))
  next()
})
api.use(cors({ origin: origins }), express.json({ limit: '192kb' }))
const limit = (n: number) =>
  rateLimit({
    windowMs: 60000,
    limit: n,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Espera un minuto y vuelve a intentarlo' },
  })
api.use(limit(240))
api.get('/health', async (_req, res) => {
  await q('select 1')
  res.json({ ok: true })
})
api.post('/auth/:op', limit(12), async (req, res) => {
  res.json(
    await auth(
      db,
      String(req.params.op),
      req.body,
      (req.get('User-Agent') || 'Navegador').slice(0, 120),
    ),
  )
})
// Audio retransmitido para la edición personal con yt-dlp. Un elemento <audio> no puede enviar la
// cabecera Bearer, así que esta ruta usa una firma HMAC de corta duración emitida por /v1/playback/resolve.
api.get('/ytdlp/audio/:ref', async (req, res) => {
  ensure(ytdlpSearchEnabled(), 'Fuente desactivada', 404)
  const ref = z.string().regex(/^[\w-]{11}$/).parse(req.params.ref)
  const exp = z.coerce.number().int().parse(req.query.exp)
  const sig = z.string().regex(/^[a-f0-9]{64}$/).parse(req.query.sig)
  const yt = sharedYtdlp()
  ensure(yt.verify(ref, exp, sig), 'Acceso privado', 401)
  if (!(await yt.pipe(ref, req.get('Range'), res))) throw new Failure(409, 'Audio no disponible para esta grabación')
})
api.use(async (req, res, next) => {
  const token = req.get('Authorization')?.match(/^Bearer ([\w-]{43})$/)?.[1]
  ensure(token, 'Acceso privado', 401)
  res.locals.token = token
  res.locals.u = await authenticate(q, token)
  next()
})
api.use('/v1', limit(45), waveApi(q))
api.get('/state', async (_, res) => {
  const u = res.locals.u
  await q(
    "update wave.accounts set seen=now() where id=$1 and (seen is null or seen<now()-interval '2 minutes')",
    [u.id],
  )
  const cfg = await settings(q)
  res.json({
    ...(await state(q, u)),
    available: {
      audius: cfg.audius,
      musicbrainz: cfg.musicbrainz,
      youtube: cfg.youtube,
      push: pushKey || null,
    },
  })
})
api.get('/export', async (_, res) => {
  const u = res.locals.u,
    s = await state(q, u, true)
  res.json({
    ...s,
    friends: s.friends.map(({ name, id }) => ({ id, name })),
    versions: await q(
      'select * from wave.versions where list in(select id from wave.lists where owner=$1)',
      [u.id],
    ),
    radar: await q('select * from wave.radar where account=$1', [u.id]),
  })
})
api.get('/stats', async (req, res) => {
  res.json(
    await stats(
      q,
      res.locals.u.id,
      z.coerce
        .number()
        .int()
        .min(0)
        .max(40000)
        .parse(req.query.days || 0),
      z.coerce
        .number()
        .int()
        .min(0)
        .max(40000)
        .parse(req.query.offset || 0),
    ),
  )
})
api.get('/sessions', async (_, res) =>
  res.json(
    await q(
      'select device,created,expires,token=$1 as current from wave.sessions where account=$2 and expires>now()',
      [hash(res.locals.token), res.locals.u.id],
    ),
  ),
)
api.post('/logout', async (req, res) => {
  await q(
    req.body?.all === true
      ? 'delete from wave.sessions where account=$1'
      : 'delete from wave.sessions where token=$1',
    [req.body?.all === true ? res.locals.u.id : hash(res.locals.token)],
  )
  res.json({ ok: true })
})
api.get('/versions/:id', async (req, res) =>
  res.json(
    await q(
      'select v.* from wave.versions v join wave.lists l on l.id=v.list where l.owner=$1 and l.id=$2 order by v.rev desc limit 50',
      [res.locals.u.id, uuid.parse(req.params.id)],
    ),
  ),
)
api.get('/catalog', limit(45), async (req, res) => {
  const cfg = await settings(q),
    term = z
      .string()
      .trim()
      .max(120)
      .parse(req.query.q || ''),
    offset = z.coerce
      .number()
      .int()
      .min(0)
      .max(2000)
      .parse(req.query.offset || 0)
  const source = z.enum(['Audius', 'MusicBrainz', 'YouTube']).parse(req.query.source || 'Audius')
  const genre = z
    .string()
    .max(60)
    .parse(req.query.genre || '')
  const artist = z
    .string()
    .regex(/^[a-zA-Z0-9_-]{1,60}$/)
    .optional()
    .parse(req.query.artist)
  ensure(cfg[source.toLowerCase()], 'Fuente desactivada', 409)
  try {
    if (source === 'Audius' && req.query.set) {
      const result = await getSet(
        z
          .string()
          .regex(/^[a-zA-Z0-9_-]{1,60}$/)
          .parse(req.query.set),
      )
      await saveTracks(q, result.tracks)
      res.json(result)
      return
    }
    if (source === 'Audius' && term && !artist && req.query.full === '1') {
      const result = await fullSearch(term, offset)
      await saveTracks(q, result.tracks)
      res.json(result)
      return
    }
    if (source === 'YouTube') {
      ensure(term, 'Escribe una búsqueda', 400)
      res.json({ videos: await youtube(term), tracks: [] })
      return
    }
    const p = source === 'Audius' ? audius : musicbrainz
    ensure(artist || term || source === 'Audius', 'Escribe una búsqueda', 400)
    const tracks = artist
      ? source === 'Audius' ? await artistTracks(artist, offset) : await p.recent(artist)
      : term
        ? await p.search(term, offset)
        : await audius.trending(offset, genre)
    await saveTracks(q, tracks)
    res.json({ tracks })
  } catch (e) {
    if (e instanceof Failure) throw e
    await incident(q, source, 'Fallo de consulta del catálogo')
    throw new Failure(503, 'No se pudo consultar ' + source + '. Tu biblioteca sigue disponible.')
  }
})
api.get('/stream/:id', limit(65), async (req, res) => {
  const [row] = await q('select data from wave.tracks where id=$1', [tid.parse(req.params.id)])
  ensure(row, 'Pista desconocida', 404)
  const t = row.data as Track,
    cfg = await settings(q)
  const alt = t.isrc
    ? (await q("select data from wave.tracks where data->>'isrc'=$1", [t.isrc])).map((x) => x.data)
    : []
  const data = await resolve(t, alt, cfg.audius ? [audius] : [])
  if (!data.urls.length) throw new Failure(409, 'Audio no disponible para esta grabación')
  res.json(data)
})
api.get('/radar', async (_, res) => {
  res.json(
    (
      await q(
        `select t.data from wave.radar r join wave.tracks t on t.id=r.track join wave.follows f on f.account=r.account and f.id=t.data->>'artistId' and f.source=t.data->>'source' where r.account=$1 order by t.data->>'date' desc limit 240`,
        [res.locals.u.id],
      )
    ).map((x) => x.data),
  )
})
api.post('/radar', limit(3), async (_, res) => res.json(await radar(q, res.locals.u.id)))
api.post('/push', async (req, res) => {
  await subscribe(q, res.locals.u.id, req.body.subscription)
  res.json({ ok: true })
})
api.post('/failure', limit(10), async (req, res) => {
  await incident(
    q,
    'Audio',
    z.enum(['Error de red', 'Audio no disponible', 'Tiempo agotado']).parse(req.body.reason),
  )
  res.json({ ok: true })
})
api.get('/studio', async (_, res) => {
  ensure(res.locals.u.role === 'dj')
  res.json({ authorized: true })
})
api.post('/action/:key', async (req, res) => {
  const u = res.locals.u,
    key = String(req.params.key)
  const result = await db.transaction(async (tx) =>
    action(tx, await authenticate(tx, res.locals.token), key, req.body),
  )
  res.json(result || { ok: true })
  if (key === 'follow' && req.body.on)
    void radar(q, u.id).catch(() => incident(q, 'Radar', 'Sincronización fallida'))
  if (key !== 'play') void refresh(u.id, key, res.locals.token)
  if (key === 'unfriend') void refresh(req.body.id, key, '')
})
api.use('/admin', (_, res, next) => {
  ensure(res.locals.u.role === 'admin')
  next()
})
api.get('/admin', async (_, res) => {
  res.json(await overview(q))
})
api.post('/admin/:op', limit(20), async (req, res) => {
  res.json((await administer(db, res.locals.u, req.params.op as string, req.body)) || { ok: true })
  if (req.params.op === 'account') void refresh(req.body.id, 'account', '')
})
app.use('/api', api)
api.use((_, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' })
})
app.use((e: any, _req: Request, res: Response, _next: NextFunction) => {
  if (e instanceof z.ZodError || e.type === 'entity.parse.failed' || e.status === 413) {
    res.status(400).json({ error: 'Comprueba los datos introducidos' })
    return
  }
  if (e instanceof Failure) {
    res.status(e.status).json({ error: e.message })
    return
  }
  void incident(q, 'API', String(e.code || e.name || 'Error interno').slice(0, 60))
  res.status(500).json({ error: 'No se pudo completar la operación' })
})
if (process.argv.includes('--static'))
  app.use(env.BASE_PATH || '/', express.static(path('dist'), { index: 'index.html' }))
const ws = new WebSocketServer({ server, path: '/api/live', maxPayload: 200 })
const connections = new Map<WebSocket, { id: string; token: string }>()
ws.on('connection', (socket, req) => {
  if (!origins.includes(req.headers.origin || '') || ws.clients.size > 150) {
    socket.close()
    return
  }
  const timer = setTimeout(() => socket.close(), 4000)
  socket.once('message', async (raw) => {
    try {
      const token = raw.toString(),
        u = await authenticate(q, token)
      clearTimeout(timer)
      if (socket.readyState === 1) connections.set(socket, { id: u.id, token: hash(token) })
    } catch {
      socket.close()
    }
  })
  socket.on('error', () => socket.close())
  socket.on('close', () => {
    clearTimeout(timer)
    connections.delete(socket)
  })
})
async function refresh(uid: string, key: string, token: string) {
  try {
    const ids = new Set([uid])
    if (
      [
        'room',
        'party',
        'join',
        'list',
        'delete-list',
        'accept',
        'unfriend',
        'friend',
        'send',
        'send-circle',
        'heart',
        'prefs',
        'like',
      ].includes(key)
    ) {
      const related = await q(
        `select sender id from wave.friends where receiver=$1 union select receiver from wave.friends where sender=$1 union select account from wave.members where room in(select room from wave.members where account=$1)`,
        [uid],
      )
      related.forEach((x) => ids.add(x.id))
    }
    for (const [client, c] of connections)
      if (ids.has(c.id) && c.token !== hash(token) && client.readyState === 1) client.send('refresh')
  } catch {
    await incident(q, 'WebSocket', 'No se pudo avisar al cliente')
  }
}
const keepalive = setInterval(() => {
  for (const socket of connections.keys()) if (socket.readyState === 1) socket.ping()
}, 45000)
keepalive.unref()
const maintenance = setInterval(async () => {
  try {
    await q('delete from wave.sessions where expires<now()')
    await q('delete from wave.invites where expires<now()')
    await radar(q)
  } catch {
    await incident(q, 'Mantenimiento', 'Tarea no completada')
  }
}, 6 * 3600000)
if (env.AUTO_BACKUP === '1')
  setInterval(
    () => backup(db).catch(() => incident(q, 'Copia', 'Error al crear copia')),
    86400000,
  ).unref()
server.listen(port, host, () => console.log(JSON.stringify({ event: 'ready', port })))
async function stop() {
  clearInterval(maintenance)
  ws.clients.forEach((c) => c.terminate())
  server.close()
  await db.close()
  process.exit(0)
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
