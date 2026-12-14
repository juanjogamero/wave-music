import { useState } from 'react'
import { standard, updateDevice, useDevice, type Device } from './device.ts'
import { useWave } from './context.ts'
import { norm } from './identity.ts'
import { Search } from 'lucide-react'
const groups: [string, [keyof Device, string, string][]][] = [
  [
    'Reproducción',
    [
      ['autoplay', 'Reproducción automática', 'Continúa con recomendaciones al terminar la cola.'],
      [
        'explicit',
        'Permitir contenido explícito',
        'Al desactivarlo se omiten las pistas marcadas como explícitas. Algunas no tienen clasificación.',
      ],
      [
        'jumpBack',
        'Reiniciar al pulsar anterior',
        'Tras tres segundos, vuelve al inicio antes de cambiar de canción.',
      ],
      ['keepVolume', 'Recordar el volumen', 'Recupera el último nivel al abrir WAVE en este navegador.'],
    ],
  ],
  [
    'Inicio y descubrimiento',
    [
      ['showHero', 'Destacado del día', 'Muestra la portada destacada de Audius.'],
      ['showMixes', 'Mixes por género', 'Explora selecciones actualizadas de distintos estilos.'],
      ['showArtists', 'Artistas en tendencia', 'Incluye accesos directos a sus páginas en Inicio.'],
      [
        'recentSearch',
        'Guardar búsquedas recientes',
        'Solo en este navegador. Al desactivarlo se borra la lista.',
      ],
    ],
  ],
  [
    'Ahorro de datos y accesibilidad',
    [
      [
        'compactArt',
        'Ahorro de datos',
        'Evita las cargas automáticas de mixes y usa miniaturas cuando existan.',
      ],
      [
        'simple',
        'Ocultar fondos de portada',
        'Reduce las imágenes decorativas en el reproductor y en Inicio.',
      ],
      ['lessMotion', 'Reducir movimiento', 'Evita las transiciones y el desplazamiento animado.'],
      ['contrast', 'Aumentar contraste', 'Refuerza el texto secundario y las divisiones.'],
      [
        'shortcuts',
        'Atajos de teclado',
        'Espacio para pausar, Alt + → para avanzar y Ctrl o ⌘ + K para buscar.',
      ],
    ],
  ],
]
export function Options() {
  const d = useDevice(),
    { s, settings, alert } = useWave()
  const [q, setQ] = useState('')
  const match = (...v: string[]) => norm(v.join(' ')).includes(norm(q))
  const filtered = groups
    .map(([label, rows]) => ({ label, rows: rows.filter(([, a, b]) => match(label, a, b)) }))
    .filter((x) => x.rows.length)
  return (
    <section className="options">
      <label className="findOption">
        <Search size={18} />
        <input
          aria-label="Buscar ajustes del dispositivo"
          type="search"
          placeholder="Buscar ajustes de este dispositivo"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>
      {!filtered.length && <p>No hay ajustes que coincidan.</p>}
      {filtered.map(({ label, rows }) => (
        <section key={label}>
          <h2>{label}</h2>
          {rows.map(([k, a, b]) => (
            <label className="option" key={k}>
              <span>
                {a}
                <small>{b}</small>
              </span>
              <input
                aria-label={a}
                role="switch"
                type="checkbox"
                checked={d[k]}
                onChange={(e) => updateDevice({ ...d, [k]: e.target.checked })}
              />
            </label>
          ))}
        </section>
      ))}
      {!q && (
        <>
          <div className="actions">
            <button
              className="btn"
              onClick={() => {
                localStorage.removeItem('wave.queries')
                alert('Búsquedas borradas')
              }}
            >
              Borrar búsquedas
            </button>
            <button
              className="btn"
              onClick={() => {
                if (confirm('¿Restablecer los ajustes del dispositivo? Tu biblioteca se conserva.'))
                  updateDevice(standard)
              }}
            >
              Restablecer ajustes
            </button>
          </div>
          {s.prefs.blocks.length > 0 && (
            <details>
              <summary>Excluidos de las recomendaciones · {s.prefs.blocks.length}</summary>
              {s.prefs.blocks.map((x) => (
                <div key={x} className="line">
                  <span>{s.tracks.find((t) => t.id === x)?.title || x}</span>
                  <button
                    className="btn"
                    onClick={() => settings({ blocks: s.prefs.blocks.filter((k) => k !== x) })}
                  >
                    Volver a recomendar
                  </button>
                </div>
              ))}
            </details>
          )}
          <details>
            <summary>Calidad de audio y almacenamiento</summary>
            <p>
              El proveedor elige la calidad de cada pista. WAVE no guarda el audio para escuchar sin
              conexión. El navegador conserva la interfaz y los ajustes. El ecualizador de Studio solo se
              aplica a archivos propios.
            </p>
          </details>
        </>
      )}
    </section>
  )
}
