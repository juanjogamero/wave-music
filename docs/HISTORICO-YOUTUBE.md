# Catálogo histórico de YouTube — 14/12/2026

## Causa
El feed Atom aporta publicaciones recientes; no es una discografía. El antiguo actualizador Data API leía una sola página de hasta 50 vídeos. El filtro de títulos descartaba publicaciones musicales cuyo nombre no incluía separador ni texto promocional.

## Nuevo comportamiento
- El actualizador oficial obtiene la playlist de uploads del canal y recorre nextPageToken, consultando los detalles de cada lote de hasta 50 IDs. Por defecto, 20 páginas por canal (hasta 1.000 publicaciones examinadas); YOUTUBE_HISTORY_PAGES permite entre 1 y 100 páginas. La cobertura se registra por artista; llegar al final de las publicaciones del canal no implica una discografía completa.
- Las publicaciones confirmadas de categoría 10 por la API no necesitan un separador en su título. Se conservan el filtro de versiones y las reglas de exclusión de material no musical.
- El buscador personal ofrece histórico paginado para los canales conocidos y búsqueda global para cualquier artista o título. La clave restringida del navegador se conserva exclusivamente en memoria mientras se usa la aplicación. Los resultados sin permiso de inserción se abren en YouTube Music.
- El actualizador diario toma como punto de partida el índice publicado, no sustituye un histórico API por un feed reciente si falla la API. Se aplica el límite de vigencia de metadatos de 29 días existente.

## Activación imprescindible
1. Activar YouTube Data API v3 en https://console.cloud.google.com/apis/library/youtube.googleapis.com.
2. Crear una credencial propia y restringirla a la API. Para el actualizador, añadir la clave de servidor como secreto YOUTUBE_KEY en Settings / Secrets and variables / Actions del repositorio. No usar una clave con restricción de referente de navegador para Actions.
3. Para la edición personal, crear otra clave restringida a la API y al referente HTTPS de WAVE; introducirla dentro de Buscar / Catálogo y conexiones. No enviar claves al chat ni publicarlas en Git.
4. Comprobar el resultado real y la cuota antes de afirmar que el catálogo creció. El acceso a Spotify y reproducción completa sin anuncios no están resueltos.

## Pruebas
scripts/test_youtube_history.py: dos páginas y límite de cobertura. scripts/check-personal.ts: histórico de dos páginas y título antiguo mediante respuestas API simuladas, además de conservar el diseño. Ninguna prueba simulada confirma acceso real a toda la música.
