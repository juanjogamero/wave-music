# WAVE Music · 0.1.0

Aplicación privada en español para escuchar música, mantener una biblioteca y organizar sesiones con amigos. Corte de desarrollo del 14 de diciembre de 2026. El documento maestro se mantiene en privado. La versión 1.4 identifica ese documento. La aplicación sigue en desarrollo.

[Abrir la edición personal en GitHub Pages](https://juanjogamero.github.io/wave-music/)

Esta edición guarda la biblioteca en el navegador. No introduzcas datos sensibles en un equipo compartido. El catálogo comercial sigue sin validar. Hay búsqueda y reproducción de pistas de Audius con acceso habilitado. Una pista de control llegó al final en Chromium. De 500 consultas comerciales, cinco dieron coincidencia textual y ninguna permitió acreditar la grabación. Consulta el [informe de pruebas](TESTING.md) y la [matriz](reports/WAVE-Matriz-500.csv).

## Arranque local de la edición con servidor

Necesitas Node.js 24.12 o posterior, npm e internet. Descomprime en una carpeta privada con permisos de escritura. En Windows abre **Iniciar-WAVE.cmd**. En macOS o Linux ejecuta **bash iniciar-wave.sh**. El primer arranque instala las dependencias con el archivo de bloqueo. La entrega incluye la interfaz compilada.

1. Indica tu correo en la terminal. El servidor generará una dirección de alta con un código privado y de un solo uso. No se envía correo.
2. Abre esa dirección completa en el mismo ordenador. Introduce el mismo correo, un nombre y una contraseña de 10 a 128 caracteres. Si vuelves a iniciar el proceso antes de registrarte, usa el último enlace.
3. Tras entrar, pulsa el avatar y abre **Administración**. Genera una invitación individual para el perfil Usuario o DJ. Cópiala y compártela solo con el destinatario. Una URL de 127.0.0.1 sirve únicamente en ese ordenador. Para otras personas hace falta completar el despliegue HTTPS.
4. Prueba **Inicio → Destacado del día → Reproducir**. Con **Buscar** puedes localizar música y abrir álbumes. Pulsa el corazón para guardar una pista y los tres puntos para añadirla a listas o enviarla a un amigo. El audio requiere red.
5. Deja la terminal abierta. Para detener, pulsa Ctrl+C y espera al cierre. En siguientes arranques abre la dirección local indicada en la terminal. Los datos se conservan en .data. No elimines esa carpeta ni abras dos procesos contra el mismo directorio.

## Arranque desde Git

```bash
npm ci
npm run build
npm run local
```

Para trabajar con recarga en caliente usa primero `npm run init -- correo@ejemplo.es` con tu dirección real y, después, `npm run dev`. Abre la dirección de Vite y utiliza **Tengo una invitación**. Para recuperar la primera cuenta con acceso al servidor, detén el proceso local y ejecuta `npm run reset -- correo@ejemplo.es`. Reinicia y usa **He olvidado mi contraseña**. El código caduca en 30 minutos.

## Qué probar

- Crea una playlist con BPM mínimos, un género o favoritos olvidados. Añade pistas a mano, edita y recupera una versión.
- Con dos cuentas, intercambia los códigos de WAVE Connect, acepta la amistad y comparte una recomendación. Activa expresamente la visibilidad de favoritos para la comparación. La sesión privada impide almacenar nuevas escuchas.
- Abre WAVE Party y usa el QR o enlace con otra cuenta del mismo despliegue. Cada petición se vota una vez por persona. El anfitrión decide qué reproducir.
- Para Studio crea un segundo usuario con rol DJ. Abre la invitación en otro perfil de navegador. La mezcla de dos archivos locales requiere permiso para procesarlos. El administrador gestiona accesos y tiene una experiencia de escucha normal.
- Usa Ctrl+K para buscar, espacio para reproducir o pausar y los gestos del minirreproductor para cambiar de pista o ampliarlo.

## Mapa del repositorio

| Tema | Referencia |
|---|---|
| Alcance y continuidad | [AGENTS](AGENTS.md), [tareas](TASKS.md), [hoja de ruta](ROADMAP.md), [registro](CHANGELOG.md) |
| Motor y proveedores | [Integraciones](API_INTEGRATIONS.md), [decisiones](docs/09-decisiones.md) |
| Diseño | [Sistema visual](DESIGN_SYSTEM.md), [experiencia de uso](docs/03-UX.md) |
| Ingeniería | [Arquitectura](ARCHITECTURE.md), [datos](DATABASE.md), [seguridad](SECURITY.md) |
| Operación | [Pruebas](TESTING.md), [despliegue](DEPLOYMENT.md), [.env.example](.env.example) |

Para obtener una copia con historial, ejecuta `git clone https://github.com/juanjogamero/wave-music.git`.

## Abrir la revisión personal
Consulta el apartado de edición personal en [DEPLOYMENT.md](DEPLOYMENT.md). El proyecto incluye las dos modalidades, personal en navegador y multiusuario con servidor.

## Búsqueda unificada en la web

[Buscar música](https://juanjogamero.github.io/wave-music/#search). Pages combina la biblioteca con las pistas de Audius y los lanzamientos de Netlabels con MP3 públicos y licencia declarada CC BY 4.0. El permiso de audio se vuelve a consultar al pulsar reproducir. El catálogo es parcial. El buscador filtra versiones identificadas por título o metadatos salvo petición expresa y permite incluirlas de nuevo. La coincidencia del nombre del artista no certifica la autoría.

«Ver también fichas sin audio» muestra enlaces externos opcionales. No se incorporan a la cola. Las rutas antiguas de canales abren la búsqueda musical. Los enlaces de vídeos reconocidos en el índice pueden ayudar a buscar el título. No se abre un reproductor de vídeo.
