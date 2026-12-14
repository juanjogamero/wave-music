import { useSyncExternalStore } from 'react'
export const standard = {
  autoplay: true,
  explicit: true,
  lessMotion: false,
  contrast: false,
  compactArt: false,
  dataSaver: false,
  shortcuts: true,
  recentSearch: true,
  jumpBack: true,
  showMixes: true,
  showArtists: true,
  showHero: true,
  keepVolume: false,
  simple: false,
}
export type Device = typeof standard
const key = 'wave.device.2'
const read = () => localStorage.getItem(key)
function subscribe(fn: () => void) {
  window.addEventListener('wave-options', fn)
  window.addEventListener('storage', fn)
  return () => {
    window.removeEventListener('wave-options', fn)
    window.removeEventListener('storage', fn)
  }
}
export function useDevice() {
  const raw = useSyncExternalStore(subscribe, read)
  try {
    return { ...standard, ...JSON.parse(raw || '{}') } as Device
  } catch {
    return standard
  }
}
export function updateDevice(d: Device) {
  localStorage.setItem(key, JSON.stringify(d))
  if (!d.recentSearch) localStorage.removeItem('wave.queries')
  if (!d.keepVolume) localStorage.removeItem('wave.volume')
  window.dispatchEvent(new Event('wave-options'))
}
export function recentQueries(): string[] {
  try {
    return JSON.parse(localStorage.getItem('wave.queries') || '[]').filter(
      (s: unknown) => typeof s === 'string',
    )
  } catch {
    return []
  }
}
export function rememberQuery(q: string) {
  localStorage.setItem(
    'wave.queries',
    JSON.stringify(
      [q, ...recentQueries().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 12),
    ),
  )
}
