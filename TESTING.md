# Informe de verificación · WAVE Music 0.1.0

14 de diciembre de 2026, Europe/Madrid. Los JSON de evidencia técnica guardan UTC. Linux, Node 24.24, PGlite 0.6.3, Vitest 4.1.12 y Chromium 158.0.8127.0 sin ventana. Todas las pruebas con identidades artificiales utilizan bases aisladas. Los datos del proveedor se consultaron separadamente.

## Resultado de la última ejecución

| Comprobación | Resultado | Qué demuestra |
|---|---|---|
| npm ci y TypeScript + Vite | Correcto | Instalación limpia y compilación productiva. |
| Vitest | 38 de 38 en 5,65 s | Acceso, reglas, compatibilidad, circuito, deduplicación, concurrencia, datos, grupos, privacidad y recuperación. |
| Playwright | 7 de 7 en 22,2 s | Alta, vistas, permisos, listas, SW, Studio, transporte con señales locales y dos navegadores para Party. |
| npm audit | 0 avisos en esa ejecución | Informe de dependencias en reports/npm-audit.json. No equivale a una auditoría de toda la aplicación. |
| Lectura simultánea | 10 respuestas de diez cuentas distintas en 95 ms totales en el último pase | Prueba local del endpoint de estado. No fueron diez streams. |
| PWA | Correcto en Chromium | Registro del SW, estáticos de arranque, pantalla de acceso offline y subruta /wave-music/ en copia limpia. |
| Resoluciones | 320, 390, 768, 1024 y 1440 px | Anchura sin desbordamiento en el recorrido del test. Revisión visual adicional a 390, 810 y 1440 con datos reales. |
| Accesibilidad | Sin incidencias detectadas por los criterios axe ejecutados en acceso e inicio tras ajustes | No cubre todas las páginas, lectores de pantalla, temas ni dispositivos. |
| Arranque local | Alta HTTP 200 | Se creó una base independiente con el lanzador y una cuenta inicial de prueba. |
| Monitor HTTP | Una lectura correcta | Interfaz 200 en 20 ms y backend 200 en 13 ms en loopback. No constituye disponibilidad mensual. |
| Respaldo | Restaurado en PGlite nuevo | Los favoritos sobrevivieron y no se restauraron sesiones. Se rechazó otra restauración sobre el destino ocupado. |

## Proveedor real

- La petición parcial de transporte devolvió HTTP 206 y audio/mpeg. El primer intento del navegador terminó sin reproducción por rechazo del certificado del proxy de QA. El segundo se hizo en un contexto aislado con la configuración del proxy del entorno. No se modificó el cliente de producción. Ver [primer intento](reports/first-probe.json) y [resultado completo](reports/playback.json).
- Búsqueda de Ronnie Stelly y selección de [ya twin (your mom edition)](https://audius.co/ronniestelly/ya-twin-your-mom-edition), ID ZRRBr6. La API devolvió acceso habilitado. HTMLAudioElement alcanzó ended a los 114,857 s para una duración declarada de 114 s. Inicio de 8.517 ms desde el intento de reproducción, una espera de datos registrada. Se incumple la meta inferior a 2.000 ms. La pista de control está fuera de las 500. No se midieron anuncios ni geolocalización.
- En la interfaz real, tras pulsar reproducir, la posición pasó de 0:02 a 0:04 al navegar a Me gusta. La observación de latencia de transporte es la de la prueba aislada anterior. No extrapolar a una duración media.
- La búsqueda conjunta real de Ronnie y apertura del álbum D7wav y del perfil 2zWwGoZ están en [API_INTEGRATIONS.md](API_INTEGRATIONS.md). MusicBrainz devolvió 403 desde este entorno. No se puede concluir que el servicio esté caído.

## Criterio comercial

Se tomaron los nombres de 100 temas del [feed español](https://rss.marketingtools.apple.com/api/v2/es/music/most-played/100/songs.json) actualizado el 13/12/2026 a las 23:13 UTC, 100 elecciones por género y 30 posiciones de diez semanas del [archivo histórico público](https://github.com/mhollingshead/billboard-hot-100). Las parejas artista/título son distintas. La selección manual forma parte de la prueba y nunca alimenta el catálogo. Las fechas concretas están en tests/references.json. La referencia de una lista representa el título publicado, no un registro acreditado por ISRC.

| Estrato | Consultas | Con resultados | Coincidencia textual | Grabación acreditada |
|---|---:|---:|---:|---:|
| España reciente | 100 | 28 | 1 | 0 |
| Flamenco y fusión | 20 | 1 | 0 | 0 |
| Pop español | 24 | 7 | 0 | 0 |
| Urbana y latina | 26 | 14 | 2 | 0 |
| Electrónica y clásicos | 30 | 24 | 0 | 0 |
| Diez cortes históricos de 1965 a 2025 | 300 | 108 | 2 | 0 |
| Total | 500 | 182 | 5 | 0 |

Las 500 búsquedas devolvieron HTTP 200. Mediana 130,5 ms y percentil 95 de 194 ms para la búsqueda, medidos desde el entorno de ejecución. La metodología toma los primeros diez resultados de tracks/search y compara artista y título completos tras normalizar. Los cinco resultados de coincidencia procedían de perfiles sin verificar y carecían de ISRC. La comprobación de access-info dio permiso técnico en esos cinco. Quedaron en revisión y no se ejecutó audio comercial de la muestra. **Cero grabaciones acreditadas no significa que las 500 estén ausentes ni que hayan fallado 500 reproducciones.** Para un segundo pase se necesitan referencias de grabación con ISRC y duración fiables, búsquedas más amplias, control de versión y procedencia por territorio.

[CSV](reports/WAVE-Matriz-500.csv) · [Mediciones](reports/coverage.jsonl) · [Detalle de candidatos](reports/candidates.json). Los nulos indican comprobaciones no ejecutadas.

## Repetición

```bash
npm ci
npm test
npm run build
npx playwright install chromium
npm run e2e
npm audit
npm run probe
```

Para usar un Chromium existente indica CHROMIUM_PATH en la terminal. La opción QA_PROXY=1 de scripts/probe.ts es exclusiva de una red de pruebas controlada y de un navegador aislado sin identificación. No la utilices en producción. La prueba respetará sus dos rutas y puede durar varios minutos. Guarda el resultado en reports/playback.json. Registra otro corte antes de reemplazarlo.

Para nuevas búsquedas, usa otra ruta con OUTPUT y ejecuta npm run coverage. Reanuda por número en caso de interrupción, detiene el barrido ante 401, 403 o 429 y evita iniciar llamadas simultáneas sin espacio temporal. No sobrescribas el corpus original. El comando de revisión usa los resultados originales. Para una nueva campaña crea una copia independiente y conserva muestras y evidencias emparejadas. El CSV original se regenera con node scripts/results.ts.

## Fallos corregidos y límites

El primer E2E terminó con cinco pruebas correctas y una que agotó el tiempo de espera al dejar desactivado el catálogo de pruebas. Se aisló la respuesta de disponibilidad en el contexto de la prueba. El recurso inexistente de ese test provoca un error deliberado seguido del tono WAV generado en memoria. Luego se ejecutan 100 cambios de pista controlados. La prueba de Studio también usa una señal local. Ninguna de las dos se acredita como reproducción comercial.

No se ejecutaron los 100 saltos reales, diez reproducciones externas simultáneas, ocho horas seguidas, observación durante 30 días, validación de cero anuncios, licencias por territorio, autenticación Supabase remota, push real, App instalada sobre dispositivos físicos, recepción de lanzamientos futuros, Docker, Nginx en servidor ni los runners de GitHub. Próximas verificaciones en TASKS.md.

## Comprobación adicional del 14 de diciembre de 2026
Pasaron 41 pruebas Vitest en 4 archivos, incluidas 3 de la edición personal. Ambas compilaciones superaron la comprobación de recursos bajo /wave-music/. En Chrome de escritorio, antes de corregir el singular del contador, la vista personal cargó tendencias y resultados de Ronnie Stelly. La reproducción avanzó hasta 11,4 s durante la búsqueda y el favorito sobrevivió a la recarga. El alojamiento confirmó el despliegue. Esta comprobación no cubre reproducción completa, iPhone, audio en segundo plano ni sincronización. Los informes en reports pertenecen a la versión anterior de 38 pruebas. No se repitió la batería Playwright en esta revisión.

## Actualización de descubrimiento

Pasaron 43 pruebas Vitest y las siete pruebas de Playwright de la edición con servidor en Chromium. El lanzador del sistema no tenía el ejecutable, se repitió con Chromium de @sparticuz. Para comprobar la edición de Pages ejecuta en Bash `BASE_PATH=/wave-music/ npm run build -- --mode personal && node scripts/check-pages.ts && node scripts/check-personal.ts` con Chromium de Playwright instalado o con CHROMIUM_PATH definido. Pasaron 390, 768 y 1440 píxeles con fuentes externas bloqueadas en la prueba de interfaz. No equivale a dispositivos físicos. El script comprueba persistencia de ajustes y anchura de las secciones.

## Integración de YouTube
Pasaron 46 pruebas Vitest y las siete pruebas Playwright del servidor. Se corrigió la navegación de Explorar hacia la lista completa. El índice inicial contiene 15 vídeos del canal JC REYES y una colaboración en el canal de Omar Montes. El test de la edición personal distingue ambos canales. Comprueba en 390, 768 y 1440 px que el diálogo de Jaque Mate inserta el ID correcto en un área mínima de 200 × 200 y retira el iframe al cerrar. Las peticiones externas se bloquean en este test. No acredita streaming, permisos regionales ni ausencia de anuncios.

## Búsqueda única de audio · 14 de diciembre de 2026

Vitest 48 de 48. Playwright con servidor 7 de 7. La prueba de Pages sustituye el control de iframe anterior con respuestas de QA para dos fuentes, filtro de versiones, ruta antigua, ficha sin control de reproducción y anchuras de 390, 768 y 1440 px. No son dispositivos físicos.

Consulta real de JC Reyes en la primera página. Audius devolvió 24 candidatos, tres coincidencias de texto al ampliar versiones y ninguna con el filtro conservador. Netlabels devolvió cero lanzamientos e iTunes 20 fichas. Para la pista de control de Ronnie Stelly se obtuvieron HTTP 503 en la primera URL y HTTP 206 con 4096 bytes audio/mpeg en la alternativa. Es una prueba parcial sin certificación de ausencia de anuncios ni de reproducción completa.
