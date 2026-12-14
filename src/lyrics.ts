export type TimedWord = { at: number; text: string }
export type LyricLine = { at: number; text: string; words?: TimedWord[] }
export type Lyrics = { status: 'unavailable' } | {
  status: 'available'; language: string; attribution: string; rights: string; lines: LyricLine[]
}
export function activeLine(lines: {at:number}[], seconds: number) {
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
    l.text.trim().length > 0 && l.text.length <= 500 &&
    (!l.words || (l.words.length > 0 && l.words.length <= 100 &&
      l.words.every((w,j)=>Number.isFinite(w.at) && w.at >= l.at && w.at < (lines[i+1]?.at ?? duration + .001) &&
        (!j || w.at > l.words![j-1].at) && typeof w.text==='string' && w.text.trim().length>0 && w.text.length<=100) &&
      l.words.map(w=>w.text).join(' ').replace(/\s+/g,' ').trim() === l.text.replace(/\s+/g,' ').trim())))
}
