export const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
export type Recording = {
  artist: string
  title: string
  seconds: number
  isrc?: string
  version: string
}
export function equivalent(a: Recording, b: Recording) {
  return (
    !!a.isrc &&
    !!b.isrc &&
    a.isrc === b.isrc &&
    norm(a.title) === norm(b.title) &&
    norm(a.artist) === norm(b.artist) &&
    a.version === b.version &&
    Math.min(a.seconds, b.seconds) > 0 &&
    Math.abs(a.seconds - b.seconds) <= 2
  )
}
