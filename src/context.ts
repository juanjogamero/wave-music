import { createContext, useContext } from 'react'
import type { State, Track, Config, List } from './model.ts'
import type { Engine } from './player.tsx'
export type Data = State & {
  available: { audius: boolean; musicbrainz: boolean; youtube: boolean; push?: string }
}
export type PageContext = {
  s: Data
  p: Engine
  all: Track[]
  hot: Track[]
  radar: Track[]
  loading: boolean
  problem: string
  retry: () => void
  sync: () => Promise<void>
  act: (key: string, d: any) => Promise<any>
  settings: (changes: Partial<Config>, name?: string) => Promise<any>
  alert: (message: string) => void
  menu: (t: Track) => void
  edit: (l?: List, ids?: string[]) => void
  like: (t: Track) => void
  artist: (t: Track) => void
  follow: (t: Track) => void
  query: string
  search: (q: string) => void
  refresh: () => Promise<void>
}
export const Context = createContext<PageContext>(null!)
export const useWave = () => useContext(Context)
