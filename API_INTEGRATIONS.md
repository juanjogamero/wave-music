# Investigación y registro de integraciones

Comprobación del 14 de diciembre de 2026 en horario de Madrid. Cada proveedor conserva sus propias condiciones de uso y límites. No se contrató ningún plan. El coste real del catálogo deseado sigue sin acreditarse.

| Fuente | Acceso y capacidad | Límites comprobados o pendientes | Decisión |
|---|---|---|---|
| Audius | Lectura pública, portadas y audio de pistas con acceso permitido. Datos de artistas, álbumes, listas, tendencias y pistas. | El código publicado por su página de planes mostraba 10 solicitudes/s y 500.000/mes para Free. No se comprobó la cuota anónima efectiva ni se obtuvo clave. | Primer adaptador parcial. Un control completo en Chromium. Sin certificación del catálogo comercial español. |
| MusicBrainz | Metadatos de grabaciones, artistas, álbumes, ISRC y fechas. No entrega audio. | Una petición/s de media por IP y aplicación identificable. En esta red la petición recibió 403 incluso al incluir contacto. | Adaptador en servidor, activado al indicar MUSICBRAINZ_CONTACT. Validación externa pendiente. |
| YouTube Data API v3 | Descubrimiento mediante search.list para categoría musical y enlaces externos atribuidos. Sin extracción de audio. | La documentación indica 100 llamadas search.list/día y 10.000 unidades diarias combinadas para otros endpoints salvo videos.insert, con su propia asignación. Confirmar la cuota del proyecto. | Sin clave. No usar player oculto, suprimir publicidad ni extraer audio. Pendientes canales verificados, videos.list y avisos WebSub. |
| SoundCloud | El acceso de desarrollador documentado requiere Artist Pro y una aplicación registrada. | La guía consultada indica 1.500 solicitudes de reproducción por 24 h y 3.000 búsquedas por hora. La cláusula de uso de contenido restringe un agregador bajo demanda sin licencia específica. | Candidato desactivado sin transporte operativo. Antes de programarlo, se necesita autorización expresa para este modelo y cumplir coste cero. |
| Spotify | Web Playback SDK exige Premium para streaming. También rigen restricciones sobre replicar la experiencia principal. | Sin acceso contratado. | Descartado para audio. |
| Tuned Global | API y alimentación de catálogo comercial bajo acuerdos de acceso. | Sin cotización, derechos territoriales, condiciones para terceros ni límites confirmados. | Reserva comercial, sin activar. |
| MassiveMusic / 7digital | Servicios de catálogo, entrega y distribución musical. | No se verificó un contrato de coste cero, ni tarifas, cuota o derechos en España. | Reserva, sin activar. |
| Apple / iTunes | La búsqueda proporciona material promocional sujeto a condiciones. La lista española aportó nombres de referencia. | Las preescuchas promocionales no sirven para ofrecer música completa. | Excluido para audio. |
| Deezer | Acceso de nuevas aplicaciones y reproducción interoperable sin validar. | Sin evidencia de catálogo gratuito completo, cuota aplicable o acuerdo. | Excluido para audio. |
| Epidemic Sound | Música licenciada y API para integradores. | Sin oferta acreditada para el catálogo comercial solicitado. | Excluido para audio. |
| Navidrome | Reproduce una colección alojada por el propietario. | Requeriría abastecer la biblioteca. | Descartado por el requisito de automatización. |

## Matriz de los requisitos críticos

| Requisito | Audius en el corte actual | Demás candidatos |
|---|---|---|
| Acceso gratuito y sin suscripción individual | Consultas y una reproducción sin pago ni login en Audius. Límite efectivo anónimo desconocido. | Sin combinación confirmada para audio comercial. |
| Catálogo comercial equivalente | Sin acreditar. Ninguna referencia comercial se ha dado por validada. | Sin alternativa habilitada. |
| Bajo demanda y pista completa | Una referencia de control elegible llegó al final. | Sin evidencia admisible. |
| Cero publicidad y saltos ilimitados | No se midieron anuncios. WAVE no inserta anuncios ni un contador de saltos, pero existen límites técnicos y de API. | Descartar fallback con publicidad, previews o límites incompatibles. |
| Artistas, álbumes, portadas y novedades | Búsqueda conjunta y álbum real verificados. Radar incremental de artistas seguidos implementado. Falta observar un lanzamiento futuro real. | Metadatos opcionales en MusicBrainz y YouTube. |
| Calidad, disponibilidad en España y estabilidad | Se recibió audio MPEG. Faltan bitrate representativo, escucha evaluada, pruebas de territorio, 8 h y 30 días. | Sin validar. |
| Segundo plano y bloqueo | API de sesión multimedia conectada cuando existe. Faltan pruebas físicas. | YouTube no es un sustituto apto para audio oculto. |

## Comprobaciones concretas

La consulta conjunta de Ronnie devolvió 23 pistas, 23 álbumes y 24 perfiles en esa ejecución. El endpoint de búsqueda aislada de álbumes devolvió 404. La implementación usa search/full y playlists/{id}/tracks. El álbum D7wav devolvió cinco pistas y el artista 2zWwGoZ devolvió ocho. La selección de audio revalida detalle y access-info. El estado detected solo identifica una ficha. El estado playable de la resolución significa que hay una ruta permitida. Solo ended más comparación de duración constituye una prueba de transporte completo.

La muestra comercial utiliza tracks/search con consulta concatenada de artista y título y los primeros diez resultados. La prueba conservadora compara el nombre del usuario que publica y el título tras normalización. Las colaboraciones, grafías alternativas, versiones y el orden de búsqueda producen falsos negativos. En las cinco coincidencias el endpoint técnico concedía acceso, pero faltaban ISRC y perfil verificado. Se retuvieron sus IDs en api/providers.ts hasta revisar identidad y derechos. No se atribuye el resultado al catálogo completo. El resto de contenidos de Audius tampoco tiene garantía editorial de autenticidad.

La lista de proveedores de audio se recorre si falla una resolución y existe una grabación elegible con igual ISRC, título, versión, artista y duración dentro de dos segundos. Para un fallo durante la reproducción se prueba la ruta oficial del mismo proveedor. No hay un segundo proveedor de audio habilitado. Nunca se persiste un enlace firmado en PostgreSQL, en el informe ni en el repositorio.

## Referencias oficiales consultadas

- [Audius API](https://docs.audius.co/api/), [planes](https://api.audius.co/plans), [licencia y controles del creador](https://blog.audius.co/posts/audius-terms-of-service-update).
- [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API) y [control de frecuencia](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting).
- [YouTube Data API](https://developers.google.com/youtube/data/getting-started), [políticas](https://developers.google.com/youtube/terms/developer-policies-guide).
- [Guía de SoundCloud](https://developers.soundcloud.com/docs/api/guide), [condiciones](https://developers.soundcloud.com/docs/api/terms-of-use), [cuotas](https://developers.soundcloud.com/docs/api/rate-limits).
- [Política de Spotify](https://developer.spotify.com/policy), [Web Playback SDK](https://developer.spotify.com/documentation/web-playback-sdk).
- [Tuned Global](https://docs.tunedglobal.com/overview), [MassiveMusic](https://docs.massivemusic.com/reference/introduction), [Epidemic Sound](https://developers.epidemicsound.com/).
- [Apple Search API](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/index.html), [comunidad oficial de Deezer](https://en.deezercommunity.com/features-feedback-44/api-auth-impossible-80857), [Navidrome](https://www.navidrome.org/).
- [Media Session](https://developer.mozilla.org/en-US/docs/Web/API/Media_Session_API) y [Web Push en iOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).

## Ampliación de la edición personal de Pages · 14 de diciembre de 2026

- Audius combina search/full con tracks/search, deduplica por identificador y separa los mixes paginados por género. Siete consultas de tendencias dieron 168 identificadores distintos. Esto no acredita 168 reproducciones completas. El buscador conserva los títulos con años y remixes. [API](https://docs.audius.org/developers/introduction/overview/).
- Internet Archive consulta [Netlabels](https://archive.org/details/netlabels) y verifica en los metadatos de cada lanzamiento la colección, el identificador, la licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) y la disponibilidad de MP3 públicos. Se comprueba de nuevo antes de iniciar el audio. Las licencias las declaran los depositantes. El control Morning_Cell devolvió una respuesta parcial HTTP 206 de 4096 bytes de audio/mpeg. Sin garantía de disponibilidad continua ni revisión jurídica de cada obra.
- [iTunes Search API](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/index.html) solo se consulta al pedir fichas sin audio. Se muestran títulos y enlaces externos a Apple Music España. No se usan fragmentos de audio, ni se promete que una coincidencia en Audius sea la misma versión. Consultas de texto con espera y caché en memoria.
- Los adaptadores nuevos se usan en la edición personal de navegador. Se mantienen los proveedores configurables de la API multiusuario. No se accede a cuentas de Spotify. Se mantiene la limitación comercial de la matriz original.

## Búsqueda de audio · decisión vigente

Pages agrega la biblioteca, Audius y hasta cuatro lanzamientos por página de Internet Archive en paralelo. Se conservan las respuestas válidas si falla otro catálogo. Se excluyen pistas restringidas, sin duración, bloqueadas o marcadas explícitas cuando se solicita. Se deduplica por ID o coincidencia estricta de ISRC, artista, título, versión y duración. Para búsquedas exactas de artistas del directorio se exige que figuren en el campo de autor por defecto. El filtro es heurístico y puede omitir colaboraciones o dejar pasar versiones no identificadas. No se atribuye oficialidad a una subida por el texto.

La edición privada conserva Audius y permite solicitar referencias de MusicBrainz cuando esté habilitado. Pages usa iTunes para fichas bajo demanda. Sin fichas en el transporte. El índice de YouTube solo permite buscar el título de enlaces conocidos. No se usa un reproductor de vídeo. [Google](https://developers.google.com/youtube/terms/developer-policies) prohíbe separar el audio, bloquear publicidad y ocultar el reproductor. Una clave de búsqueda no confiere derechos de reproducción. [Spotify](https://developer.spotify.com/policy) exige Premium para streaming. Ninguna de las dos alternativas cumple el conjunto de condiciones.
