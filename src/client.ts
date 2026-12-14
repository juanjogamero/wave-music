export const personal = import.meta.env.MODE === 'personal'
const root = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '')
export const token = () => sessionStorage.getItem('wave.auth') || ''
export const forget = () => {
  sessionStorage.removeItem('wave.auth')
  location.replace(location.pathname)
  location.reload()
}
export async function api<T = any>(url: string, body?: unknown): Promise<T> {
  if (personal) return (await import('./personal.ts')).local(url, body)
  const bearer = token()
  const r = await fetch(root + '/' + url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(url.startsWith('radar') ? 60000 : 30000),
  }).catch(() => {
    throw Error('No hay conexión con el servidor de WAVE')
  })
  if (r.status === 401 && bearer) forget()
  const data = await r.json().catch(() => null)
  if (!r.ok || !data) throw Error(data?.error || 'No se pudo completar la solicitud')
  return data
}
export function live(refresh: () => void) {
  if (personal) {
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }
  let ws: WebSocket,
    timer: number,
    closed = false,
    delay = 1500
  const open = () => {
    const url = new URL(root + '/live', location.href)
    url.protocol = url.protocol.replace('http', 'ws')
    ws = new WebSocket(url)
    ws.onopen = () => {
      ws.send(token())
      delay = 1500
    }
    ws.onmessage = () => refresh()
    ws.onclose = () => {
      if (!closed) {
        timer = window.setTimeout(open, delay)
        delay = Math.min(30000, delay * 2)
      }
    }
  }
  open()
  window.addEventListener('online', refresh)
  window.addEventListener('focus', refresh)
  return () => {
    closed = true
    ws.close()
    clearTimeout(timer)
    window.removeEventListener('online', refresh)
    window.removeEventListener('focus', refresh)
  }
}
export const go = (page: string) => {
  location.hash = page
}
export const link = (page: string) => location.origin + location.pathname + '#' + page
export const time = (v: number) =>
  Math.floor((v || 0) / 60) + ':' + String(Math.floor((v || 0) % 60)).padStart(2, '0')
export const unique = <T extends { id: string }>(xs: T[]) =>
  Array.from(new Map(xs.map((t) => [t.id, t])).values())
export const genres = [
  'Electronic',
  'Hip-Hop/Rap',
  'Pop',
  'Latin',
  'House',
  'Techno',
  'Drum & Bass',
  'Rock',
  'Ambient',
  'Dubstep',
]
export function saveFile(data: unknown, name: string) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
