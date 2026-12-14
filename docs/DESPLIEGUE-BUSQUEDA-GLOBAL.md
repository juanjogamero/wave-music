# Búsqueda global WAVE — servicio independiente

La edición pública estática no ejecuta el backend. Este servicio permite consultar la API oficial de YouTube bajo demanda desde WAVE sin publicar la clave en JavaScript. No ofrece el catálogo de Spotify ni garantiza todas las grabaciones. El reproductor sigue siendo la inserción oficial visible de YouTube.

## Despliegue
- Crear un proyecto Vercel Hobby, para uso personal no comercial, desde esta rama, con directorio raíz `hosting/search-gateway`.
- Configurar como secretos del servidor `YOUTUBE_KEY` (credencial ya existente en GitHub Actions) y `WAVE_SEARCH_ACCESS` (código independiente y aleatorio para los usuarios autorizados).
- Configurar la variable de repositorio `WAVE_SEARCH_URL` con la URL HTTPS comprobada del endpoint `https://<proyecto>.vercel.app/api/search`. Nunca introducir YOUTUBE_KEY en una variable VITE_.
- Probar que una consulta sin código devuelve 403 y una consulta autorizada devuelve vídeos musicales insertables y paginación. Verificar límites de YouTube, coste cero del plan y controles de acceso.
- La clave de servidor y el código deben mantenerse fuera del repositorio. La disponibilidad de Vercel y la cuenta aún no se han confirmado. No se ha desplegado el servicio ni se ha contratado un plan de pago.
- Google aplica una cuota al proyecto. Una aplicación privada puede agotar la cuota y debe mostrar el error, no rotar claves ni evadir restricciones.

`node --test hosting/search-gateway/tests/search.test.mjs` prueba el servicio con respuestas simuladas.
