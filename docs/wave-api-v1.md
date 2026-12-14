# WAVE API v1 · Implementación y puesta en marcha

Esta rama implementa una primera versión funcional de la infraestructura definida en [alcance](wave-api-product-scope.md). No certifica el catálogo comercial completo. El backend Express y la biblioteca actual se conservan; no requiere migrar ni borrar datos ni contratar dependencias nuevas.

## Contratos

Todas las rutas de servidor bajo `/api/v1` requieren Bearer de sesión WAVE y respetan límites de solicitudes. La edición personal ejecuta una parte equivalente mediante el cliente local, sin exponer claves. Usar `offset` de 0 a 2000, paso de 24 y `nextOffset` para avanzar. El servidor aplica preferencias de cuenta. Las rutas anteriores se mantienen por compatibilidad.

| Método | Ruta (prefijo /api/v1) | Resultado |
|---|---|---|
| GET | /capabilities | Fuentes activas y límites de disponibilidad, estado de letras |
| GET | /search?q=...&offset=0 | Grabaciones agrupadas, tracks, artistas, releases, providers, partial, nextOffset |
| GET | /artists/:source/:id | Perfil de origen |
| GET | /artists/:source/:id/tracks?offset=0 | Pistas paginadas |
| GET | /artists/:source/:id/releases?offset=0 | Discografía paginada |
| GET | /releases/:source/:id | Edición y pistas en orden de origen |
| GET | /recordings/:id | Grabación conocida y estado de acceso |
| POST | /playback/resolve | recordingId, territory ES; comprobación de proveedor y alternativas equivalentes |
| GET | /recordings/:id/lyrics | Letra autorizada o estado unavailable |
| GET | /discover | Recomendaciones locales y fechas recientes de esa muestra |

Los identificadores persistidos de pistas siguen siendo los originales. Las agrupaciones de búsqueda usan ancla determinista de la muestra y equivalencia estricta ISRC, artista, título, versión y duración; no representan todavía identificadores canónicos persistentes para todo el catálogo. Las identidades de artista y álbum son de cada proveedor: no fusionar homónimos. Metadata-only no se considera candidato de audio. Candidate tampoco certifica titularidad, territorio, anuncios ni reproducción íntegra. La resolución devuelve indicadores explícitos de verificación pendientes.

Servidor: Audius y MusicBrainz (si MUSICBRAINZ_CONTACT está configurado). Edición local: Audius y Archive bajo CC BY 4.0, más piloto Audiomack visible y separado del transporte nativo. Archive no se incorpora al backend hasta resolver IDs y permisos de almacenamiento; MusicBrainz e iTunes son metadatos. No se extrae audio ni se eliminan restricciones. La página personal no llama al servidor privado.

## WAVE Lyrics & Karaoke

La interfaz sincroniza líneas y, si existen, palabras con el reloj de reproducción nativo. Permite buscar por línea, ajustar el desfase, texto grande, pausa/reanudación y vista a pantalla completa. El piloto integrado Audiomack no ofrece reloj nativo y no se usa para letras sincronizadas.

Por defecto no hay letras comerciales. Para un entorno privado con derechos revisados, el operador puede definir `WAVE_AUTHORIZED_LYRICS_FILE` apuntando a un JSON privado fuera del repositorio y del frontend. Este registro se carga al arrancar. Cada entrada exige source, ref, trackId, artist, title, version, isrc (si la grabación lo tiene), territories (debe incluir ES), language, attribution, rights, approved: true, expiresAt (ISO UTC), duration y lines. Cada línea exige at (segundos) y text; puede contener words con at y text. Solo se permite la reproducción de las letras si los derechos se han comprobado realmente; la configuración no concede derechos. Se rechazan tiempos inválidos, duplicados, otra versión, otra duración y derechos caducados. El fichero nunca debe incluir material de procedencia no autorizada. Pruebas exclusivamente con texto original sintético.

## Verificación y límites

- Ejecutar npm test, npm run build, npm run e2e y los checks personal/Pages del CI.
- Verificar manualmente perfiles y álbumes en ambos proveedores; MusicBrainz exige contacto legítimo y cuotas.
- P0 pendiente: ID canónico persistente, más adaptadores de audio comercial autorizados, cache persistente, paginación global robusta, confirmación de región y derechos por grabación, cobertura 500/500 y ampliación propuesta a 5.000.
- P1 pendiente: API de letras licenciada automatizada, recomendaciones/radios más amplias, relación de artistas, imágenes y biografías autorizadas, importación de listas, notificaciones y móviles físicos.
- P2 pendiente: karaoke instrumental autorizado, puntuación vocal, TV/coche/offline y capacidades avanzadas. Biblioteca, Party, Studio, perfiles, estadísticas y funciones actuales no se eliminan.
- No se marca CAT-03 ni REL-02 como completada. No hay coste contratado. No se cambia configuración de producción.
