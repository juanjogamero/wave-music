# Despliegue de WAVE Music

## Edición pública de revisión

El repositorio público contiene código y pruebas sin datos de usuarios. La rama gh-pages se genera únicamente con los archivos de dist y .nojekyll. En Settings → Pages selecciona Deploy from a branch, gh-pages y / (root). Para reproducir la compilación con Node 24.12 o posterior ejecuta desde la raíz en Bash

```bash
npm ci
npm test
export BASE_PATH=/wave-music/
npm run build -- --mode personal
node scripts/check-pages.ts
```

La URL prevista es https://juanjogamero.github.io/wave-music/. Este despliegue no incluye el backend ni usa secretos. No guardes información sensible en el origen compartido github.io. La biblioteca queda en ese navegador y no se migra desde otros dominios.

## Modo Supabase y API

1. Crea un proyecto autorizado y revisa sus cuotas y región. Aplica db/001.sql una vez con el propietario del esquema. Como alternativa usa MIGRATE=1 durante un arranque controlado y después vuelve a 0. No uses las dos rutas simultáneamente.
2. En la configuración de Auth desactiva registro abierto. Usa un usuario de base dedicado y TLS con verificación de CA. Define DATABASE_URL, SUPABASE_URL y SUPABASE_SERVICE_KEY en el servidor. No copies ninguna al frontend. No se han migrado usuarios locales a Supabase.
3. Configura APP_ORIGIN con el origen HTTPS exacto del frontend, sin la subruta. Para procesos detrás de un único proxy que reescriba las cabeceras, fija TRUST_PROXY=1. Para MusicBrainz especifica MUSICBRAINZ_CONTACT con un contacto real. YOUTUBE_KEY requiere una clave restringida. No actives servicios sujetos a pago.
4. Genera el primer código en una terminal privada con `npm run init -- correo@ejemplo.es`. Abre la PWA y pulsa Tengo una invitación. La aplicación no tiene credenciales iniciales estáticas.
5. Comprueba GET /api/health y que el acceso anónimo a /api/admin devuelva 401. Verifica inicio, RLS real, privacidad, exportación y borrado en un entorno aislado antes de incorporar datos personales.

## GitHub Pages

El flujo ci.yml compila, prueba y valida la subruta en cada cambio. pages.yml depende de dos variables inicialmente ausentes, CATALOG_VALIDATED y RELEASE_APPROVED. Mantenlas desactivadas mientras haya bloqueos. Una vez validados catálogo y permisos, configura Pages con GitHub Actions, especifica WAVE_API_BASE en formato https://api.ejemplo.es/api y habilita ambas variables con el valor true. Se publica únicamente dist en la ruta del repositorio. La API debe aceptar HTTPS y WSS bajo /api/live.

Para probar localmente el resultado por subruta, configura BASE_PATH=/wave-music/ en el entorno de la terminal antes de compilar y al arrancar. Ejecuta `npm run build`, `node scripts/check-pages.ts` y `npm start`. Con el servidor en el puerto predeterminado abre http://127.0.0.1:8787/wave-music/. Cada versión genera su propia caché del shell. Una actualización espera a que el usuario acepte reiniciar. Restaura la compilación anterior si falla una versión.

## Docker y OVH

El flujo está preparado y pendiente de ensayo. No se ha operado el servidor. En un entorno de pruebas independiente revisa primero las variables y los certificados. Ajusta APP_ORIGIN al dominio real y deja BASE_PATH=/ para dominio propio. El contenedor publica el puerto 18787 solo en loopback y tiene un presupuesto inicial de 0,65 CPU y 768 MB. Mide capacidad libre antes de instalarlo junto a otros proyectos. Mantén una única réplica para PGlite.

```bash
docker compose build
docker compose run --rm wave node api/server.ts init correo@ejemplo.es
docker compose up -d
docker compose ps
```

Valida deploy/nginx.conf como bloque separado, cambia nombre de servidor y rutas de certificados, activa redirección de HTTP a HTTPS en tu proxy y verifica `nginx -t` antes de recargarlo. La configuración incluye paso de WebSocket. La plantilla presupone que el proxy actual gestiona certificados. No sustituyas la configuración global de otros sitios. Para revertir, despliega la imagen anterior conservando el volumen. No elimines volúmenes durante una vuelta atrás.

## PWA, avisos y monitorización

En iPhone usa Safari, Compartir, Añadir a pantalla de inicio y Abrir como app si se ofrece. En Android usa Chrome y el menú Instalar aplicación. El Service Worker necesita HTTPS o localhost. Para push, genera claves VAPID fuera del repositorio, indica VAPID_SUBJECT, VAPID_PUBLIC y VAPID_PRIVATE en el backend. Tras el consentimiento, el radar busca novedades cada seis horas y avisa cuando la fecha de lanzamiento es posterior al seguimiento. La entrega push no se ha verificado con dispositivos.

Ejecuta el observador en otra máquina con WAVE_FRONTEND apuntando a la página y WAVE_HEALTH a /api/health. `npm run monitor -- --once` hace una lectura. `npm run monitor` escribe mediciones cada minuto hasta 30 días en .data/monitor.jsonl. El audio queda nulo y requiere una prueba adicional con autorización. No se ha lanzado un seguimiento permanente. Para el objetivo mensual del 99,9 % en 30 días son admisibles unos 43 min y 12 s de indisponibilidad. Distingue interrupción del producto, fallo del proveedor y silencio del propio monitor.

Activa AUTO_BACKUP=1 solo después de comprobar el directorio, espacio y política externa. Las copias se hacen cada 24 horas desde el arranque. Un reinicio vuelve a iniciar el contador. Usa un programador externo si necesitas horario fijo. El panel registra incidencias, últimos respaldos y latencia de las consultas. Quedan pendientes alertas externas y rotación. Ensaya la restauración como indica DATABASE.md.

Referencias [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages), [workflows personalizados](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages), [Vite](https://vite.dev/guide/static-deploy.html) y [planes de Supabase](https://supabase.com/pricing).

## Edición personal para revisión privada · 14 de diciembre de 2026

Con Node 24.12 o posterior, ejecuta `npm ci` y `npm run build -- --mode personal` para regenerar dist. Para una subruta usa `BASE_PATH=/wave-music/ npm run build -- --mode personal`. No exige secretos ni utiliza el servidor. Las búsquedas salen directamente hacia Audius. Conserva biblioteca, perfil y estadísticas en el navegador de cada dispositivo, sujetos a la cuota local y al borrado de datos. Exporta JSON en Cuenta antes de borrar datos. Los favoritos no migran al servidor automáticamente. El radar se consulta al abrir la sección y no envía notificaciones. Studio procesa archivos propios localmente.

La edición multiusuario sigue siendo la predeterminada con `npm run build`. Necesita su propia API y cuentas. Administración, invitaciones, Party, Connect y sincronización se reservan a esa edición. GitHub Pages continúa sujeto a las condiciones de publicación anteriores. La revisión personal no las modifica.

## Publicaciones de YouTube

GitHub Actions ejecuta scripts/youtube.py diariamente a las 05:21 UTC y al cambiar la configuración. La rama youtube-data recibe únicamente youtube.json. El cliente de Pages lee ese fichero sin transmitir la consulta al repositorio y conserva el artefacto de compilación como alternativa. Para actualizar localmente ejecuta `python3 scripts/youtube.py` desde la raíz y vuelve a compilar. El script valida IDs y exige que responda el primer canal y al menos el 80 % de los canales.

Opcionalmente, configura YOUTUBE_KEY como secreto de Actions restringido a YouTube Data API v3. El proceso de actualización intentará obtener hasta 50 publicaciones por canal con channels.list, playlistItems.list y videos.list. Cada petición consume cuota. La búsqueda en vivo requiere además desplegar la edición con backend y definir YOUTUBE_KEY en ese servidor. No añadas claves a Vite ni a los archivos públicos. La configuración de un secreto de Actions por sí sola no activa el buscador global en Pages.

## Búsqueda única de audio · 14 de diciembre de 2026

El índice de canales queda para identificar títulos de enlaces entrantes. La búsqueda unificada de audio no necesita YOUTUBE_KEY. La interfaz ya no muestra un buscador de vídeos.


## Adaptador privado yt-dlp (grabaciones autorizadas)

La imagen Docker instala yt-dlp 2026.12.12 en un entorno Python aislado. No se
habilita el adaptador si WAVE_YTDLP_REGISTRY está vacío. El reproductor de
GitHub Pages personal no ejecuta Python; la integración corresponde a la API
autenticada (edición familiar).

El operador conserva fuera del repositorio un JSON de grabaciones de Jamendo
con permiso de reproducción verificado. Cada entrada contiene:

- approved: true, después de revisar los derechos de la grabación concreta.
- rights: referencia escrita de la autorización.
- expiresAt: fecha ISO 8601 de vencimiento de la aprobación.
- territories: lista de países autorizados, incluyendo ES cuando proceda.
- recording: objeto íntegro de la ficha de Openverse de esa grabación.
  Solo se admiten fichas musicales de Jamendo, CC BY o CC0, con identificación
  coincidente del autor y del MP3 directo publicado por el índice.

El archivo no puede contener enlaces arbitrarios ni credenciales. Configura
WAVE_YTDLP_REGISTRY con la ruta absoluta visible para el proceso de Node
(por ejemplo /data/authorized-ytdlp.json en el volumen privado existente).
Limita los permisos de escritura al operador, no publiques este archivo ni
lo conviertas en un formulario accesible por usuarios. Para revocar una
entrada, actualiza el archivo y reinicia el proceso; las caducidades se
comprueban en cada búsqueda y resolución.

La API /api/v1/capabilities indica Jamendo con audio authorized-ytdlp y su
estado de activación. La búsqueda y las fichas de artista consultan el
registro. Al reproducir se vuelve a verificar la ficha de licencia, luego
yt-dlp inspecciona el MP3 público usando exclusivamente el extractor
genérico, sin descargar, sin plugins, sin credenciales y con un límite de
tiempo/concurrencia. Se devuelve solo la URL original publicada por Jamendo,
no URLs alternativas extraídas de otros sitios. Si una comprobación falla,
no se concede reproducción. El historial y la atribución se mantienen en
WAVE. No habilita el catálogo de Spotify ni extracción de YouTube.

Pruebas: `npm test`, `npm run build` y, con el ejecutable instalado,
`node scripts/check-ytdlp-live.ts`. Esta última prueba utiliza una ficha CC BY
conocida; no acredita el catálogo completo ni el servidor de producción.

En una instalación existente, conserva el volumen y la configuración
privada; **no ejecutes de nuevo el alta inicial ni borres volúmenes**. Haz
primero copia de seguridad y prueba la imagen fuera de producción. Tras
instalarla y configurar el registro, comprueba los endpoints autenticados
de capacidades, búsqueda y resolución, además de la reproducción real.

## yt-dlp personal con YouTube (VPS + Pages)

Solo para uso del propietario. Se activa en el .env del VPS y no toca el frontend.

1. En .env: `WAVE_YTDLP_SEARCH=1`, `WAVE_PUBLIC_API_URL=https://api.tudominio.es/api` y `WAVE_YTDLP_ARGS=--js-runtimes node`.
2. Reconstruye y reinicia: `docker compose up -d --build`. Mantén actualizada la versión de yt-dlp del Dockerfile: se rompe cuando YouTube cambia.
3. Comprueba que YouTube responde desde la IP del VPS: `docker compose exec wave /opt/wave-ytdlp/bin/yt-dlp --js-runtimes node --flat-playlist --dump-json "ytsearch2:quevedo"`. Si YouTube rechaza las peticiones desde esa IP, la fuente no funcionará y se deja desactivada (`WAVE_YTDLP_SEARCH=0`).
4. Comprueba /api/v1/capabilities (necesita sesión): YouTube debe aparecer con enabled=true.
