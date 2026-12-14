# Investigación del motor musical — 14 de diciembre de 2026

## Hallazgos
- Spotube separaba metadatos de Spotify y reproducción externa. Recibió un requerimiento de cese en mayo de 2025 y su versión actual adopta plugins de metadatos y reproducción. No es prueba de acceso autorizado e ilimitado al catálogo.
- En Reddit existen clientes alternativos de YouTube Music que usan interfaces internas y proyectos de autoalojamiento con bibliotecas de archivos. Las afirmaciones de sus autores no equivalen a pruebas de cobertura, disponibilidad o permisos.
- Navidrome sirve una biblioteca propia mediante Subsonic, monitoriza sus cambios y enriquece metadatos. Meelo constituye una referencia para UX y discografías. Ninguno proporciona por sí mismo el audio del catálogo de Spotify/YouTube.
- Spotify exige Premium para streaming mediante su plataforma y en 2026 ha restringido también Development Mode. YouTube Data API permite búsqueda, no entrega de archivos de audio. Su cuota inicial documentada es de 100 búsquedas diarias; el reproductor oficial y sus restricciones son independientes.

## Aplicación a WAVE
1. Desacoplar búsqueda y disponibilidad de reproducción. No ocultar fichas cuando no existe audio autorizado.
2. Mantener adaptadores aislados, estados de proveedor y resultados parciales explícitos. No sustituir originales por versiones. Mantener atribución y enlaces oficiales y respetar las condiciones de cada integración.
3. Separar despliegue de interfaz de actualización de catálogo: permitir una compilación de revisión claramente marcada con índice previo vigente; no declarar validado el catálogo ni saltar los controles de producción. Registrar hora de última actualización y fallos.
4. Probar JC Reyes y Bad Bunny como regresiones, además de consultas no indexadas. Distinguir resultados de prueba, metadatos reales y reproducción confirmada.
5. Conservar credenciales en backend, no en código público; verificar permisos y cuota. No implementar extracción no autorizada, elusión de DRM/anuncios ni redistribución sin derechos.
6. GitHub Pages público y noindex no constituyen control de acceso. Para revisión verdaderamente privada usar autenticación de servidor o entorno local.

## Fuentes
- https://www.reddit.com/r/degoogle/comments/1kes19o/spotube_is_prohibited_from_using_the_spotify_api/
- https://github.com/team-spotube/spotube/releases
- https://www.reddit.com/r/selfhosted/comments/1yafxlz/i_was_finally_able_to_replace_spotify_by_self/
- https://www.navidrome.org/docs/overview/
- https://github.com/Arthi-chaud/Meelo
- https://developer.spotify.com/blog/2026-02-06-update-on-developer-access-and-platform-security
- https://developer.spotify.com/policy
- https://developers.google.com/youtube/data/guides/quota_and_compliance_audits
- https://developers.google.com/youtube/terms/developer-policies

## Estado
Investigación documental; sin prueba de acceso al catálogo completo, sin cambio de reproductor ni publicación. El fallo previo de GitHub Actions en actualización del índice no se resuelve con los hallazgos por sí solos.
