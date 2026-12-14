import { analyze } from './dsp.ts'
self.onmessage = (e) => self.postMessage(analyze(e.data.data, e.data.sr))
