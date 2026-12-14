import { randomBytes, createHash, timingSafeEqual, scrypt } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { SQL, DB } from './db.ts'
import type { Role } from '../src/model.ts'
export class Failure extends Error {
  status: number
  constructor(status: number, msg: string) {
    super(msg)
    this.status = status
  }
}
export function ensure(ok: unknown, msg = 'Sin permiso', status = 403): asserts ok {
  if (!ok) throw new Failure(status, msg)
}
export const uuid = z.string().uuid(),
  tid = z.string().regex(/^[a-f0-9]{32}$/),
  name = z.string().trim().min(1).max(80),
  email = z.string().trim().toLowerCase().email().max(254),
  role = z.enum(['user', 'dj', 'admin'])
const secret = () => randomBytes(32).toString('base64url')
export const hash = (s: string) => createHash('sha256').update(s).digest('hex')
const derive = (pw: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(pw, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (e, b) =>
      e ? reject(e) : resolve(b),
    ),
  )
let hashing = 0
async function encode(pw: string, salt = secret()) {
  ensure(hashing < 3, 'Inténtalo en unos segundos', 429)
  hashing++
  try {
    return salt + '.' + (await derive(pw, salt)).toString('hex')
  } finally {
    hashing--
  }
}
function supa() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) return null
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
export async function invite(q: SQL, to: string, as: Role, kind = 'invite') {
  const raw = secret()
  await q(
    `insert into wave.invites(token,email,role,kind,expires) values ($1,$2,$3,$4,now()+$5::interval) on conflict(email,kind) do update set token=excluded.token,role=excluded.role,expires=excluded.expires,created=now()`,
    [hash(raw), to, as, kind, kind === 'invite' ? '48 hours' : '30 minutes'],
  )
  return raw
}
export async function authenticate(q: SQL, bearer: string) {
  const [u] = await q(
    'select a.id,a.email,a.name,a.role,a.code from wave.accounts a join wave.sessions s on s.account=a.id where s.token=$1 and s.expires>now() and not a.disabled',
    [hash(bearer)],
  )
  ensure(u, 'Sesión caducada. Vuelve a entrar.', 401)
  return u as { id: string; email: string; name: string; role: Role; code: string }
}
export type User = Awaited<ReturnType<typeof authenticate>>
const form = z.object({
  email,
  password: z.string().min(10).max(128),
  name: name.optional(),
  token: z.string().min(30).max(90).optional(),
})
export async function auth(db: DB, action: string, body: unknown, device: string) {
  const f = form.parse(body),
    remote = supa()
  const invalid = 'Correo, contraseña o enlace incorrectos'
  const token = secret()
  if (action === 'login') {
    const [u] = await db.q('select * from wave.accounts where email=$1 and not disabled', [f.email])
    if (remote) {
      const { data, error } = await remote.auth.signInWithPassword({
        email: f.email,
        password: f.password,
      })
      ensure(!error && u && data.user?.id === u.id, invalid, 401)
      await remote.auth.signOut({ scope: 'local' })
    } else {
      const result = await encode(f.password, u?.password?.split('.')[0])
      ensure(u?.password && timingSafeEqual(Buffer.from(result), Buffer.from(u.password)), invalid, 401)
    }
    const r = await db.q(
      "insert into wave.sessions(token,account,expires,device) select $1,id,now()+interval '14 days',$2 from wave.accounts where id=$3 and password is not distinct from $4 and not disabled returning account",
      [hash(token), device, u.id, u.password],
    )
    ensure(r.length, invalid, 401)
  } else {
    ensure(f.token && ['register', 'reset'].includes(action), invalid)
    const kind = action === 'reset' ? 'reset' : 'invite'
    const args = [hash(f.token), f.email, kind]
    const check = 'select * from wave.invites where token=$1 and email=$2 and kind=$3 and expires>now()'
    ensure((await db.q(check, args)).length, invalid)
    const pw = remote ? null : await encode(f.password)
    let created: string | undefined
    try {
      await db.transaction(async (q) => {
        const [grant] = await q(check + ' for update', args)
        ensure(grant, invalid)
        let account: string
        if (kind === 'invite') {
          ensure(f.name, 'Indica tu nombre', 400)
          ensure(
            !(await q('select id from wave.accounts where email=$1', [f.email])).length,
            'Ya existe la cuenta',
            409,
          )
          if (remote) {
            const { data, error } = await remote.auth.admin.createUser({
              email: f.email,
              password: f.password,
              email_confirm: true,
            })
            ensure(!error && data.user, 'No se pudo crear la cuenta en Supabase', 502)
            created = data.user.id
          }
          const [row] = await q(
            'insert into wave.accounts(id,name,email,role,password,code) values(coalesce($1::uuid,gen_random_uuid()),$2,$3,$4,$5,$6) returning id',
            [created ?? null, f.name, f.email, grant.role, pw, randomBytes(6).toString('hex')],
          )
          account = row.id
        } else {
          const [u] = await q(
            'update wave.accounts set password=$1 where email=$2 and not disabled returning id',
            [pw, f.email],
          )
          ensure(u, invalid)
          account = u.id
          if (remote) {
            const { error } = await remote.auth.admin.updateUserById(account, { password: f.password })
            ensure(!error, 'No se ha podido cambiar la contraseña', 502)
          }
          await q('delete from wave.sessions where account=$1', [account])
        }
        await q('delete from wave.invites where token=$1', [args[0]])
        await q(
          "insert into wave.sessions(token,account,expires,device) values($1,$2,now()+interval '14 days',$3)",
          [hash(token), account, device],
        )
      })
    } catch (e) {
      if (created && remote) await remote.auth.admin.deleteUser(created)
      throw e
    }
  }
  return { token }
}
export async function remove(q: SQL, u: User) {
  const remote = supa()
  if (u.role === 'admin')
    ensure(
      (
        await q(
          "select id from wave.accounts where id<>$1 and role='admin' and not disabled for update",
          [u.id],
        )
      ).length,
      'Antes designa otro administrador',
      409,
    )
  await q('delete from wave.invites where email=$1', [u.email])
  await q('delete from wave.accounts where id=$1', [u.id])
  if (remote) {
    const { error } = await remote.auth.admin.deleteUser(u.id)
    ensure(!error, 'No se pudo eliminar la identidad remota', 502)
  }
}
