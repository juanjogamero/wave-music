import assert from 'node:assert/strict'
import { makeAuthorizedYtdlp } from '../api/authorized-ytdlp.ts'
import { openTrack } from '../src/openmusic.ts'
// Public CC BY recording previously tested in the native player.
// No downloads, cookies, account credentials or restricted extractors.
const url='https://api.openverse.org/v1/audio/30fc05fb-b630-404c-8d63-70ee98ad77db/?format=json'
const response=await fetch(url,{signal:AbortSignal.timeout(15000)})
assert(response.ok,'Ficha Openverse no disponible')
const recording=await response.json()
const row=openTrack(recording)
assert(row && row.track.licenseUrl==='https://creativecommons.org/licenses/by/3.0/' &&
  row.track.link==='https://www.jamendo.com/track/225617' &&
  row.audio==='https://prod-1.storage.jamendo.com/?trackid=225617&format=mp32','La grabación de prueba ha cambiado')
const provider=makeAuthorizedYtdlp([{approved:true,rights:'CC BY 3.0 declarada en la ficha de control de Jamendo/Openverse',
  territories:['ES'],expiresAt:new Date(Date.now()+3600000).toISOString(),recording}])
const search=await provider.adapter.search(row.track.artist,0)
assert.equal(search.tracks.length,1)
const urls=await provider.playback.resolve(search.tracks[0])
assert.deepEqual(urls,[row.audio],'La comprobación real de yt-dlp no ha validado el MP3 autorizado')
console.log('yt-dlp: búsqueda, revalidación y resolución de grabación abierta verificadas')
