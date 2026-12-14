# Arquitectura técnica

## Flujo de datos

La interfaz React se compila con Vite y usa TypeScript, Tailwind, estilos propios, Motion e Inter local. Las rutas por fragmento conservan un único motor HTMLAudioElement en App. Solo se cargan administración, Studio, cuenta y comunidad cuando se necesitan. El navegador pide datos JSON a Node. Recibe URLs temporales del proveedor solo al pulsar reproducir y obtiene el contenido directamente. El servidor no descarga ni recodifica música.

| Componente | Responsabilidad |
|---|---|
| src/main.tsx y App.tsx | Alta, estado de sesión, rutas, estructura, actualizaciones de PWA y avisos. |
| src/Music.tsx y discover.ts | Catálogo, filtros, edición, recomendaciones y reglas sobre pistas conocidas. |
| src/player.tsx | Cola de sesión, transporte, gestos, escucha efectiva y Media Session. |
| src/Community.tsx, Account.tsx y Admin.tsx | Colaboración, perfil, métricas y tareas administrativas. |
| src/Studio.tsx, dsp.ts, analysis.worker.ts | Web Audio local, lectura PCM y cálculo fuera del hilo de interfaz. |
| api/server.ts, auth.ts, library.ts | HTTP, WebSocket, autorización, límites, transacciones y permisos por recurso. |
| api/providers.ts y src/identity.ts | Búsqueda, detalle, acceso, coincidencia estricta, metadatos y protección frente a fallos. |
| api/db.ts, db/001.sql y api/ops.ts | Persistencia, copias, mantenimiento, radar, notificaciones y métricas. |

## Opciones de ejecución

Para una instalación doméstica independiente se usa PostgreSQL embebido PGlite con un único escritor y autenticación local scrypt. La instalación conectada usa PostgreSQL por pg y Supabase Auth desde el servidor. No se necesita una clave de servicio en el navegador. Los entornos se configuran antes de crear usuarios. Cambiar de modo requiere planificar la migración de identidades. El modo conectado no se ha ensayado con una cuenta remota.

Se optó por WebSocket, alternativa prevista en la sección 06, para reutilizar el backend en los dos modos. La primera trama privada autentica la conexión. Un aviso sin contenido solicita recargar el estado autorizado del usuario. Hay reconexión con espera progresiva y actualización al recuperar foco o red. Este diseño abarca una instancia. Para varios procesos se necesita un bus de eventos compartido o Supabase Realtime y probar sus políticas.

## Contratos

| Operación | Ruta y resultado |
|---|---|
| Estado público mínimo | GET /api/health comprueba la consulta de base. |
| Identidad | POST /api/auth/register, /login y /reset. Token de sesión por cabecera Bearer en el resto. |
| Colecciones | GET /api/state, /api/stats, /api/versions/:id, /api/radar. |
| Descubrimiento | GET /api/catalog con q, full, source, offset, artist o set. Los enlaces de YouTube se separan. |
| Reproducción | GET /api/stream/:id vuelve a comprobar elegibilidad. Un 409 impide continuar. |
| Cambios | POST /api/action/:key valida el propietario, rol y revisión. Las escrituras de salas bloquean la fila en su transacción. |
| Cuenta | GET /api/export y /api/sessions, POST /api/logout y /api/action/erase. |
| Operación | GET /api/studio y /api/admin. POST /api/admin/:op, /api/push, /api/radar y /api/failure. |

## Capacidad y fallos

Una caché en memoria de hasta 80 consultas fusiona llamadas idénticas. Los permisos se reconsultan al reproducir. El circuito se pausa con 429 o cuatro fallos, aplica una espera y evita bloquear otros proveedores. La búsqueda funciona por páginas, las filas se muestran de 40 en 40 y el estado reciente acota el historial a 1.500 escuchas. Las estadísticas usan la tabla completa. El documento de estado todavía agrega favoritos y listas completas. Antes de bibliotecas de gran tamaño, paginar también ese estado, recortar datos sin referencias y medir la exportación y las copias con volumen real.

El análisis de audio se ejecuta en el navegador. El worker estima BPM mediante detección de ataques y autocorrelación. Estima tonalidad mediante energía de cromas y perfiles tonales. No hay análisis, EQ, descarga ni mezcla de un stream de Audius. Las funciones de análisis se apoyan en archivos autorizados y una envolvente de 480 puntos.
