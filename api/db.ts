import { readFileSync, mkdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import pg from 'pg'
import type { Track } from '../src/model.ts'
export type SQL = (query: string, params?: unknown[]) => Promise<any[]>
export type DB = {
  q: SQL
  transaction: <T>(fn: (q: SQL) => Promise<T>) => Promise<T>
  close: () => Promise<void>
}
export async function connect(
  path = process.env.DATA_DIR || '.data/pg',
  url = process.env.DATABASE_URL,
): Promise<DB> {
  const ddl = readFileSync(new URL('../db/001.sql', import.meta.url), 'utf8')
  if (url) {
    const pool = new pg.Pool({
      connectionString: url,
      max: 5,
      connectionTimeoutMillis: 10000,
      statement_timeout: 18000,
    })
    if (process.env.MIGRATE === '1') await pool.query(ddl)
    await pool.query('select 1 from wave.accounts limit 1')
    return {
      q: async (s, p) => (await pool.query(s, p)).rows,
      transaction: async (fn) => {
        const c = await pool.connect()
        try {
          await c.query('begin')
          const data = await fn(async (s, p) => (await c.query(s, p)).rows)
          await c.query('commit')
          return data
        } catch (e) {
          await c.query('rollback')
          throw e
        } finally {
          c.release()
        }
      },
      close: () => pool.end(),
    }
  }
  if (path !== 'memory://') mkdirSync(path, { recursive: true, mode: 0o700 })
  const db = new PGlite(path)
  await db.exec(ddl)
  return {
    q: async (s, p) => (await db.query(s, p)).rows,
    transaction: (fn) => db.transaction((tx) => fn(async (s, p) => (await tx.query(s, p)).rows)),
    close: () => db.close(),
  }
}
export async function saveTracks(q: SQL, rows: Track[]) {
  if (!rows.length) return
  await q(
    `insert into wave.tracks(id,data)
 select distinct on (x->>'id') x->>'id',x from jsonb_array_elements($1::jsonb) x
 on conflict(id) do update set data=excluded.data,updated=now()`,
    [JSON.stringify(rows)],
  )
}
