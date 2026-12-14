import { Resvg } from '@resvg/resvg-js'
import { readFileSync, writeFileSync } from 'node:fs'
const svg = readFileSync('public/mark.svg', 'utf8')
for (const [key, width] of Object.entries({
  apple: 180,
  'wave-192': 192,
  'wave-512': 512,
  maskable: 512,
})) {
  const image =
    key === 'maskable'
      ? svg.replace('rx="22"', 'rx="0"').replace('<path', '<path transform="translate(9 9) scale(.82)"')
      : svg
  writeFileSync(
    'public/' + key + '.png',
    new Resvg(image, { fitTo: { mode: 'width', value: width } }).render().asPng(),
  )
}
