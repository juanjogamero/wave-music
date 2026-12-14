# WAVE Music API · Especificación funcional y evolución

Fecha: 14/12/2026. Ampliación del Documento Maestro V1.4 y de Catalog First; no sustituye los requisitos de gratuidad, privacidad ni criterios de lanzamiento. Estado: propuesta funcional; no representa funcionalidades nuevas ya implementadas.

## Objetivo

Experiencia musical integral, comparable en funciones a Spotify, con identidad visual propia WAVE. Una única búsqueda y biblioteca, reproducción dentro de WAVE de grabaciones completas autorizadas, máximo repertorio comercial posible en España, 0 € como restricción de contratación, sin publicidad ni suscripción individual como objetivos de aceptación. No considerar metadatos ni embeds sin prueba de acceso como audio verificado.

## P0 · Catálogo y reproducción

- Identificadores canónicos independientes del proveedor para artista, obra, grabación, álbum y edición. ISRC y MBID cuando existan; coincidencia de créditos, versión, duración, título y álbum. No fusionar por nombre de artista solamente.
- Perfil de artista: nombre, imagen y biografía con permiso, colaboradores, principales canciones reproducibles, discografía por tipo y fecha, apariciones, artistas relacionados, seguir, reproducir y aleatorio. No confundir perfil de publicación con identidad acreditada.
- Álbumes: portada autorizada, créditos, año, pistas en orden, discos, versiones y disponibilidad por pista; reproducir, guardar y compartir internamente.
- Búsqueda: artista, título, álbum, playlist propia, género, idioma y coincidencias tolerantes a errores; resultados paginados y deduplicados; distinguir claramente no disponible de audio comprobado. No hacer depender de fichas de Spotify o Apple.
- Reproducción: transporte existente, cola, pausa, seek, siguiente/anterior, repetición, aleatorio, volumen, continuidad y Media Session; seleccionar alternativa equivalente solo con permisos. Cada fuente declara capacidades (seek, cola, letras, fondo, anuncios, territorio, offline). Los reproductores externos oficiales tienen capacidades distintas del audio nativo.
- Nuevos lanzamientos: seguimiento automático, novedades por artista, actualización por TTL y cuota; no presentar fechas desconocidas como recientes.

## P1 · Letras y WAVE Karaoke

- Letras oficiales o aportadas por titular autorizado; formato plano, sincronización por líneas y por palabras cuando se disponga de tiempos fiables. Identidad exacta de grabación, idioma, duración y créditos; no aplicar letra de otra versión.
- Vista de reproducción con línea actual destacada y desplazamiento, cambio de tamaño, accesibilidad y pantalla completa. Seleccionar una línea para buscar su tiempo únicamente si la fuente autoriza seek.
- Modo cantar con el original, sin alterar la pista. Pantalla grande y ajuste de sincronía local. Distinguir letra no sincronizada y letra no disponible. No generar ni inventar letras comerciales con IA.
- Karaoke instrumental y reducción de voz son funciones diferentes: únicamente audio propio o licenciado expresamente para transformación, sincronización y visualización. Micrófono y evaluación vocal opcionales, procesamiento local y consentimiento. Nunca almacenar voz sin permiso.
- Proveedores a investigar: Musixmatch (licencias y coste), LRCLIB (API y formatos sincronizados; disponibilidad pública no implica licencia de letras), aportaciones expresamente autorizadas y dominio público cuando corresponda. Ninguna integración comercial de letras se habilita hasta comprobar derechos, condiciones y coste.
- Referencias: https://lrclib.net/docs ; https://lrclib.net/terms ; https://developer.musixmatch.com/ ; https://developer.spotify.com/policy (restricciones de combinación de contenido de terceros).

## P1/P2 · Experiencia integral

Inicio personalizado, tendencias, radar, radios y mezclas diarias, recomendaciones con algoritmo local, cola persistente, biblioteca, favoritos, listas inteligentes y colaborativas, historial, importación de listas autorizada, compartir, estadísticas, resumen anual, perfiles familiares separados, control explícito, accesibilidad, PWA móvil y escritorio, modos de escucha, Party y Studio existentes. Las opciones de descarga, fundido, audio de alta calidad, TV, coche, reproducción continua y separación vocal dependen de capacidades del proveedor y del dispositivo.

## Contratos de API propuestos (no implementados por este documento)

- GET /api/v1/search?q=&type=&cursor=
- GET /api/v1/artists/:id ; /artists/:id/releases ; /artists/:id/top-tracks
- GET /api/v1/releases/:id ; /releases/:id/tracks
- GET /api/v1/recordings/:id ; /recordings/:id/availability
- POST /api/v1/playback/resolve (recordingId, territorio, capacidades); devuelve referencia autorizada o indisponibilidad, nunca elude controles.
- GET /api/v1/recordings/:id/lyrics (rights, attribution, language, syncMode, timedLines si autorizado; estados sin permiso/no disponible)
- GET /api/v1/discover ; /recommendations ; /new-releases
- Biblioteca y perfiles: reutilizar endpoints existentes, sin migración destructiva.

API propia sobre backend actual, adaptadores y motor de identidad; no rehacer la aplicación. MusicBrainz y Cover Art Archive para referencias y arte sujeto a permisos (https://musicbrainz.org/doc/MusicBrainz_API y https://musicbrainz.org/doc/Cover_Art_Archive/API). Claves únicamente en backend, cache por proveedor según términos, circuit breaker, límites, privacidad y sin copia de audio no autorizada. Mantener edición personal estática como entorno de prueba, no confundir con backend desplegado.

## Puertas de aceptación

1. CAT-03 permanece bloqueada: muestra original de 500/500 y ampliación propuesta a 5.000, medir coincidencia de grabación, reproducción íntegra, España, publicidad y coste. Informe separado de metadatos, candidato, audio y letras.
2. Perfil: probar homónimos, colaboraciones, discografía paginada, portadas permitidas y pistas no disponibles sin enlaces presentados como play.
3. Letras: probar datos autorizados de control, cambio de pista, seek, pausa, reanudación, desincronización, distintas versiones, ausencia de permisos y accesibilidad; no usar letras protegidas como fixture.
4. Karaoke: validar funcionamiento con audio original autorizado y modo instrumental solo si autorizado. No prometer detección de voz o sincronía universal.
5. Validar móvil, datos familiares, biblioteca persistente, seguridad y costes antes de publicar como sustituto de Spotify.

## Orden

P0: fuentes de audio y motor canónico en paralelo con perfiles/discografía. P1: letras sincronizadas autorizadas, karaoke de lectura, biblioteca y descubrimiento. P2: karaoke instrumental, funciones avanzadas y dispositivos. Ninguna prioridad permite omitir puertas de derechos, seguridad, catálogo y coste. No contratar ni habilitar planes de pago sin autorización del propietario.
