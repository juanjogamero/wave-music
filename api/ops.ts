import { mkdir, readFile, writeFile, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'
import { z } from 'zod'
import * as push from 'web-push'
import { saveTracks } from './db.ts'
import type { SQL, DB } from './db.ts'
import { ensure, invite, email, role, uuid } from './auth.ts'
import type { User } from './auth.ts'
import { audius, musicbrainz, metrics, soundcloud } from './providers.ts'
const dir = process.env.BACKUP_DIR || '.data/backups'
const tables = [
  'accounts',
  'tracks',
  'likes',
  'follows',
  'plays',
  'lists',
  'versions',
  'friends',
  'inbox',
  'rooms',
  'members',
  'requests',
  'votes',
  'settings',
  'incidents',
  'radar',
  'circles',
  'circle_members',
]
export async function backup(db: DB, dest = dir) {
  await mkdir(dest, { recursive: true, mode: 0o700 })
  const file = 'wave-' + new Date().toISOString().replaceAll(':', '-') + '.json.gz'
  const data = await db.transaction(async (q) => {
    await q('set transaction isolation level repeatable read')
    const body: Record<string, unknown> = {}
    for (const t of tables)
      body[t] = (await q('select row_to_json(x) as row from wave.' + t + ' x')).map((a) => a.row)
    return body
  })
  await writeFile(join(dest, file), gzipSync(JSON.stringify({ version: 1, data })), {
    flag: 'wx',
    mode: 0o600,
  })
  return file
}
export async function restore(db: DB, file: string) {
  const { version, data } = JSON.parse(gunzipSync(await readFile(file)).toString())
  ensure(version === 1, 'Versión desconocida')
  await db.transaction(async (q) => {
    for (const t of tables) {
      ensure(
        !(await q('select 1 from wave.' + t + ' limit 1')).length,
        'La base de destino debe estar vacía',
      )
      await q(
        'insert into wave.' +
          t +
          ' select * from jsonb_populate_recordset(null::wave.' +
          t +
          ',$1::jsonb)',
        [JSON.stringify(data[t])],
      )
    }
  })
}
export async function incident(q: SQL, kind: string, detail: string) {
  console.error(JSON.stringify({ at: new Date(), kind, detail }))
  await q(
    "insert into wave.incidents(kind,detail) select $1,$2 where not exists(select 1 from wave.incidents where kind=$1 and detail=$2 and created>now()-interval '10 minutes' and not resolved)",
    [kind, detail],
  ).catch(() => {})
}
export async function settings(q: SQL) {
  return {
    audius: true,
    musicbrainz: !!process.env.MUSICBRAINZ_CONTACT,
    youtube: !!process.env.YOUTUBE_KEY,
    invites: true,
    ...Object.fromEntries((await q('select * from wave.settings')).map((x) => [x.key, x.value])),
  }
}
export const pushKey = process.env.VAPID_PRIVATE && process.env.VAPID_SUBJECT && process.env.VAPID_PUBLIC
if (pushKey) push.setVapidDetails(process.env.VAPID_SUBJECT!, pushKey, process.env.VAPID_PRIVATE!)
export async function subscribe(q: SQL, id: string, d: any) {
  if (!d) {
    await q('delete from wave.push where account=$1', [id])
    return
  }
  ensure(pushKey, 'Notificaciones sin configurar', 409)
  const sub = z
    .object({
      endpoint: z.string().url().max(2048),
      keys: z.object({ auth: z.string().max(180), p256dh: z.string().max(240) }),
    })
    .parse(d)
  const url = new URL(sub.endpoint)
  ensure(
    url.protocol === 'https:' &&
      !url.port &&
      !url.username &&
      !url.password &&
      /^(fcm\.googleapis\.com|(?:[\w-]+\.)*push\.apple\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.notify\.windows\.com)$/.test(
        url.hostname,
      ),
    'Servicio push no admitido',
  )
  await q(
    'insert into wave.push values($1,$2,$3) on conflict(endpoint) do update set account=excluded.account,subscription=excluded.subscription',
    [id, sub.endpoint, JSON.stringify(sub)],
  )
}
async function notify(q: SQL, id: string) {
  if (!pushKey) return
  for (const x of await q('select * from wave.push where account=$1', [id])) {
    try {
      await push.sendNotification(
        x.subscription,
        JSON.stringify({ title: 'WAVE Music', body: 'Hay nuevos lanzamientos en tu radar.' }),
        { TTL: 3600, timeout: 6000 },
      )
    } catch (e: any) {
      if ([404, 410].includes(e.statusCode))
        await q('delete from wave.push where endpoint=$1', [x.endpoint])
      else await incident(q, 'push', 'No se pudo entregar un aviso')
    }
  }
}
export async function radar(q: SQL, account?: string) {
  const enabled = await settings(q)
  const artists = await q(
    'select distinct id,source from wave.follows where ($1::uuid is null or account=$1)',
    [account || null],
  )
  let total = 0,
    errors = 0
  const recipients = new Set<string>()
  for (const artist of artists) {
    if (artist.source !== 'Audius' && artist.source !== 'MusicBrainz') continue
    const p = artist.source === 'Audius' ? audius : musicbrainz
    if (p === audius ? !enabled.audius : !enabled.musicbrainz) continue
    try {
      const tracks = (await p.recent(artist.id)).filter(
        (t) => t.artistId === artist.id && t.date && Date.parse(t.date) <= Date.now(),
      )
      await saveTracks(q, tracks)
      if (!tracks.length) continue
      const rows = await q(
        `insert into wave.radar(account,track)
 select f.account,t.id from wave.follows f join wave.tracks t on t.id in(select jsonb_array_elements_text($1::jsonb)) where f.id=$2 and f.source=$3 on conflict do nothing returning account,track`,
        [JSON.stringify(tracks.map((t) => t.id)), artist.id, artist.source],
      )
      total += rows.length
      for (const row of rows) {
        const t = tracks.find((t) => t.id === row.track)!
        const [f] = await q(
          'select created from wave.follows where id=$1 and account=$2 and source=$3',
          [artist.id, row.account, artist.source],
        )
        if (f && Date.parse(t.date) > new Date(f.created).getTime()) recipients.add(row.account)
      }
    } catch {
      errors++
      await incident(q, p.name, 'Sincronización incompleta')
    }
  }
  for (const id of recipients) await notify(q, id)
  const info = { at: new Date(), total, errors }
  await q(
    "insert into wave.settings values ('lastRadar',$1) on conflict(key) do update set value=excluded.value",
    [JSON.stringify(info)],
  )
  return info
}
export async function overview(q: SQL) {
  const backups = await Promise.all(
    (await readdir(dir).catch(() => [] as string[]))
      .filter((x) => /^wave-.*\.json\.gz$/.test(x))
      .sort()
      .reverse()
      .slice(0, 8)
      .map(async (file) => ({ file, bytes: (await stat(join(dir, file))).size })),
  )
  return {
    settings: await settings(q),
    metrics,
    soundcloud,
    backups,
    configured: {
      audius: true,
      musicbrainz: !!process.env.MUSICBRAINZ_CONTACT,
      youtube: !!process.env.YOUTUBE_KEY,
      invites: true,
    },
    accounts: await q(
      'select id,name,email,role,disabled,seen from wave.accounts order by created desc',
    ),
    pending: await q('select email,role,expires,kind from wave.invites where expires>now()'),
    incidents: await q('select * from wave.incidents order by created desc limit 60'),
    uptime: Math.round(process.uptime()),
    memory: Math.round(process.memoryUsage().rss / 1048576),
    auth: process.env.SUPABASE_URL ? 'Supabase Auth' : 'Local',
    db: process.env.DATABASE_URL ? 'PostgreSQL' : 'PGlite',
    push: !!pushKey,
  }
}
export async function administer(db: DB, u: User, op: string, d: any) {
  ensure(u.role === 'admin')
  if (op === 'backup') return { file: await backup(db) }
  if (op === 'radar') return radar(db.q)
  return db.transaction(async (q) => {
    if (op === 'invite' || op === 'reset') {
      const to = email.parse(d.email),
        [old] = await q('select role from wave.accounts where email=$1', [to])
      ensure(
        op === 'invite' ? !old : old,
        op === 'invite' ? 'La cuenta ya existe' : 'Cuenta desconocida',
        409,
      )
      if (op === 'invite') ensure((await settings(q)).invites, 'Invitaciones desactivadas')
      return { token: await invite(q, to, old?.role || role.parse(d.role), op) }
    }
    if (op === 'revoke') await q('delete from wave.invites where email=$1', [email.parse(d.email)])
    else if (op === 'account') {
      const id = uuid.parse(d.id)
      ensure(id !== u.id, 'No puedes modificar tus propios permisos')
      await q('update wave.accounts set role=$1,disabled=$2 where id=$3', [
        role.parse(d.role),
        z.boolean().parse(d.disabled),
        id,
      ])
      await q('delete from wave.sessions where account=$1', [id])
    } else if (op === 'resolve')
      await q('update wave.incidents set resolved=true where id=$1', [uuid.parse(d.id)])
    else if (op === 'setting') {
      const k = z.enum(['audius', 'musicbrainz', 'youtube', 'invites']).parse(d.key)
      if (d.value && k === 'musicbrainz')
        ensure(process.env.MUSICBRAINZ_CONTACT, 'Falta el contacto de MusicBrainz', 409)
      if (d.value && k === 'youtube') ensure(process.env.YOUTUBE_KEY, 'Falta la clave de YouTube', 409)
      await q(
        'insert into wave.settings values($1,$2) on conflict(key) do update set value=excluded.value',
        [k, JSON.stringify(z.boolean().parse(d.value))],
      )
    } else ensure(false, 'Acción desconocida', 400)
  })
}
