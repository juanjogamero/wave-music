export type LyricLine = { at: number; text: string }
export type Lyrics = { status: 'unavailable' } | {
  status: 'available'; language: string; attribution: string; rights: string; lines: LyricLine[]
}
export function activeLine(lines: LyricLine[], seconds: number) {
  let lo = 0, hi = lines.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (lines[mid].at <= seconds) lo = mid + 1
    else hi = mid
  }
  return lo - 1
}
export function validLines(lines: LyricLine[], duration: number) {
  return lines.length > 0 && lines.length <= 1000 && lines.every((l,i) =>
    Number.isFinite(l.at) && l.at >= 0 && l.at <= duration &&
    (!i || l.at > lines[i-1].at) && typeof l.text === 'string' &&
    l.text.trim().length > 0 && l.text.length <= 500)
}
