const major = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
const minor = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
const notes = 'Do Do♯ Re Mi♭ Mi Fa Fa♯ Sol Sol♯ La Si♭ Si'.split(' ')
const wheel = [
  [8, 3, 10, 5, 12, 7, 2, 9, 4, 11, 6, 1],
  [5, 12, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10],
]
export function compatible(a: string, b: string) {
  const x = parseInt(a),
    y = parseInt(b),
    gap = Math.abs(x - y)
  return x === y || (a.slice(-1) === b.slice(-1) && (gap === 1 || gap === 11))
}
export function analyze(data: Float32Array, sr: number) {
  const hop = Math.round(sr / 100),
    energy = [],
    bins = new Array(480).fill(0)
  let previous = 0
  for (let i = 0; i < data.length; i += hop) {
    let sum = 0,
      peak = 0
    for (let j = i; j < Math.min(i + hop, data.length); j++) {
      const v = data[j]
      sum += v * v
      peak = Math.max(peak, Math.abs(v))
    }
    const n = Math.floor((i / data.length) * bins.length)
    bins[n] = Math.max(peak, bins[n])
    const rms = Math.sqrt(sum / hop)
    energy.push(Math.max(0, rms - previous))
    previous = rms
  }
  let bpm = 0,
    best = 0
  for (let lag = 32; lag <= 86; lag++) {
    let sum = 0
    for (let i = lag; i < energy.length; i++)
      sum += energy[i] * (energy[i - lag] + 0.35 * (energy[i - lag * 2] || 0))
    if (sum > best) {
      best = sum
      bpm = Math.round((60 * sr) / hop / lag)
    }
  }
  // Sparse Goertzel analysis and Krumhansl-Schmuckler profiles. Always estimates.
  const chroma = new Array(12).fill(0),
    win = 4096
  for (let frame = 0; frame < 60; frame++) {
    const start = Math.floor(((data.length - win) * frame) / 60)
    if (start < 0) break
    const slice = new Float32Array(win)
    for (let i = 0; i < win; i++)
      slice[i] = data[start + i] * (0.5 - 0.5 * Math.cos((Math.PI * 2 * i) / win))
    for (let m = 36; m <= 83; m++) {
      let a = 0,
        b = 0
      const c = 2 * Math.cos((Math.PI * 2 * 440 * 2 ** ((m - 69) / 12)) / sr)
      for (const x of slice) {
        const v = x + c * a - b
        b = a
        a = v
      }
      chroma[m % 12] += Math.sqrt(Math.max(0, a * a + b * b - c * a * b))
    }
  }
  const mean = chroma.reduce((a, b) => a + b) / 12
  let score = 0,
    key = '',
    camelot = ''
  for (let mode = 0; mode < 2; mode++)
    for (let root = 0; root < 12; root++) {
      const template = mode ? minor : major,
        mu = template.reduce((a, b) => a + b) / 12
      let cross = 0,
        x = 0,
        y = 0
      for (let j = 0; j < 12; j++) {
        const v = chroma[(j + root) % 12] - mean,
          w = template[j] - mu
        cross += v * w
        x += v * v
        y += w * w
      }
      const corr = cross / Math.sqrt(x * y)
      if (corr > score) {
        score = corr
        key = notes[root] + (mode ? ' menor' : ' mayor')
        camelot = wheel[mode][root] + (mode ? 'A' : 'B')
      }
    }
  return { bins, key, camelot, bpm }
}
