import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { existsSync } from 'node:fs'
import { connect } from '../api/db.ts'
import { invite, email } from '../api/auth.ts'
if (!existsSync('dist/index.html')) throw Error('Ejecuta npm run build primero.')
if (
  process.env.DATABASE_URL ||
  process.env.SUPABASE_URL ||
  (process.env.HOST && !['127.0.0.1', 'localhost'].includes(process.env.HOST))
)
  throw Error('Este inicio está destinado a una base local en 127.0.0.1.')
const db = await connect()
const address = 'http://127.0.0.1:' + (process.env.PORT || 8787) + '/'
let link = address
if (!(await db.q('select id from wave.accounts limit 1')).length) {
  const io = createInterface({ input: stdin, output: stdout })
  try {
    const to = email.parse(await io.question('Correo para crear tu cuenta de administrador > '))
    const token = await invite(db.q, to, 'admin')
    link += '#register/' + token
    console.log(
      'Enlace privado de alta inicial. Abre la dirección completa e introduce el mismo correo. Caduca en 48 horas.',
    )
  } finally {
    io.close()
  }
}
await db.close()
process.argv.push('--static')
await import('../api/server.ts')
console.log(link)
