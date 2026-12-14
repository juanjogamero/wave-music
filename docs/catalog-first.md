# WAVE Music · Catalog First

## Objetivo vigente

Familiares y amigos deben poder escuchar el repertorio que ya usan en Spotify. No se reduce el alcance a música independiente. El objetivo sigue siendo canciones completas, sin publicidad, sin suscripción individual, coste de proveedor 0 €, saltos sin límite de producto y abastecimiento automático, respetando derechos y cuotas técnicas. Mostrar una ficha no equivale a reproducirla.

## Estado de proveedores · 14/12/2026

| Fuente | Papel | Decisión |
|---|---|---|
| Audius | Audio elegible | Ampliar descubrimiento por búsqueda dedicada y perfiles paginados. Mantener comprobaciones de acceso y procedencia. |
| Internet Archive | Audio abierto | Conservar el alcance de netlabels CC BY 4.0 y comprobaciones de cada lanzamiento. |
| Apple / MusicBrainz | Referencias | Mantener separadas del audio y de la cola. |
| Jamendo | Complemento de música independiente | API no comercial con client_id propio. Pendiente alta, condiciones y prueba de streaming; no resuelve repertorio comercial. |
| SoundCloud | Posible complemento comercial | No activar sin permiso específico para agregación bajo demanda y sin coste. |
| Tuned Global | Candidato comercial | Ofrece API de catálogo y streaming. Sin oferta de coste cero confirmada. |
| MassiveMusic / 7digital | Reserva comercial | Sin oferta de coste cero confirmada. |
| Spotify / Apple Music / YouTube | No aptos para el requisito actual de audio autónomo gratuito | No extraer audio ni eludir anuncios, autenticación o condiciones de uso. |

Referencias oficiales consultadas:
- https://docs.audius.co/api/
- https://developer.jamendo.com/v3.0/authentication
- https://developer.jamendo.com/v3.0/tracks
- https://developers.soundcloud.com/docs/api/terms-of-use/
- https://www.tunedglobal.com/streaming-services/streaming-music-api-for-apps
- https://docs.tunedglobal.com/api-docs/overview

## Plan de validación

1. Repetir las 500 referencias existentes con búsqueda por título y artista, perfil exacto cuando esté disponible y más resultados paginados. Preservar el informe original.
2. Añadir referencias reales representativas del círculo familiar, empezando por JC Reyes, Yan Block y Estopa. No usar datos de cuentas sin consentimiento. Las canciones se usan como prueba, no para abastecer la biblioteca.
3. Ampliar progresivamente la muestra hasta 5.000 referencias distintas cuando se disponga de presupuesto de cuota suficiente. Es un objetivo de prueba propuesto, no un número de pistas ya encontradas.
4. Informar por separado: ficha localizada, candidato exacto, fuente elegible, grabación acreditada, audio íntegro en España y anuncios. Conservar nulos para pruebas no ejecutadas; no confundir búsqueda fallida con ausencia del catálogo.
5. Mantener CAT-03 bloqueada hasta lograr una fuente que cumpla las condiciones. No presentar el prototipo como sustituto completo de Spotify.

## Cambios de esta rama

Se corrige el fallo de normalización con género ausente, se amplían las consultas de perfiles y se añade paginación de discografías Audius en las ediciones personal y servidor. Se conserva la base de biblioteca y los permisos de transporte. La primera CI de PR #1 registró 52/53 pruebas y falló por el género ausente; la siguiente ejecución debe verificar la corrección. La cobertura comercial y las pruebas en dispositivos reales siguen pendientes.

## Comprobación externa puntual · 14/12/2026

Consultas HTTP de lectura a la API pública de Audius: users/search y tracks/search con limit=24 por artista. En cada caso se recibieron 24 resultados en ambos endpoints. Se comparó el nombre del perfil o del publicador con el artista solicitado, ignorando mayúsculas, tildes y espacios. La consulta comercial a iTunes Search (ES, entity=song, limit=20) devolvió 20 fichas por artista.

| Artista | Perfiles Audius de nombre exacto | Pistas Audius de publicador exacto | Fichas iTunes con artista exacto |
|---|---:|---:|---:|
| JC Reyes | 0/24 | 0/24 | 4/20 |
| Yan Block | 0/24 | 0/24 | 2/20 |
| Estopa | 0/24 | 0/24 | 19/20 |

Se observaron versiones de terceros y coincidencias irrelevantes en Audius. No se comprobó reproducción ni derechos de esas grabaciones, y la muestra de primeras páginas no demuestra ausencia total en el proveedor. Las fichas de iTunes tampoco validan identidad por ISRC ni audio. La diferencia confirma que ampliar solo las consultas de Audius no resuelve el objetivo comercial.

## Piloto de reproducción integrada Audiomack · 14/12/2026

El proveedor declara que sus publicaciones disponen de reproductores integrables gratuitamente: https://creators.audiomack.com/about. Se verificaron 11 páginas públicas de reproductor oficial con título, autor y duración (7 Yan Block y 4 JC Reyes), sin extraer audio. Fuente de ejemplo: https://audiomack.com/yanblock/song/yeye-4790145. AVÍSAME devolvió restricción territorial y se excluyó. Modo Oculto no respondió a tiempo; no se incluye. Una versión de Estopa requiere Audiomack+ y se excluye.

La integración piloto es un índice pequeño comprobado manualmente, no una API de búsqueda mundial. Se muestra únicamente en edición personal, bajo acción explícita, con iframe oficial visible, atribución, posibles anuncios y restricciones. No se cuenta como pista de transporte nativo, no se oculta el reproductor, no se incorporan URLs de audio ni se evita la autenticación. No se afirma que la duración se haya reproducido íntegra ni se ha probado disponibilidad en España. No se activa si está habilitado el filtro de contenido limpio. Las fichas externas de canciones quedan plegadas por defecto.

Para ampliar automáticamente se requiere autorización de Audiomack para el modelo de WAVE, credenciales de API guardadas en backend (OAuth 1.0a, https://audiomack.com/data-api/docs) y pruebas de derechos, cuotas, publicidad y reproducción territorial. No hay confirmación de coste cero, ni se ha contratado un proveedor. SoundCloud requiere licencia expresa para agregadores de streaming según https://developers.soundcloud.com/docs/api/terms-of-use/. No se modifica la decisión de audio sin vídeo. CAT-03 sigue bloqueada.
