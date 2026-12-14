import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { connect, saveTracks } from '../../api/db.ts'
import { invite } from '../../api/auth.ts'
import type { Track } from '../../src/model.ts'
if (process.env.DATABASE_URL || process.env.SUPABASE_URL)
  throw Error('No se permiten servicios de producción en pruebas.')
const dir = mkdtempSync(join(tmpdir(), 'wave-qa-'))
Object.assign(process.env, {
  HOST: '127.0.0.1',
  PORT: '8792',
  APP_ORIGIN: 'http://127.0.0.1:8792',
  DATA_DIR: dir,
  NODE_ENV: 'test',
  BACKUP_DIR: dir + '/backups',
})
const db = await connect(dir, '')
const users = []
for (let i = 0; i < 10; i++) {
  const email = 'wave-test-' + i + '@example.test',
    role = i === 0 ? 'admin' : i === 1 ? 'dj' : 'user'
  users.push({
    email,
    role,
    token: await invite(db.q, email, role),
    password: randomBytes(20).toString('hex'),
    name: 'Cuenta ' + i,
  })
}
const tracks: Track[] = ['a', 'b'].map((k, i) => ({
  id: k.repeat(32),
  artist: 'QA',
  title: 'Señal ' + (i + 1),
  ref: 'qa' + i,
  artistId: 'test',
  version: 'test',
  seconds: 6,
  source: 'Audius',
  status: 'detected',
  free: true,
  territory: 'Prueba',
  date: '',
  genre: 'Test',
  year: 0,
  link: 'about:blank',
}))
await saveTracks(db.q, tracks)
await db.q("insert into wave.settings values ('audius','false'::jsonb)")
await db.close()
mkdirSync('.cache', { recursive: true })
writeFileSync('.cache/testing.json', JSON.stringify({ users, tracks }), { mode: 0o600 })
process.argv.push('--static')
await import('../../api/server.ts')
