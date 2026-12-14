# Búsqueda global WAVE — GitHub Pages + VPS existente

La interfaz continúa en GitHub Pages. El VPS ejecuta solo el servicio de búsqueda oficial y no almacena ni retransmite audio. El reproductor visible de YouTube entrega el contenido directamente al navegador. No se requiere Vercel ni un alojamiento adicional.

## Despliegue pendiente
- Usar un directorio aislado del VPS existente, después de comprobar capacidad, puerto 18788 libre y proxy HTTPS. El contenedor de `hosting/search-gateway/compose.yaml` publica únicamente en loopback. Presupuesto configurado: 128 MiB y 0,25 CPU.
- Mantener `YOUTUBE_KEY` y `WAVE_SEARCH_ACCESS` (código independiente aleatorio de al menos 24 caracteres) en un archivo privado .env fuera del control de versiones; no transmitirlos por chat ni registrarlos. Comprobar restricciones de la clave para el servidor. No hay acceso de despliegue confirmado al VPS.
- Configurar el proxy HTTPS existente para el nombre DNS autorizado y la ruta /api/search hacia 127.0.0.1:18788. No sustituir la configuración de otros sitios. Comprobar certificados y configuración del proxy antes de recargar. No publicar el puerto Node directamente.
- Comprobar /health local, petición sin código (403), petición autorizada y preflight de CORS desde el origen de Pages. No declarar el servicio operativo hasta comprobar una búsqueda real desde WAVE.
- Configurar la variable pública de repositorio WAVE_SEARCH_URL con la URL HTTPS comprobada del endpoint /api/search. Nunca poner una clave en una variable VITE_. Recompilar y validar la edición personal.
- El código familiar se mantiene en memoria de la sesión. No es un sistema de cuentas completo. El proyecto conserva los límites de cuota de YouTube; no promete todo el catálogo de Spotify ni reproducción sin publicidad.
- MusicBrainz y Cover Art Archive siguen siendo fuentes complementarias. Spotify requiere autorización para integrar su contenido con streams de otra plataforma.

No se ha instalado nada en el VPS ni contratado alojamiento. La configuración de Vercel anterior queda opcional y no es necesaria.

Prueba de lógica del gateway: `node --test hosting/search-gateway/tests/search.test.mjs`.
