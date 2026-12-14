import { describe, expect, it } from 'vitest'
import { findEmbeddedSongs } from '../../src/EmbeddedSongs.tsx'

describe('catálogo piloto Audiomack', () => {
  it('encuentra los siete resultados de Yan Block y cuatro de JC Reyes', () => {
    expect(findEmbeddedSongs('Yan Block')).toHaveLength(7)
    expect(findEmbeddedSongs('yanblock')).toEqual(findEmbeddedSongs('Yan Block'))
    expect(findEmbeddedSongs('jcreyes')).toEqual(findEmbeddedSongs('JC Reyes'))
    expect(findEmbeddedSongs('jc reyes')).toHaveLength(4)
    expect(findEmbeddedSongs('yan block 111').map((x) => x.title)).toEqual(['111'])
  })
  it('no inventa canciones de artistas ausentes ni devuelve resultados para una URL', () => {
    expect(findEmbeddedSongs('Estopa')).toEqual([])
    expect(findEmbeddedSongs('https://evil.example/yanblock')).toEqual([])
    expect(findEmbeddedSongs('')).toEqual([])
  })
  it('respeta bloqueos de artista e identificador', () => {
    const results = findEmbeddedSongs('Yan Block')
    expect(findEmbeddedSongs('Yan Block', ['Yan Block'])).toEqual([])
    expect(findEmbeddedSongs('Yan Block', [results[0].id])).toHaveLength(6)
    expect(results.every((x) => x.embed.startsWith('https://audiomack.com/embed/'))).toBe(true)
  })
})
