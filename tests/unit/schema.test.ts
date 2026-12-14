import { it, expect } from 'vitest'
import { connect } from '../../api/db.ts'
import { readFileSync } from 'node:fs'
it('una conexión sin privilegios no puede leer correos y hashes', async () => {
  const db = await connect('memory://', '')
  try {
    await db.q('create role wave_readonly')
    await db.q('grant usage on schema wave to wave_readonly')
    await db.q(
      "insert into wave.accounts(email,name,role,code) values('client@example.test','QA','user','sample')",
    )
    await db.q('grant select on wave.accounts to wave_readonly')
    await db.q('set role wave_readonly')
    expect(await db.q('select email,password from wave.accounts')).toHaveLength(0)
  } finally {
    await db.close()
  }
}, 20000)
it('la aplicación está compilada para actualizar solo la interfaz', () => {
  const js = readFileSync('public/sw.js', 'utf8')
  expect(js).toContain("url.pathname.includes('/api/')")
  expect(js).toContain("r.destination==='audio'")
  expect(js).toContain("e.data==='update'")
})
