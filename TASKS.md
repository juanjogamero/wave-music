# Estado trazable del producto

Corte 0.1.0, 14 de diciembre de 2026. **Probado** significa evidencia del criterio indicado en entorno local. **Implementado** indica que hay código con verificación parcial. **Parcial** señala funciones pendientes dentro del requisito. **Bloqueado** depende de un servicio, equipo o licencia. **Pendiente** conserva trabajo sin ejecutar.

| ID | Maestro | Estado | Criterio y evidencia o trabajo restante |
|---|---|---|---|
| AUD-01 | 01–16 | Probado | Cuerpo completo de la v1.4 transcrito. Resolver prioridades y conservar el original y su huella. |
| CAT-01 | 06, 10, 15 | Probado | Buscar, validar permisos y terminar la pista de control ZRRBr6. Ver reports/playback.json. |
| CAT-02 | 10, 16 | Probado | 500 búsquedas HTTP, 500 registros únicos, ninguna validación comercial completa. CSV y JSONL en reports. |
| CAT-03 | 10–16 | Bloqueado | Acreditar por referencia grabación, territorio ES, titularidad, anuncios, audio íntegro, saltos, latencia, calidad, coste 0 €, alta libre de suscripción y móvil. Mantener el requisito 500/500. |
| CAT-04 | 13–16 | Parcial | Contratos, comprobación estricta, circuito, dos rutas Audius, pruebas con transportes aislados. Quedan dos proveedores simultáneos autorizados y mapeo canónico de muchas fuentes por pista. |
| API-01 | 11, 13 | Implementado | Búsqueda conjunta, perfiles y álbumes con pistas reales, portadas y tendencias. Verificar paginación en todas las variantes del proveedor. |
| API-02 | 11, 13 | Bloqueado | Probar MusicBrainz en otra red, YouTube con clave restringida, canales verificados, WebSub y renovación de cuotas. |
| API-03 | 09, 11 | Parcial | Seguir artista, consultar radar al seguir y cada seis horas, evitar duplicados, enviar push. Pendientes prueba de nuevo lanzamiento observado, notificación real y actualización automática de referencias históricas caducadas. |
| API-04 | 14–16 | Bloqueado | Documentar permisos escritos de SoundCloud y posible contrato gratuito. Tuned Global y MassiveMusic solo si hay autorización y coste cero. |
| UX-01 | 02 | Probado | Navegación, tema oscuro, reproductor y biblioteca adaptable. Comprobar anchos de 320 a 1440 px, automatizar acceso y revisar visualmente en Chromium. |
| UX-02 | 02–04 | Implementado | Densidad, ancho de biblioteca, acento, tema, portadas, orden de secciones, gestos y teclado. Falta contraste de todas las combinaciones y lector de pantalla físico. |
| AUDIO-01 | 03 | Probado | Navegar sin detener la pista real. Transporte, cola, pausa y 100 cambios con tono controlado. Repetir saltos reales con autorización. |
| AUDIO-02 | 03, 05 | Implementado | Volumen relativo, aleatorio, repetición, avance automático, temporizador, controles móviles y de sesión multimedia. Verificar temporizador suspendido y continuidad real con pantalla bloqueada. |
| AUDIO-03 | 03, 05 | Parcial | Fundidos y graves solo en Studio. Quedan normalización, ecualizador multibanda y transiciones para fuentes que lo permitan. |
| LIB-01 | 03, 04 | Probado | Persistir favoritos y listas por cuenta. Rechazar colisiones, revisiones y acceso de terceros. |
| LIB-02 | 04, 05 | Parcial | Género, BPM, clave disponible, década, duración, etiquetas, notas, filtros, selección y etiquetado masivos. Ampliar a idioma, energía, subgénero, tonalidad combinable, detección avanzada de duplicados e importación autorizada de listas. |
| LIB-03 | 03, 04 | Parcial | Listas inteligentes, carpetas, redescubrimiento, caducidad, versiones, combinación, privacidad, edición por un amigo. Quedan múltiples editores, progresión de fiesta, refresco en servidor y clasificación transversal de biblioteca completa. |
| AUTH-01 | 08, 09 | Probado | Alta cerrada, token único, roles, sesiones, recuperación por código, protección HTTP, datos privados y rechazo de registro simultáneo. |
| AUTH-02 | 08 | Implementado | Selección inicial de géneros, seguimiento de artistas, personalización, exportación JSON y borrado. Probar onboarding completo en dispositivos, borrado y revocación en Supabase remoto. |
| PRIV-03 | 08, 09 | Bloqueado | Comprobar permisos con roles anon y authenticated en proyecto de pruebas, fallo parcial de alta remota, posibles fugas entre orígenes, rotación y revocación de credenciales. |
| SOC-01 | 08 | Probado | Amistad, actividad voluntaria, reacciones, bandeja y grupos privados de distribución. Ensayar sincronización en varias redes. |
| SOC-02 | 08 | Parcial | Afinidad sobre favoritos, mezcla combinada. Pendientes evolución, filtros temporales, perfiles musicales más detallados y grupos con conversación compartida. |
| SOC-03 | 05, 08 | Probado | Dos contextos Chromium reciben petición y voto por WebSocket. Enlace, QR, límite, géneros, priorización y moderación. La escucha sincronizada depende del proveedor. |
| STAT-01 | 04, 08 | Parcial | Segundos acumulados, recuentos, periodos y comparación previa, géneros y artistas por día, modos y bloqueos. Pendientes resumen mensual automático y calendario musical. |
| STAT-02 | 04, 08 | Parcial | Recuerdos por fechas, verano y modo, listas, retos opcionales. Ampliar más allá de 1.500 escuchas visibles, hitos guardados, clasificación privada y juegos con fragmentos autorizados. |
| DJ-01 | 05, 08 | Probado | Comprobar rol y análisis de tono generado en Studio. Estimar BPM con impulsos de 120 BPM. |
| DJ-02 | 05, 08 | Parcial | Dos decks, onda, cue, salida, crossfader, fundido, graves, velocidad, Camelot y sesión local exportable. Faltan calibración contra repertorio autorizado, importación masiva de carpetas, persistencia de biblioteca profesional completa, beatgrid y prueba auditiva. |
| PWA-01 | 09 | Probado | Manifest, iconos, instalación del Service Worker, acceso sin red y ruta /wave-music/ en compilación limpia. |
| PWA-02 | 09 | Parcial | Gestión de actualizaciones, reconexión, push y Media Session. Medir instalación real, permiso push, inicio, segundo plano, ahorro de energía y control en iPhone y Android. |
| PWA-03 | 03, 05, 08, 09 | Bloqueado | Offline musical, letras, karaoke y vídeo requieren licencias. Alarmas, modo TV, CarPlay y Android Auto requieren investigación de plataforma. |
| FAM-01 | 08 | Parcial | Exclusiones y modo limpio conservador en recomendaciones. Pendiente política familiar integral, control de contenido y señal fiable de clasificación de edad. |
| OPS-01 | 12 | Probado | Panel, salud, copia y restauración en destino limpio, diagnóstico de fallos. Diez peticiones de cuentas concurrentes. |
| OPS-02 | 10, 12, 16 | Bloqueado | Medir ocho horas, diez streams a la vez, 100 saltos del proveedor, arranque inferior a dos segundos y 30 días de monitorización completa. Objetivo del 99,9 % sin medición aún. |
| OPS-03 | 12 | Parcial | Alertas en panel, registro estructurado, copias periódicas y monitor HTTP. Faltan alertas externas, cuotas efectivas, rotación, copias cifradas fuera del host y monitor de audio autorizado. |
| OPS-04 | 12 | Pendiente | Medir RAM, CPU, tráfico, carga de listas grandes y restauración del servicio alojado. Paginar estado y exportaciones cuando el volumen lo exija. |
| REL-01 | 07, 09 | Implementado | Código, automatizaciones y configuración reproducible de Pages, Docker y Nginx. Probar Docker y Actions en entornos autorizados, crear remoto privado y validar despliegue. |
| REL-02 | 10, 16 | Bloqueado | Publicación real y URL solo tras aceptación musical, revisión de seguridad y autorización del entorno. |

## Revisión privada de diciembre de 2026
- [x] Generar y desplegar edición personal en alojamiento restringido. Ver DEPLOYMENT.md y TESTING.md.
- [x] Verificar Pages en la rama gh-pages después de publicar la primera compilación personal.
- [ ] Validar en iPhone físico y desplegar el servidor antes de invitar familiares.

## Ampliación de Pages
- [x] Probar búsqueda por género, combinar consultas y separar resultados comerciales de la reproducción.
- [x] Añadir preferencias de reproducción, ahorro de datos, accesibilidad e Inicio. Verificar persistencia y anchos.
- [ ] Validar catálogo comercial completo, calidad adaptable, normalización, transiciones y reproducción en segundo plano en dispositivos físicos. Las funciones de mezcla se reservan al material autorizado.

## YouTube
- [x] Indexar publicaciones de canales y aceptar URL de vídeos de YouTube Music.
- [ ] Validar búsqueda general con clave y servidor, verificar reproducción por territorios y catálogo de 500 referencias.
- [ ] Revisar el canal de Bad Bunny, que no respondió en la primera lectura.

## Búsqueda única de audio · 14 de diciembre de 2026

- [x] Unificar resultados de audio en Pages y retirar pestañas por proveedor y reproductor de vídeo.
- [ ] CAT-03 sigue bloqueada. Validar fuentes autorizadas con repertorio comercial sin publicidad ni suscripción. Los objetivos anteriores de reproducción de vídeos quedan fuera del alcance vigente.

## Regresión de búsqueda · 14 de diciembre de 2026

- [x] Proponer corrección de coincidencias, perfiles y visibilidad de fichas de catálogo en una rama de revisión.
- [ ] Ejecutar pruebas de regresión y compilaciones personal/multiusuario; comprobar las búsquedas de JC Reyes, Yan Block y Estopa en la edición desplegada.
- [ ] CAT-03: medir disponibilidad y reproducción íntegra de grabaciones comerciales exactas; no computar fichas externas como audio ni certificar cobertura sin evidencia.
