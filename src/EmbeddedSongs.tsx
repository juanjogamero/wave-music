import { useState } from 'react'
import { Disc3, Play } from 'lucide-react'
import { nameMatches, searchMatches } from './unified.ts'
import { norm } from './identity.ts'
import { Modal } from './ui.tsx'
import { useWave } from './context.ts'
import { useDevice } from './device.ts'
import { time } from './client.ts'

// Public artist-supplied Audiomack players checked on 2026-12-14.
// This is a small curated pilot, NOT a global catalogue or native audio transport.
// The provider controls territorial access, ads, login, and actual playback.
const records = [
  ['yanblock', 'yeye-4790145', 'Yan Block', 'YEYE', 176],
  ['yanblock', '444', 'Yan Block & Panda Black', '444', 176],
  ['yanblock', '111-7435785', 'Yan Block', '111', 154],
  ['yanblock', '222-9999611', 'Yan Block', '222', 115],
  ['yanblock', '666-3219115', 'Yan Block, Cris Mj & Panda Black', '666', 141],
  ['yanblock', 'talento-2829527', 'Yan Block & Panda Black', 'Talento', 151],
  ['yanblock', 'suerte-0804984', 'Yan Block, RaiNao & Slow Jamz', 'SUERTE', 194],
  ['theyounggypsy', 'jaquemate-9605370', 'JC Reyes', 'JAQUEMATE', 170],
  ['theyounggypsy', '2xll-9441163', 'JC Reyes, YOVNGCHIMI & Slayter', '2xLL', 179],
  ['theyounggypsy', 'va-bien', 'JC Reyes, Big Papa313, Rich The Kid', 'VA BIEN', 179],
  ['theyounggypsy', 'te-amo-7501032', 'JC Reyes & Uve', 'TE AMO', 124],
] as const
export type EmbeddedSong = {
  id: string
  artist: string
  title: string
  seconds: number
  embed: string
}
export function findEmbeddedSongs(query: string, blocks: string[] = []): EmbeddedSong[] {
  if (query.trim().length < 2) return []
  return records
    .map(([account, slug, artist, title, seconds]) => ({
      id: 'audiomack:' + account + '/' + slug, artist, title, seconds,
      embed: 'https://audiomack.com/embed/' + account + '/song/' + slug,
    }))
    .filter((t) => (searchMatches(query, [t.artist, t.title]) ||
      (t.id.startsWith('audiomack:yanblock/') && norm(query).replaceAll(' ', '') === 'yanblock') ||
      (t.id.startsWith('audiomack:theyounggypsy/') && norm(query).replaceAll(' ', '') === 'jcreyes')) &&
      !blocks.some((b) => b === t.id || (!!b.trim() && nameMatches(t.artist, b))))
}

export function EmbeddedSongs({ songs }: { songs: EmbeddedSong[] }) {
  const { p, s } = useWave()
  const device = useDevice()
  const [selected, select] = useState<EmbeddedSong | null>(null)
  // The provider does not supply reliable explicit-content flags for this pilot.
  if (!device.explicit || s.prefs.clean || !songs.length) return null
  return (
    <section className="embeddedSongs" aria-label="Audio integrado de Audiomack">
      <div className="embeddedHeading">
        <h3>Audiomack</h3>
        <span className="badge">{songs.length} canciones</span>
      </div>
      <p className="subtle">
        Reproductor oficial dentro de WAVE · puede haber anuncios o restricciones del proveedor.
      </p>
      <div className="embeddedList">
        {songs.map((t) => (
          <button className="embeddedSong" type="button" key={t.id}
            aria-label={'Abrir reproductor de ' + t.title + ' · ' + t.artist}
            onClick={() => {
              if (p.playing) p.toggle()
              select(t)
            }}>
            <span className="embeddedArt" aria-hidden="true"><Disc3 size={22} /></span>
            <span className="embeddedInfo">
              <b title={t.title}>{t.title}</b>
              <small title={t.artist}>{t.artist}</small>
            </span>
            <span className="embeddedSource" aria-hidden="true">Audiomack</span>
            <span className="embeddedDuration">{time(t.seconds)}</span>
            <span className="embeddedPlay" aria-hidden="true"><Play size={18} /></span>
          </button>
        ))}
      </div>
      {selected && (
        <Modal title={selected.title + ' · Audiomack'} close={() => select(null)} className="embeddedDialog">
          <p>{selected.artist}</p>
          <p className="subtle">Pulsa reproducir en el reproductor oficial. Audiomack controla la disponibilidad, privacidad y publicidad; no entra en la cola de audio nativa.</p>
          <iframe
            title={'Reproductor de ' + selected.title + ' en Audiomack'}
            src={selected.embed}
            width="100%"
            height={252}
            className="embeddedFrame"
            allow="autoplay; encrypted-media"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </Modal>
      )}
    </section>
  )
}
