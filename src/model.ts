import type { Recording } from './identity.ts'
export type Role = 'user' | 'dj' | 'admin'
export type Source = 'Audius' | 'MusicBrainz' | 'SoundCloud' | 'Archive' | 'Jamendo' | 'YouTube' | 'iTunes'
export type Track = Recording & {
  id: string
  ref: string
  artistId: string
  source: Source
  album?: string
  thumb?: string
  cover?: string
  mirrors?: string[]
  genre: string
  year: number
  date: string
  key?: string
  bpm?: number
  mood?: string
  explicit?: boolean
  link: string
  status: 'detected' | 'playable' | 'unavailable'
  territory: string
  free: boolean
  verified?: boolean
  preview?: boolean
  licenseUrl?: string
}
export type Rule = {
  genre?: string
  artist?: string
  from?: number
  to?: number
  min?: number
  max?: number
  tag?: string
  forgotten?: boolean
  remix?: boolean
}
export type List = {
  id: string
  name: string
  owner: string
  editor: string | null
  folder: string
  rule: Rule | null
  ids: string[]
  rev: number
  visibility: 'private' | 'friends'
  expires?: string
}
export type Config = {
  mode: string
  private: boolean
  share: boolean
  clean: boolean
  theme: string
  accent: string
  size: string
  density: string
  blocks: string[]
  tags: Record<string, string>
  notes: Record<string, string>
  volumes: Record<string, number>
  modes: Record<string, { genre: string; min: number; volume: number }>
  modules: string[]
  interests: string[]
  discovery: number
  studio: boolean
}
export type Friend = {
  id: string
  name: string
  artists?: string[]
  genres?: string[]
  ids?: string[]
  latest?: string
}
export type Play = { track: string; played: string; seconds: number; mode: string }
export type Room = {
  id: string
  name: string
  owner: string
  genres: string[]
  cap: number
  blocked: string[]
  closed: boolean
  entries: { id: string; track: string; who: string; votes: string[]; position: number }[]
}
export type State = {
  circles: { id: string; name: string; members: string[] }[]
  me: { id: string; name: string; role: Role; email: string; code: string }
  prefs: Config
  likes: string[]
  follows: { id: string; name: string; source: Source }[]
  lists: List[]
  friends: Friend[]
  invites: Friend[]
  sent: string[]
  inbox: { id: string; sender: string; track: string; note: string; heart: boolean; received: string }[]
  outbox: { id: string; track: string; heart: boolean; receiver: string }[]
  plays: Play[]
  tracks: Track[]
  rooms: Room[]
  rev: number
}
export const modules = ['Destacados', 'Tendencias', 'Para ti', 'Recientes', 'Radar']
export const defaults: Config = {
  mode: 'Personal',
  private: false,
  share: false,
  clean: false,
  theme: 'Oscuro',
  accent: '#46e79b',
  size: 'Normal',
  density: 'Normal',
  blocks: [],
  tags: {},
  notes: {},
  volumes: {},
  modes: Object.fromEntries(
    [
      ['Personal', '', 0],
      ['Gimnasio', '', 120],
      ['Conducción', '', 90],
      ['Fiesta', '', 115],
      ['Concentración', 'Ambient', 0],
      ['Descanso', '', 0],
    ].map(([k, genre, min]) => [k, { genre: String(genre), min: Number(min), volume: 0.8 }]),
  ),
  modules,
  interests: [],
  discovery: 50,
  studio: true,
}
