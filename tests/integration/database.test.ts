import { afterAll, beforeAll, expect, it } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID, randomBytes } from 'node:crypto'
import { connect, saveTracks } from '../../api/db.ts'
import type { DB } from '../../api/db.ts'
import { auth, invite, authenticate } from '../../api/auth.ts'
import type { User } from '../../api/auth.ts'
import { action, state, stats } from '../../api/library.ts'
import { administer, backup, restore } from '../../api/ops.ts'
import { defaults } from '../../src/model.ts'
import type { Track } from '../../src/model.ts'
let db: DB, admin: User, a: User, b: User, old: string
const id = 'a'.repeat(32),
  testTrack = {
    id,
    artist: 'Prueba',
    artistId: 'unit',
    genre: 'House',
    free: true,
    source: 'Audius',
    seconds: 60,
    title: 'Tono de prueba',
    status: 'detected',
  } as Track
const password = randomBytes(24).toString('hex')
const run = (u: User, k: string, d: any) => db.transaction((q) => action(q, u, k, d))
beforeAll(async () => {
  if (process.env.SUPABASE_URL || process.env.DATABASE_URL)
    throw Error('Las pruebas requieren un entorno aislado.')
  db = await connect('memory://', '')
  for (const [index, role] of (['admin', 'user', 'dj'] as const).entries()) {
    const email = 'person' + index + '@example.test',
      token = await invite(db.q, email, role),
      form = { email, token, password, name: 'QA ' + index }
    const r = await auth(db, 'register', form, 'Test')
    const u = await authenticate(db.q, r.token)
    if (index === 0) admin = u
    if (index === 1) {
      a = u
      old = r.token
    }
    if (index === 2) b = u
  }
  await saveTracks(db.q, [testTrack])
}, 30000)
afterAll(async () => {
  await db?.close()
})
it('rechaza tokens no emitidos y solicitudes sin privilegios', async () => {
  await expect(authenticate(db.q, 'inválido')).rejects.toThrow()
  await expect(administer(db, a, 'account', { id: b.id, role: 'admin' })).rejects.toThrow()
})
it('consume la invitación solo una vez con dos registros concurrentes', async () => {
  const email = 'race@example.test',
    token = await invite(db.q, email, 'user')
  const r = await Promise.allSettled(
    [1, 2].map(() => auth(db, 'register', { email, password, token, name: 'Prueba' }, 'Test')),
  )
  expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
})
it('no permite registrar correo distinto al invitado', async () => {
  const token = await invite(db.q, 'other@example.test', 'user')
  await expect(
    auth(db, 'register', { email: 'unrelated@example.test', token, password, name: 'Prueba' }, 'Test'),
  ).rejects.toThrow()
})
it('aísla favoritos y conserva autoría de listas', async () => {
  await run(a, 'like', { id, on: true })
  expect((await state(db.q, b)).likes).toEqual([])
  const list = await run(a, 'list', {
    name: 'Uno',
    rev: 0,
    editor: null,
    visibility: 'private',
    ids: [id],
    rule: null,
    folder: '',
  })
  await expect(run(b, 'delete-list', list)).rejects.toThrow()
  expect((await state(db.q, b)).lists).toEqual([])
})
it('protege estadísticas y no duplica el tiempo de una escucha', async () => {
  const d = { id: randomUUID(), track: id, seconds: 4, mode: 'Personal' }
  await run(a, 'play', d)
  await run(a, 'play', { ...d, seconds: 8 })
  await run(a, 'play', d)
  expect((await stats(db.q, a.id, 0))[0].seconds).toBe(8)
  expect(await stats(db.q, b.id, 7)).toEqual([])
  await run(a, 'prefs', { prefs: { ...defaults, private: true }, name: a.name, rev: 0 })
  await run(a, 'play', { ...d, id: randomUUID() })
  expect((await state(db.q, a)).plays.length).toBe(1)
})
it('requiere amistad, consentimiento y destinatario para reacciones', async () => {
  await expect(run(a, 'send', { id: b.id, track: id, note: '' })).rejects.toThrow()
  await run(a, 'friend', { code: b.code })
  await run(b, 'accept', { id: a.id })
  await run(a, 'send', { id: b.id, track: id, note: 'Escucha' })
  const data = await state(db.q, b)
  expect(data.friends[0].ids).toBeUndefined()
  await run(b, 'heart', { id: data.inbox[0].id })
  expect((await state(db.q, a)).outbox[0].heart).toBe(true)
})
it('distribuye recomendaciones privadas sin revelar el grupo', async () => {
  await run(a, 'circle', { name: 'Grupo', members: [b.id] })
  const group = (await state(db.q, a)).circles[0]
  expect((await state(db.q, b)).circles.length).toBe(0)
  await expect(run(b, 'send-circle', { id: group.id, track: id, note: '' })).rejects.toThrow()
  await run(a, 'send-circle', { id: group.id, track: id, note: 'Grupo' })
  expect((await state(db.q, b)).inbox.length).toBe(2)
})
it('controla colisiones de edición y revocación del colaborador', async () => {
  const l = { name: 'Dos', rev: 0, editor: b.id, visibility: 'private', ids: [], rule: null, folder: '' }
  const row = await run(a, 'list', l)
  const results = await Promise.allSettled(
    [a, b].map((u) => run(u, 'list', { ...l, id: row.id, ids: [id] })),
  )
  expect(results.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
  await run(a, 'unfriend', { id: b.id })
  expect((await state(db.q, b)).lists).toHaveLength(0)
})
it('limita peticiones, votos duplicados y moderación a su sala', async () => {
  const r = await run(a, 'room', { name: 'Fiesta', genres: ['House'], cap: 1 })
  const add = { room: r.id, op: 'add', track: id }
  await expect(run(b, 'party', add)).rejects.toThrow()
  await run(b, 'join', r)
  await run(b, 'party', add)
  await expect(run(b, 'party', add)).rejects.toThrow()
  const entry = (await state(db.q, a)).rooms[0].entries[0]
  for (let i = 0; i < 2; i++) await run(b, 'party', { room: r.id, op: 'vote', id: entry.id })
  expect((await state(db.q, b)).rooms[0].entries[0].votes).toEqual([b.id])
  await expect(run(b, 'party', { room: r.id, op: 'close' })).rejects.toThrow()
  await run(a, 'party', { room: r.id, op: 'block', id: entry.id })
  await expect(run(b, 'party', add)).rejects.toThrow()
})
it('recupera cuenta, invalida sesiones y evita reutilizar código', async () => {
  const token = await invite(db.q, a.email, a.role, 'reset'),
    form = { token, email: a.email, password: randomUUID() }
  await auth(db, 'reset', form, 'test')
  await expect(authenticate(db.q, old)).rejects.toThrow()
  await expect(auth(db, 'reset', form, 'test')).rejects.toThrow()
})
it('activa RLS en todas las tablas privadas', async () => {
  const rows = await db.q("select rowsecurity from pg_tables where schemaname='wave'")
  expect(rows.length).toBeGreaterThan(12)
  expect(rows.every((r) => r.rowsecurity)).toBe(true)
})
it('restaura en destino vacío sin sesiones ni invitaciones', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'wave-')),
    dest = await connect('memory://', '')
  try {
    const file = join(dir, await backup(db, dir))
    await restore(dest, file)
    expect((await state(dest.q, a)).likes).toEqual([id])
    expect(await dest.q('select * from wave.sessions')).toEqual([])
    await expect(restore(dest, file)).rejects.toThrow('vacía')
  } finally {
    await dest.close()
    await rm(dir, { recursive: true })
  }
}, 20000)
it('protege al último administrador y elimina por cascada', async () => {
  await expect(run(admin, 'erase', { email: admin.email })).rejects.toThrow()
  await run(a, 'erase', { email: a.email })
  expect(await db.q('select * from wave.likes where account=$1', [a.id])).toHaveLength(0)
})
