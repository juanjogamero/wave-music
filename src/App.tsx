import { useDevice } from './device.ts'
import { personal } from './client.ts'
import { useEffect, useRef, useState, lazy, Suspense } from 'react'
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  House,
  Search,
  LibraryBig,
  Heart,
  Compass,
  Users,
  ChartNoAxesCombined,
  Clock3,
  Plus,
  X,
  Settings,
  ListMusic,
  SlidersHorizontal,
  Radio,
  Shield,
  Headphones,
  Inbox,
  Disc3,
  AudioLines,
} from 'lucide-react'
import { MotionConfig, motion } from 'motion/react'
import { api, go, unique } from './client.ts'
import type { Track, List } from './model.ts'
import { Context } from './context.ts'
import type { Data, PageContext } from './context.ts'
import { useEngine, Player, Queue } from './player.tsx'
import { Art, Brand, Icon, Modal, Loading } from './ui.tsx'
import { Home, SearchPage, Collection, TrackMenu, ListEdit, Rows } from './Music.tsx'
import { CatalogReview } from './CatalogReview.tsx'
const Community = lazy(() => import('./Community.tsx')),
  Account = lazy(() => import('./Account.tsx')),
  Studio = lazy(() => import('./Studio.tsx')),
  Admin = lazy(() => import('./Admin.tsx'))
function linkedQuery(page: string) {
  if (!/^(youtube|search|audio|music-artist)\//.test(page)) return ''
  try {
    return decodeURIComponent(page.split('/')[page.startsWith('music-artist/')?2:1]||'').slice(0, 120)
  } catch {
    return ''
  }
}
const route = () => location.hash.slice(1) || 'home'
const nav = [
  ['home', 'Inicio', House],
  ['explore', 'Explorar', Compass],
    ['radar', 'Novedades', Bell],
  ['community', 'WAVE Connect', Users],
  ['party', 'WAVE Party', Radio],
  ['stats', 'Estadísticas', ChartNoAxesCombined],
  ['settings', 'Configuración', Settings],
] as const
const bottom = [
  ['home', 'Inicio', House],
  ['search', 'Buscar', Search],
  ['library', 'Biblioteca', LibraryBig],
  personal ? (['radar', 'Radar', Bell] as const) : (['community', 'Connect', Users] as const),
  ['settings', 'Cuenta', Settings],
] as const
export function App({ s, refresh }: { s: Data; refresh: () => Promise<void> }) {
  const [page, setPage] = useState(route),
    [query, setQ] = useState(() => linkedQuery(route())),
    [hot, setHot] = useState<Track[]>([]),
    [radar, setRadar] = useState<Track[]>([]),
    [loading, load] = useState(true),
    [problem, err] = useState(''),
    [toast, setToast] = useState(''),
    [menu, openMenu] = useState<Track>(),
    [editing, setEdit] = useState<{ list?: List; ids: string[] }>(),
    [account, setAccount] = useState(false),
    [side, setSide] = useState(245),
    [mode, setMode] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null),
    main = useRef<HTMLElement>(null),
    timer = useRef(0)
  const alert = (msg: string) => {
    setToast(msg)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(''), 3800)
  }
  const device = useDevice()
  const p = useEngine(s, alert, refresh, hot),
    [section, id] = page.split('/')
  function search(q: string) {
    setQ(q)
    go(section === 'audio' ? 'audio' : personal ? 'search' : section === 'catalog-review' ? 'catalog-review' : 'search')
  }
  useEffect(() => {
    const change = () => {
      setPage(route())
      if (linkedQuery(route())) setQ(linkedQuery(route()))
      setAccount(false)
      setMode(false)
      p.setFull(false)
      if (innerWidth < 1000) p.setPanel('')
      main.current?.scrollTo(0, 0)
    }
    const key = (e: KeyboardEvent) => {
      if (device.shortcuts && (e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        go('search')
        searchRef.current?.focus()
      }
      if (e.key === 'Escape') {
        setAccount(false)
        setMode(false)
      }
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('hashchange', change)
      window.removeEventListener('keydown', key)
    }
  }, [device.shortcuts])
  async function retry() {
    load(true)
    err('')
    try {
      if (personal) { setHot([]); return }
      if (!s.available.audius) {
        setHot([])
        err('Audius está desactivado.')
        return
      }
      setHot((await api('catalog')).tracks)
    } catch (e) {
      err((e as Error).message)
    } finally {
      load(false)
    }
  }
  async function sync() {
    try {
      const info = await api('radar', {})
      setRadar(await api('radar'))
      alert(info.errors ? 'Actualización parcial. Inténtalo más tarde.' : 'Radar actualizado')
    } catch (e) {
      alert((e as Error).message)
    }
  }
  useEffect(() => {
    void retry()
  }, [s.available.audius])
  useEffect(() => {
    if (personal) return
    void api<Track[]>('radar')
      .then(setRadar)
      .catch(() => {})
  }, [s.follows.length, section === 'radar'])
  async function act(key: string, d: any) {
    try {
      const r = await api('action/' + key, d)
      if (key !== 'erase') await refresh()
      return r
    } catch (e) {
      alert((e as Error).message)
      await refresh()
      return null
    }
  }
  const cfg = s.prefs
  const all = unique([...hot, ...radar, ...s.tracks])
  const ctx: PageContext = {
    s,
    p,
    all,
    hot,
    radar,
    loading,
    problem,
    retry,
    sync,
    act,
    settings: (changes, name = s.me.name) =>
      act('prefs', { prefs: { ...s.prefs, ...changes }, name, rev: s.rev }),
    alert,
    query,
    search,
    menu: openMenu,
    edit: (list, ids = []) => setEdit({ list, ids }),
    like: (t) => void act('like', { id: t.id, on: !s.likes.includes(t.id) }),
    artist: (t) =>
      t.source === 'Archive' ? go('archive/' + t.ref) : go('artist/' + t.source + '/' + t.artistId),
    follow: (t) =>
      void act('follow', {
        id: t.id,
        on: !s.follows.some((f) => f.id === t.artistId && f.source === t.source),
      }),
    refresh,
  }
  const dj = s.me.role === 'dj' && cfg.studio
  const show = (path: string) => section === path
  const menuLinks = (
    <>
      {dj && (
        <a href="#studio">
          <SlidersHorizontal />
          WAVE Studio
        </a>
      )}
      {s.me.role === 'admin' && (
        <a href="#admin">
          <Shield />
          Administración
        </a>
      )}
      {!personal && (
        <a href="#inbox">
          <Inbox />
          Bandeja musical
        </a>
      )}
      <a href="#settings">
        <Settings />
        Configuración
      </a>
    </>
  )
  const body = () => {
    if (personal && show('audio')) return <><p className="waveOpenNote">Audio de Audius y lanzamientos de Archive con licencia compatible. Reproduce las pistas disponibles con el reproductor de WAVE.</p><SearchPage explore={false} /></>
    if (!personal && ['audio','search','explore','youtube','catalog-review','music-artist'].includes(section)) return <SearchPage key={show('music-artist')?page:'audio-search'} explore={show('explore')} audioOnly />
    if (show('music-artist')) {
      let hint='';try{hint=decodeURIComponent(page.split('/')[2]||'').slice(0,120)}catch{}
      return <CatalogReview view="artist" artistId={id} artistHint={hint} />
    }
    if (personal && (show('catalog-review') || ['home', 'search', 'explore', 'youtube', 'radar'].includes(section))) return <CatalogReview view={section} />
    if (show('home')) return <Home />
    if (show('explore') || show('search') || show('youtube'))
      return <SearchPage explore={show('explore')} />
    if (show('settings') || show('stats') || show('memories')) return <Account tab={section} />
    if (show('community') || show('party') || show('join') || show('inbox'))
      return personal ? <Home /> : <Community tab={section} id={id} />
    if (show('studio') && dj) return <Studio />
    if (show('admin') && s.me.role === 'admin') return <Admin />
    return <Collection key={page} page={page} />
  }
  return (
    <MotionConfig reducedMotion={device.lessMotion ? 'always' : 'user'}>
      <Context.Provider value={ctx}>
        <div
          className={
            'shell ' +
            (device.lessMotion ? 'still ' : '') +
            (device.contrast ? 'contrast ' : '') +
            (device.simple ? 'simple ' : '') +
            (p.current ? 'hasTrack ' : '') +
            (p.panel ? 'withPanel ' : '') +
            (cfg.theme === 'Claro' ? 'light ' : cfg.theme === 'OLED' ? 'oled ' : '') +
            (cfg.density === 'Compacta' ? 'compact ' : cfg.density === 'Amplia' ? 'airy ' : '')
          }
          style={
            {
              '--accent': cfg.accent,
              '--side': side + 'px',
              '--art': (cfg.size === 'Pequeña' ? 128 : cfg.size === 'Grande' ? 210 : 161) + 'px',
            } as any
          }
        >
          <header className="top">
            <a href="#home">
              <Brand />
            </a>
            <div className="topMiddle">
              <div className="desktopHistory">
                <Icon title="Atrás" onClick={() => history.back()}>
                  <ChevronLeft />
                </Icon>
                <Icon title="Adelante" onClick={() => history.forward()}>
                  <ChevronRight />
                </Icon>
              </div>
              <div className="searchbox">
                <Search />
                <input
                  ref={searchRef}
                  type="search"
                  placeholder="¿Qué quieres escuchar?"
                  aria-label="Buscar música"
                  value={query}
                  onFocus={() => go('search')}
                  onChange={(e) => search(e.target.value)}
                />
                {device.shortcuts && <kbd>Ctrl K</kbd>}
              </div>
            </div>
            <div className="topSide">
              <button className="mode" onClick={() => setMode(!mode)}>
                <Headphones />
                {cfg.mode}
                <ChevronDown />
              </button>
              <Icon title="Novedades" onClick={() => go('radar')}>
                <Bell />
              </Icon>
              <button
                aria-label={s.me.name[0].toUpperCase() + ', mi cuenta'}
                className="avatar"
                onClick={() => setAccount(!account)}
              >
                {s.me.name.slice(0, 1).toUpperCase()}
              </button>
            </div>
            {account && (
              <>
                <button aria-label="Cerrar menú" className="scrim" onClick={() => setAccount(false)} />
                <div className="drop" onClick={() => setAccount(false)}>
                  <b>{s.me.name}</b>
                  {menuLinks}
                  <a href="#stats">
                    <ChartNoAxesCombined />
                    Estadísticas
                  </a>
                  {!personal && (
                    <a href="#party">
                      <Radio />
                      WAVE Party
                    </a>
                  )}
                </div>
              </>
            )}
          </header>
          <aside className="side">
            <nav>
              {nav
                .filter(([r]) => !personal || !['community', 'party'].includes(r))
                .map(([r, label, I]) => (
                  <a key={r} className={show(r) ? 'selected' : ''} href={'#' + r}>
                    <I />
                    {label}
                  </a>
                ))}
              {dj && (
                <a className={show('studio') ? 'selected' : ''} href="#studio">
                  <SlidersHorizontal />
                  WAVE Studio
                </a>
              )}
            </nav>
            <div className="shelf">
              <div className="line">
                <a href="#library">
                  <LibraryBig />
                  Tu biblioteca
                </a>
                <Icon title="Crear playlist" onClick={() => ctx.edit()}>
                  <Plus />
                </Icon>
              </div>
              <a href="#likes" className="item">
                <span className="tile heart">
                  <Heart fill="white" />
                </span>
                <span>
                  Me gusta
                  <small>
                    {s.likes.length} {s.likes.length === 1 ? 'canción' : 'canciones'}
                  </small>
                </span>
              </a>
              <a href="#history" className="item">
                <span className="tile">
                  <Clock3 />
                </span>
                <span>
                  Historial<small>Últimas escuchas</small>
                </span>
              </a>
              {s.lists.map((l) => (
                <a
                  className={'item ' + (id === l.id ? 'selected' : '')}
                  key={l.id}
                  href={'#list/' + l.id}
                >
                  <Art t={all.find((t) => t.id === l.ids[0])} />
                  <span>
                    {l.name}
                    <small>
                      {l.folder || (l.rule ? 'Inteligente' : 'Playlist')} · {l.ids.length}
                    </small>
                  </span>
                </a>
              ))}
              {!s.lists.length && (
                <button className="create" onClick={() => ctx.edit()}>
                  <Plus /> Nueva playlist
                </button>
              )}
            </div>
            <button className="user" onClick={() => go('settings')}>
              <span className="avatar">{s.me.name[0].toUpperCase()}</span>
              <span>
                {s.me.name}
                <small>
                  {s.me.role === 'admin'
                    ? 'Administrador'
                    : s.me.role === 'dj'
                      ? personal
                        ? 'DJ · Biblioteca local'
                        : 'Perfil DJ'
                      : 'Perfil privado'}
                </small>
              </span>
              <Settings />
            </button>
          </aside>
          <div
            className="resize"
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                setSide(Math.min(340, Math.max(207, e.clientX - 10)))
            }}
          />
          <main ref={main} className="content">
            <Suspense fallback={<Loading />}>
              <motion.div
                key={section}
                initial={{ opacity: 0.6, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.15 }}
              >
                {body()}
              </motion.div>
            </Suspense>
            <div className="footnote">
              <AudioLines size={17} /> WAVE Music · Catálogo parcial
              {personal && ' · Biblioteca local'}
            </div>
          </main>
          {p.panel && (
            <aside className="panel">
              <div className="line">
                <h3>{p.panel}</h3>
                <Icon title="Cerrar panel" onClick={() => p.setPanel('')}>
                  <X />
                </Icon>
              </div>
              {p.panel === 'Cola' ? (
                <Queue p={p} />
              ) : (
                p.current && (
                  <>
                    <Art t={p.current} className="panelArt" />
                    <h2>{p.current.title}</h2>
                    <button className="subtle" onClick={() => ctx.artist(p.current!)}>
                      {p.current.artist}
                    </button>
                    <p>
                      {[
                        p.current.genre,
                        p.current.year,
                        p.current.bpm && p.current.bpm + ' BPM',
                        p.current.key,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    <a className="source" href={p.current.link} target="_blank" rel="noreferrer">
                      Abrir en {p.current.source} ↗
                    </a>
                    <h3>Siguiente</h3>
                    <Rows tracks={p.queue.slice(p.index + 1, p.index + 4)} small />
                    <button className="btn" onClick={() => p.setPanel('Cola')}>
                      <ListMusic /> Ver cola
                    </button>
                  </>
                )
              )}
            </aside>
          )}
          <Player
            p={p}
            liked={s.likes.includes(p.current?.id || '')}
            like={() => p.current && ctx.like(p.current)}
          />
          <nav className="bottom">
            {bottom.map(([r, label, I]) => (
              <a key={r} className={show(r) ? 'selected' : ''} href={'#' + r}>
                <I />
                {label}
              </a>
            ))}
          </nav>
          {menu && <TrackMenu t={menu} close={() => openMenu(undefined)} />}
          {editing && (
            <ListEdit list={editing.list} ids={editing.ids} close={() => setEdit(undefined)} />
          )}
          {mode && (
            <Modal title="Modo de escucha" close={() => setMode(false)}>
              <div className="stack">
                {Object.keys(cfg.modes).map((k) => (
                  <button
                    key={k}
                    className={'btn ' + (k === cfg.mode ? 'accent' : '')}
                    onClick={() => {
                      void ctx.settings({ mode: k })
                      setMode(false)
                    }}
                  >
                    {k}
                  </button>
                ))}
                <a href="#settings" onClick={() => setMode(false)}>
                  Personalizar modos →
                </a>
              </div>
            </Modal>
          )}
          {toast && (
            <div role="status" className="toast">
              {toast}
            </div>
          )}
        </div>
      </Context.Provider>
    </MotionConfig>
  )
}
