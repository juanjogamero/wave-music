# Registro de decisiones · 14 de diciembre de 2026

El archivo maestro vigente es WAVE_Music_Documento_Maestro_V1.4.docx. Se volvió a recibir como V1.4(3).docx. Su SHA-256 es 8707861fbe663d01fcb3dcf2826ab868c6bd00087ab8698a6531e3c0e97949d7. La transcripción y el informe privado quedan fuera del repositorio público.

| ID | Decisión, motivo e implicación |
|---|---|
| D01 | Prevalece la solicitud vigente y después la v1.4, secciones 13–16. Se descartan el prototipo con datos de ejemplo y cualquier publicación previa a la aceptación. Se conserva el resto del alcance en TASKS.md. |
| D02 | Se respeta el objetivo final de coste 0 € y 500/500 de la sección 16. Sustituye la cobertura y presupuesto abiertos de la sección 10. Incluso lograr la muestra no demuestra catálogo universal. |
| D03 | Audius queda como primer transporte parcial. MusicBrainz y YouTube solo informan. SoundCloud queda cerrado hasta acreditar licencias, plan y requisitos. No se contrató nada. |
| D04 | Una URL operativa es una ruta de transporte, no una prueba de artista oficial o ausencia de anuncios. Se retuvieron las cinco coincidencias nominales y se conservaron sus registros técnicos. |
| D05 | Inter, símbolo propio y verde menta #46E79B reemplazan el acento provisional. Se mantiene la navegación musical familiar y la densidad ajustable. |
| D06 | Para poder ejecutar y probar hoy sin credenciales se admite PostgreSQL PGlite y autenticación local. El camino de Supabase conserva Auth y PostgreSQL. WebSocket reemplaza Realtime en esta versión de una sola instancia. Hay que validar el servicio alojado. |
| D07 | El análisis autorizado utiliza Web Audio y un worker local en lugar de FFmpeg en el VPS. Evita subir archivos del DJ y cargar CPU del servidor. Formatos sujetos a decodificación del navegador. La estimación de BPM y clave no está calibrada para todos los estilos. |
| D08 | La recuperación usa código de administrador y entrega privada. Evita añadir una cuenta SMTP o exponer secretos. Se exige verificar al destinatario por otro canal. |
| D09 | Orden de fases y carpetas conforme al encargo más reciente. El código vive en Git, Drive conserva el original y un corte de continuidad. La aprobación funcional de la plataforma permanece pendiente. |
| D10 | Los datos se sincronizan con el servidor y las pistas se sirven desde el proveedor. En local, la terminal y el equipo deben seguir encendidos. La sesión del navegador y la cola no se trasladan automáticamente a otro dispositivo. |
| D11 | No se encontró un repositorio WAVE entre los 43 visibles de la cuenta consultada. El conector no permite crear el repositorio y la terminal no tenía sesión de GitHub. Se entrega historial en bundle en lugar de tocar otro repositorio. |

## Edición personal · 14 de diciembre de 2026
El propietario solicitó ver WAVE ya. Se separó la revisión privada del lanzamiento familiar para evitar publicar datos privados o habilitar administración sin backend. La edición personal comparte la interfaz y la validación de Audius con la edición completa. Usa otro espacio de identificadores y almacenamiento local, sin credenciales de servidor. Las decisiones sobre el catálogo comercial siguen abiertas.

## Revisión para GitHub Pages
El propietario solicitó una URL pública de revisión. Se separó el código en main del sitio estático en gh-pages. El perfil inicial es genérico y el acceso multiusuario requiere un servidor independiente.

## Descubrimiento en Pages

Por petición del propietario se amplía Inicio con mixes, artistas y accesos personales. Ajustes del dispositivo se guardan automáticamente. Perfil, apariencia y modos conservan el formulario de guardado. Para mantener los datos existentes se usa la misma clave de biblioteca. Separación explícita de enlaces comerciales y transporte autorizado. El acceso a los archivos de Studio permanece local.

## YouTube
Se elige vídeo oficial visible y selección voluntaria frente al requisito inicial de audio sin anuncios. La integración es opcional, separada del reproductor de audio. No se certifica el catálogo comercial. El usuario pidió conectar Spotify o YouTube Music y priorizar publicaciones de artista.

## Búsqueda única de audio · 14 de diciembre de 2026

La última petición sustituye la decisión de mostrar vídeos. Solo se ofrecen pistas de audio elegibles en la cola. Se conserva el índice para identificar títulos al pegar enlaces. Ninguna clave de búsqueda resuelve el acceso gratuito al catálogo comercial sin publicidad.

## Corrección de relevancia y cobertura

La búsqueda unificada distingue perfiles de proveedor y referencias externas de catálogo de las pistas con fuente elegible. No se atribuye a un perfil la identidad oficial por mera similitud del nombre. Se consultan fichas comerciales sin incorporar previews, vídeo, audio nuevo ni cambiar el requisito de coste cero. Se prepara el cambio en rama de revisión, sin alterar main, gh-pages, almacenamiento local ni credenciales. Pendiente comprobar compilación y disponibilidad real.

## D-YT · yt-dlp personal con YouTube · 15 de diciembre de 2026

El propietario pide que aparezcan todos los artistas y canciones, sin vídeo, sin pagar y sin Premium, y asume los riesgos por tratarse de un proyecto personal que no se difunde. Se añade un adaptador opcional (WAVE_YTDLP_SEARCH=1) que busca con yt-dlp y devuelve la URL temporal de audio. Sustituye, solo para esta edición personal y mientras esté activado, la exclusión de YouTube para audio. Incumple las condiciones de uso de YouTube y no concede derechos sobre las grabaciones. Si el proyecto se comparte con terceras personas o se publica, debe desactivarse. La URL depende de la IP y de que yt-dlp siga funcionando con YouTube.

### D-YT · modo VPS (15 de diciembre de 2026)

Con el frontend en GitHub Pages y la API en un VPS, la URL de audio que entrega YouTube no sirve al navegador porque está ligada a la IP del servidor. Con WAVE_PUBLIC_API_URL definida, la API retransmite el audio por GET /api/ytdlp/audio/:ref con una firma HMAC de 3 horas emitida por /api/v1/playback/resolve (la clave es aleatoria por proceso). No se guarda audio en disco. YouTube puede rechazar las peticiones desde la IP del VPS; en ese caso la fuente no estará disponible y no se implementan medidas para eludir esa restricción.

## D-IT · catálogo iTunes con preescucha de 30 s · 15 de diciembre de 2026

El propietario pide que aparezcan todos los artistas y canciones como en Spotify y que se puedan reproducir. Se añade iTunes como fuente de catálogo y de preescucha (30 s). Las canciones completas siguen dependiendo de Audius, Jamendo y los demás proveedores. Las preescuchas son material promocional de Apple: no se descargan, no se guardan y siempre se enlaza a la ficha de Apple Music. Se limita a dos peticiones por búsqueda por el límite de Apple (unas 20 por minuto).

### D-IT · audio completo opcional (15 de diciembre de 2026)

Cuando WAVE_YTDLP_SEARCH=1, las pistas de iTunes buscan primero su grabación equivalente en YouTube (misma duración ±4 s, mismo título y artista) y la API entrega ese audio por el proxy firmado; si no hay coincidencia o YouTube rechaza la IP del servidor, se reproduce la preescucha de 30 s. El reproductor ya prueba las URL en orden, así que el cambio es transparente. Sin YouTube accesible desde el servidor, el resultado es solo preescucha.

### D-IT · sin preescuchas por defecto (15 de diciembre de 2026)

El propietario no quiere fragmentos de 30 s. Las pistas de iTunes se reproducen enteras desde YouTube (yt-dlp) o, si no, desde una grabación equivalente de Audius (misma duración ±4 s, título y artista). Si no hay ninguna, la API responde que no hay audio. La preescucha solo se usa con WAVE_ITUNES_PREVIEW=1. Sin YouTube accesible desde el servidor, cobertura limitada al catálogo de Audius.

### D-YT · reproductor oficial incrustado (15 de diciembre de 2026)

La prueba desde el VPS (OVH) mostró que la búsqueda con yt-dlp funciona pero la extracción de audio falla con «Sign in to confirm you're not a bot». Con WAVE_YOUTUBE_EMBED=1, yt-dlp solo busca y empareja cada pista con hasta tres vídeos equivalentes (misma duración ±4 s, título y artista). El navegador los reproduce con el IFrame Player API oficial desde la IP de la persona oyente. El reproductor permanece visible (356×200 px) mientras suena, como exigen las condiciones de YouTube, y puede mostrar anuncios. No se oculta el vídeo, no se bloquean anuncios y no se extrae audio. Prioridad de reproducción: audio directo (Audius u otros proveedores) y, si no hay, YouTube incrustado. WAVE_YTDLP_SEARCH=1 queda reservado a la extracción local y debe mantenerse en 0 en el VPS mientras YouTube bloquee su IP. Limitaciones: algunos titulares desactivan la inserción (error 101/150, se prueba el siguiente vídeo) y la reproducción con pantalla bloqueada en móvil depende del navegador.
