# Registro de cambios

## Reproductor de YouTube plegable

- El reproductor incrustado empieza en miniatura (200×200, el mínimo de YouTube) y un botón «Ampliar vídeo» lo agranda; no se oculta.
- Se solicita calidad baja (`setPlaybackQuality`), sin garantía: YouTube puede ignorarla. Plegar no reduce el consumo de datos.

## Sin publicar · 15 de diciembre de 2026 (iTunes)

- searchCatalog descarta las filas de YouTube que repiten una canción ya listada por otro catálogo (mismo título base, artista y duración ±6 s, misma versión). Conserva la fila con mejor portada y metadatos; su reproducción busca el vídeo igualmente. Prueba: tests/unit/youtube-duplicates.test.ts.
- Se añade el modo WAVE_YOUTUBE_EMBED=1: yt-dlp solo busca en YouTube (--flat-playlist) y el navegador reproduce el vídeo con el IFrame oficial (src/media.ts, que mantiene la interfaz de audio del motor). La API devuelve `embeds` (hasta tres IDs de vídeo) en /api/v1/playback/resolve cuando no hay audio directo; no se extrae audio ni se retransmite. Motivo: YouTube bloquea la extracción desde la IP del VPS ("Sign in to confirm you're not a bot"). Verificado: tipos, 89 pruebas unitarias, compilación y una prueba de la clase Media con una API de YouTube simulada en Chromium. Pendiente: reproducción real en el VPS y e2e (Chromium de Playwright no disponible en el entorno de desarrollo).
- Se añade api/itunes.ts: búsqueda de canciones, artistas y álbumes en la API pública de iTunes (ES), fichas de artista y álbum con portadas y reproducción de la preescucha oficial de 30 s (previewUrl, solo dominios de Apple). Activo salvo WAVE_ITUNES=0. Las pistas llevan preview=true y la interfaz lo indica. No hay audio completo de este catálogo. Sustituye, por decisión del propietario, la exclusión de iTunes para audio de API_INTEGRATIONS.md. Pruebas con respuestas simuladas; sin comprobar contra Apple desde el entorno de desarrollo.

## Sin publicar · 15 de diciembre de 2026

- Se añade api/ytdlp-search.ts: búsqueda en YouTube con yt-dlp (ytsearch) y resolución de la URL de audio. Apagado por defecto; se activa con WAVE_YTDLP_SEARCH=1. Es una decisión expresa del propietario para uso personal y local, que prevalece sobre la regla anterior de no extraer audio de YouTube. No se guarda audio ni se persiste la URL firmada. Pruebas unitarias con ejecutor simulado. No se ha podido probar contra YouTube desde el entorno de desarrollo (red sin acceso); queda pendiente la comprobación en la máquina del propietario.

## 0.1.0 · 14 de diciembre de 2026

- Se recuperó el DOCX original tras fallar la primera transferencia. Se cotejaron 16 páginas. Se dio prioridad a las últimas decisiones de proveedor y al encargo de construir software ejecutable.
- Se implementaron la SPA, el servidor, el esquema PostgreSQL, acceso cerrado, listas, reproducción, estadísticas, Connect, grupos, Party, Studio, panel y mecanismos de despliegue con publicación bloqueada.
- Se investigaron las fuentes y se hicieron 500 búsquedas de referencia. Se retuvieron cinco coincidencias que no podían acreditarse. Se probó una pista independiente y quedó registrado el arranque por encima del objetivo.
- La búsqueda directa de álbumes devolvió 404. La sustitución por la consulta conjunta y la lectura de pistas de playlist devolvió datos reales. MusicBrainz devolvió 403 en el entorno de ejecución.
- Se corrigieron imports de web-push y de la fuente Inter. Chromium del sistema no disponía de binario y la descarga de Playwright devolvió 403. Se usó un binario Chromium 158 preparado para ejecución sin ventana. El primer transporte falló por la CA de pruebas. Se aisló la configuración de proxy en QA y se volvió a reproducir hasta el final.
- Se corrigieron etiquetas de accesibilidad y la configuración del proveedor en la prueba aislada de 100 saltos. Se introdujeron dos sesiones simultáneas para verificar votos en tiempo real y una prueba de restauración.
- El repositorio incluye configuración para un servidor propio, subruta de Pages y bundle Git. No se realizó publicación ni modificación de OVH. Las credenciales y los datos de prueba quedan fuera de la entrega.

## 14 de diciembre de 2026 · Revisión privada
Se comparte el cliente Audius entre el servidor y la edición personal. Esta última usa almacenamiento del navegador. La compilación normal conserva autenticación y permisos de servidor. Se añaden tres pruebas para la edición personal.

## Revisión para GitHub Pages
El propietario solicitó una URL pública de revisión. Se separó el código en main del sitio estático en gh-pages. El perfil inicial es genérico y el acceso multiusuario requiere un servidor independiente.

## 14 de diciembre de 2026 · Catálogo y ajustes

Nuevos mixes por estilos, artistas, navegación por géneros, accesos recientes, orden y búsqueda de listas, 13 interruptores por navegador, segunda fuente de audio con licencia declarada y enlaces comerciales externos. Comprobaciones de regresión para Pages y para el adaptador de Internet Archive.

## Canales y vídeo
Se incorpora la API IFrame de YouTube y el índice de publicaciones por canal a la edición personal. La edición autenticada añade filtros de inserción y relevancia. La búsqueda admite enlaces directos de vídeos de YouTube Music.

## Búsqueda única de audio · 14 de diciembre de 2026

Un solo buscador musical en Pages, detección de versiones, fichas opcionales, retirada del reproductor de vídeo y compatibilidad con enlaces antiguos.

## Corrección de relevancia del catálogo · 14 de diciembre de 2026

- Coincidencias por palabras completas, prioridad del artista y título exactos y exclusión de podcasts de búsquedas musicales ordinarias.
- Índice dedicado de usuarios de Audius si falta una coincidencia exacta; se conservan resultados anteriores si falla esta consulta suplementaria.
- Fichas comerciales externas automáticas de canciones, artistas y álbumes. No entran en la cola ni se consideran audio validado.
- Se preservan los IDs, la biblioteca, la resolución de audio y los requisitos de elegibilidad. Se añaden pruebas unitarias de regresión; validación en CI y cobertura real pendientes.
