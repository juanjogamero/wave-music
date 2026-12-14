# Búsqueda global: estado de despliegue (14/12/2026)

- Spotify Client Credentials funciona en Actions. Las condiciones del nivel Personal impiden integrar su contenido con otros servicios sin autorización. No se exportan credenciales ni datos de Spotify al sitio estático.
- GitHub Pages contiene la edición personal y no dispone de un servidor para consultas de API con secretos. La búsqueda de Spotify enlaza a su servicio oficial; no se presenta como un catálogo integrado.
- La rama catalogo-spotify-youtube incorpora youtubePage en api/providers.ts y la paginación del endpoint autenticado /api/catalog?source=YouTube&q=...&pageToken=... . Consulta la API oficial por título, no solo los canales indexados, y recupera permiso de inserción por vídeo. La edición con servidor lo utiliza cuando YouTube está activado.
- Para habilitar búsqueda global dentro de WAVE sin claves en el navegador se necesita desplegar el backend privado existente con YOUTUBE_KEY y su autenticación. No hay acceso de despliegue al VPS verificado en esta sesión; no se han contratado servicios ni publicado secretos.
- No declarar operativa la búsqueda global interna hasta verificar el servidor real, las cuotas, autenticación, CORS y reproducción. La interfaz estática mantiene el índice y enlaces oficiales.
