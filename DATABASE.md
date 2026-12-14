# Datos y recuperación

El esquema está en [db/001.sql](db/001.sql). Se crea automáticamente para PGlite. En un proyecto nuevo de Supabase con acceso privado ejecuta la migración como propietario del esquema wave. No añadas wave a los esquemas públicos de PostgREST. Configura conexión TLS de servidor, URL y clave de servicio. Deshabilita las altas abiertas en Supabase Auth. Verifica los tres roles antes de invitar.

| Tablas | Datos y reglas |
|---|---|
| accounts, invites, sessions | Identidades, código de amistad, preferencias con revisión, invitaciones por correo y fin de sesión. |
| tracks, likes, follows | Registro con ID interno, referencia del proveedor, favoritos, artistas y fecha de seguimiento. |
| plays, radar | Escuchas con segundos acumulados de forma idempotente y lanzamientos por cuenta. |
| lists, versions | Lista con dueño, editor opcional, caducidad, privacidad y reglas. Se conservan revisiones de los IDs de las pistas. |
| friends, inbox | Relación bilateral única, solicitudes, recomendaciones personales y reacciones. |
| circles, circle_members | Grupos de distribución que solo ve el propietario. |
| rooms, members, requests, votes | Sala por UUID, participantes, peticiones, orden, bloqueos y un voto por cuenta y propuesta. |
| push, settings, incidents | Suscripciones sensibles, estado operativo y alertas. |

Los UUID de cuenta coinciden con la identidad remota en el modo Supabase. Los IDs de pista se derivan de una referencia externa con un espacio de nombres propio. La ficha y las relaciones se guardan aunque se desactive la fuente. La futura migración a una tabla canónica con varias referencias por grabación debe conservar los IDs actuales y los favoritos. Se compara ISRC al resolver alternativas ya conocidas. El índice por artista y los de historial y titular reducen consultas.

RLS está habilitada en todas las tablas. El esquema revoca el acceso público. Si existe auth.uid(), las tablas personales compatibles añaden condición de lectura por propietario para authenticated. El resto queda denegado sin políticas para clientes directos. El servidor usa una conexión privilegiada y aplica sus propios permisos a cada operación. La verificación local comprueba RLS activada y permisos HTTP. Falta una validación con JWT y roles reales del proyecto alojado.

## Copias

1. Desde Administración elige Crear copia. El fichero JSON gzip versión 1 se escribe con permisos 0600 fuera de la raíz estática. Incluye cuentas locales y hashes, favoritos, listas, grupos, salas, votos, historial, configuración y radar. Se excluyen sesiones, invitaciones y destinos push. Una copia de Supabase Auth requiere un mecanismo específico.
2. Conserva una copia cifrada fuera del servidor. Una copia gzip no aporta cifrado. La rotación por antigüedad y el almacenamiento externo son operaciones pendientes.
3. Para restaurar detén el proceso y selecciona otro DATA_DIR vacío o una base vacía con esquema aplicado. Ejecuta `npm run restore -- /ruta/privada/copia.json.gz`. Se rechaza un destino con filas existentes. La carga se ejecuta en transacción.
4. Comprueba cuentas, favoritos, listas y escuchas de control. En remoto verifica primero que existan los UID de Auth. Nunca uses una restauración como borrado de la base activa.

La eliminación de una cuenta borra en cascada relaciones personales de la base viva. Los archivos de recuperación previos y los ajustes exportados deben gestionarse por separado. Studio conserva metadatos de preparación en el navegador. No se incluye el audio en copias ni exportaciones.
