/*
 * Elemento multimedia del motor de reproducción. Expone la parte de HTMLAudioElement que usa useEngine y
 * delega en un <audio> normal o en el reproductor oficial incrustado de YouTube (IFrame Player API).
 * El reproductor de YouTube permanece visible mientras suena, como exigen sus condiciones de uso.
 */
type Handler = ((e?: unknown) => void) | null
type YTState = -1 | 0 | 1 | 2 | 3 | 5

declare global {
  interface Window {
    YT?: any
    onYouTubeIframeAPIReady?: () => void
  }
}

let apiPromise: Promise<any> | undefined
function loadApi() {
  return (apiPromise ??= new Promise((ok, fail) => {
    if (window.YT?.Player) return ok(window.YT)
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      ok(window.YT)
    }
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    script.onerror = () => {
      apiPromise = undefined
      script.remove()
      fail(new Error('YouTube no disponible'))
    }
    document.head.append(script)
  }))
}

export class Media {
  private el = new Audio()
  private mode: 'audio' | 'yt' = 'audio'
  private yt: any
  private host?: HTMLDivElement
  private state: YTState = -1
  private vol = 1
  private timer = 0
  private token = 0
  private video = ''
  private meta = false
  private ytError: { code: number } | null = null
  private waiter?: { ok: () => void; fail: (e: Error) => void }
  private pauseListeners = new Set<() => void>()
  onplaying: Handler = null
  onerror: Handler = null
  onwaiting: Handler = null
  onloadedmetadata: Handler = null
  ontimeupdate: Handler = null
  onended: Handler = null
  ended = false

  constructor() {
    const e = this.el
    e.onplaying = (x) => this.mode === 'audio' && this.onplaying?.(x)
    e.onerror = (x) => this.mode === 'audio' && this.onerror?.(x)
    e.onwaiting = (x) => this.mode === 'audio' && this.onwaiting?.(x)
    e.onloadedmetadata = (x) => this.mode === 'audio' && this.onloadedmetadata?.(x)
    e.ontimeupdate = (x) => this.mode === 'audio' && this.ontimeupdate?.(x)
    e.onended = (x) => this.mode === 'audio' && this.onended?.(x)
    e.addEventListener('pause', () => this.mode === 'audio' && this.pauseListeners.forEach((f) => f()))
  }

  get embedded() {
    return this.mode === 'yt'
  }
  get paused() {
    return this.mode === 'yt' ? !(this.state === 1 || this.state === 3) : this.el.paused
  }
  get error() {
    return this.mode === 'yt' ? this.ytError : this.el.error
  }
  get seeking() {
    return this.mode === 'yt' ? false : this.el.seeking
  }
  get duration() {
    return this.mode === 'yt' ? this.yt?.getDuration?.() || NaN : this.el.duration
  }
  get currentTime() {
    return this.mode === 'yt' ? this.yt?.getCurrentTime?.() || 0 : this.el.currentTime
  }
  set currentTime(n: number) {
    if (this.mode === 'yt') this.yt?.seekTo?.(n, true)
    else this.el.currentTime = n
  }
  get volume() {
    return this.vol
  }
  set volume(v: number) {
    this.vol = v
    this.el.volume = v
    this.yt?.setVolume?.(Math.round(v * 100))
  }
  get src() {
    return this.el.src
  }
  set src(v: string) {
    this.drop()
    this.mode = 'audio'
    this.ended = false
    this.el.src = v
  }
  getAttribute(name: string) {
    return this.mode === 'yt' ? this.video : this.el.getAttribute(name)
  }
  removeAttribute(name: string) {
    this.drop()
    this.mode = 'audio'
    this.el.removeAttribute(name)
  }
  load() {
    if (this.mode === 'audio') this.el.load()
  }
  addEventListener(type: 'pause', fn: () => void) {
    if (type === 'pause') this.pauseListeners.add(fn)
  }
  removeEventListener(type: 'pause', fn: () => void) {
    if (type === 'pause') this.pauseListeners.delete(fn)
  }
  pause() {
    if (this.mode === 'yt') this.yt?.pauseVideo?.()
    else this.el.pause()
  }
  play(): Promise<void> {
    if (this.mode === 'audio') return this.el.play()
    this.yt?.playVideo?.()
    if (this.state === 1) return Promise.resolve()
    return new Promise((ok, fail) => {
      this.waiter = { ok, fail }
      setTimeout(() => {
        if (this.waiter?.ok !== ok) return
        this.waiter = undefined
        fail(Object.assign(new Error('Reproducción bloqueada por el navegador'), { name: 'NotAllowedError' }))
      }, 10000)
    })
  }

  /** Reproduce un vídeo de YouTube con el reproductor oficial incrustado. */
  async playVideo(id: string) {
    const token = ++this.token
    this.stopTimer()
    this.el.pause()
    this.el.removeAttribute('src')
    this.mode = 'yt'
    this.video = id
    this.state = -1
    this.ended = false
    this.meta = false
    this.ytError = null
    const host = this.mount()
    host.hidden = false
    let YT: any
    try {
      YT = await loadApi()
    } catch {
      if (token === this.token) this.fail(0)
      return
    }
    if (token !== this.token) return
    if (this.yt) {
      this.yt.loadVideoById(id)
      return
    }
    const slot = document.createElement('div')
    ;(host.querySelector('.ytStage') ?? host).replaceChildren(slot)
    await new Promise<void>((ready) => {
      this.yt = new YT.Player(slot, {
        width: '100%',
        height: '100%',
        videoId: id,
        host: 'https://www.youtube-nocookie.com',
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1, origin: location.origin },
        events: {
          onReady: () => {
            this.yt.setVolume(Math.round(this.vol * 100))
            this.lowQuality()
            ready()
          },
          onStateChange: (e: { data: YTState }) => this.change(e.data),
          onError: (e: { data: number }) => this.fail(e.data),
        },
      })
    })
  }

  /** Mejor esfuerzo: YouTube puede ignorar la petición de calidad. */
  private lowQuality() {
    try {
      this.yt?.setPlaybackQuality?.('small')
    } catch {
      /* sin efecto */
    }
  }
  private mount() {
    if (!this.host) {
      const h = document.createElement('div')
      h.className = 'ytHost'
      h.setAttribute('role', 'region')
      h.setAttribute('aria-label', 'Reproductor de YouTube')
      h.hidden = true
      const stage = document.createElement('div')
      stage.className = 'ytStage'
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'ytToggle'
      const sync = () => {
        const big = h.classList.contains('big')
        b.textContent = big ? 'Reducir' : 'Ampliar vídeo'
        b.setAttribute('aria-expanded', String(big))
      }
      b.onclick = () => {
        h.classList.toggle('big')
        sync()
      }
      sync()
      h.append(stage, b)
      document.body.append(h)
      this.host = h
    }
    return this.host
  }
  private stopTimer() {
    clearInterval(this.timer)
    this.timer = 0
  }
  private drop() {
    this.token++
    this.stopTimer()
    this.video = ''
    this.state = -1
    this.waiter = undefined
    if (this.yt) {
      try {
        this.yt.stopVideo()
      } catch {
        /* El reproductor puede no estar listo todavía. */
      }
    }
    if (this.host) this.host.hidden = true
  }
  private change(s: YTState) {
    if (this.mode !== 'yt') return
    this.state = s
    if (s === 1 || s === 3) {
      if (!this.meta && this.yt?.getDuration?.() > 0) {
        this.meta = true
        this.onloadedmetadata?.()
      }
    }
    if (s === 1) {
      this.ended = false
      this.lowQuality()
      this.waiter?.ok()
      this.waiter = undefined
      if (!this.timer) this.timer = window.setInterval(() => this.ontimeupdate?.(), 250)
      this.onplaying?.()
    } else if (s === 3) {
      this.onwaiting?.()
    } else if (s === 2) {
      this.stopTimer()
      this.pauseListeners.forEach((f) => f())
    } else if (s === 0) {
      this.stopTimer()
      this.ended = true
      this.onended?.()
    }
  }
  private fail(code: number) {
    if (this.mode !== 'yt') return
    this.stopTimer()
    this.ytError = { code }
    this.onerror?.()
  }
}
