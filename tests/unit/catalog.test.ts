import { it, expect } from 'vitest'
import { archiveTracks, cc } from '../../src/catalog.ts'
const item = {
  metadata: { identifier: 'album', title: 'QA', collection: ['netlabels'], licenseurl: cc },
  files: [
    { name: 'una pista.mp3', length: '03:05' },
    { name: 'no.mp3', private: true, length: '3' },
    { name: '../other.mp3', length: '22' },
  ],
}
it('solo importa MP3 públicos, con duración y referencias seguras', () => {
  const rows = archiveTracks('album', item)
  expect(rows).toHaveLength(1)
  expect(rows[0]).toMatchObject({ seconds: 185, id: 'ia-album:una%20pista.mp3', source: 'Archive' })
})
it('rechaza cambios de licencia, colección o identidad', () => {
  for (const patch of [
    { licenseurl: 'otro' },
    { identifier: 'otro' },
    { collection: ['otro'] },
    { 'access-restricted-item': true },
  ]) {
    expect(archiveTracks('album', { ...item, metadata: { ...item.metadata, ...patch } })).toEqual([])
  }
})
