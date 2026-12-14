import { it, expect, vi, afterEach, beforeEach } from 'vitest'
import { local } from '../../src/personal.ts'
beforeEach(() => {
  const m = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k),
    setItem: (k: string, v: string) => m.set(k, v),
    removeItem: (k: string) => m.delete(k),
  })
})
afterEach(() => vi.unstubAllGlobals())
it('guarda y revisa playlists personales y rechaza escrituras obsoletas', async () => {
  const data = { name: 'QA', ids: [], rev: 0 }
  const { id } = await local('action/list', data)
  await local('action/list', { ...data, id, rev: 1, name: 'QA2' })
  expect((await local('versions/' + id))[0].name).toBe('QA')
  await expect(local('action/list', { ...data, id, rev: 1 })).rejects.toThrow()
  await local('action/erase', {})
  expect((await local('state')).lists).toHaveLength(0)
})
it('no suplanta las operaciones del servidor', async () => {
  await expect(local('admin')).rejects.toThrow()
  await expect(local('action/send', {})).rejects.toThrow()
  expect(await local('stats?days=7')).toEqual([])
})
it('persiste preferencias y respeta la sesión privada', async () => {
  const { prefs } = await local('state')
  await local('action/prefs', { prefs: { ...prefs, private: true }, name: 'QA', rev: 0 })
  await local('action/play', { track: 'qa', seconds: 33, id: 'a' })
  expect((await local('state')).plays).toEqual([])
  expect((await local('state')).me.name).toBe('QA')
})
