import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const rows = readFileSync(process.env.OUTPUT || 'reports/coverage.jsonl', 'utf8')
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l))
  .sort((a, b) => a.n - b.n)
const review = JSON.parse(readFileSync('reports/candidates.json', 'utf8'))
assert.equal(new Set(rows.map((r) => r.n)).size, 500)
const quote = (v: unknown) =>
  '"' +
  String(v ?? 'Sin medir')
    .replace(/^([+=@-])/, "'$1")
    .replaceAll('"', '""') +
  '"'
const header = [
  'Nº',
  'Estrato',
  'Artista',
  'Título',
  'Proveedor',
  'UTC',
  'HTTP',
  'Búsqueda (ms)',
  'Resultados (máx. 10)',
  'Coincidencias literales',
  'Referencia',
  'Perfil verificado',
  'ISRC',
  'Acceso técnico',
  'Duración declarada (s)',
  'Grabación exacta',
  'Audio completo',
  'España',
  'Anuncios',
  'Arranque (ms)',
  'Saltos',
  'Móvil',
  'Conclusión',
]
const output = [
  header,
  ...rows.map((r) => {
    const c = review.find((x: any) => x.n === r.n)
    return [
      r.n + 1,
      r.stratum,
      r.artist,
      r.title,
      r.provider,
      r.at,
      r.http,
      r.searchMs,
      r.hits,
      r.literal?.length,
      c?.source || '',
      c?.verified === false ? 'No' : c?.verified ? 'Sí' : '',
      c ? c.isrc || 'Ausente' : '',
      c?.access ? 'Sí' : c ? 'No' : '',
      c?.duration || '',
      r.verifiedRecording,
      r.complete,
      r.territoryES,
      r.ads,
      r.playMs,
      r.skips,
      r.mobile,
      c
        ? 'Atribución sin verificar'
        : r.hits
          ? 'Sin coincidencia literal en la página'
          : 'Sin resultados en la consulta',
    ]
  }),
]
writeFileSync(
  'reports/WAVE-Matriz-500.csv',
  '\ufeff' + output.map((row) => row.map(quote).join(';')).join('\r\n') + '\r\n',
)
