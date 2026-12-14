# Seguridad y privacidad

## Límites de confianza

La interfaz y cualquier variable VITE_ deben considerarse públicas. Los secretos de proveedor, la conexión PostgreSQL y la clave de servicio de Supabase solo pertenecen al backend. La API y las páginas de usuario requieren HTTPS fuera de localhost. Restringe APP_ORIGIN al origen exacto y TRUST_PROXY a una instalación detrás de un único proxy confiable. Todas las rutas de GitHub Pages del mismo usuario comparten origen. Usa un dominio dedicado antes de manejar datos sensibles.

El modo local usa scrypt con sal aleatoria, N 32768, r 8 y p 3. Los tokens aleatorios de 256 bits se guardan mediante hash SHA-256 en el servidor. La invitación se liga al correo y caduca a las 48 h. Se sustituye al emitir otra para la misma dirección. La recuperación la inicia un administrador tras verificar a la persona por un canal conocido. El código temporal expira a los 30 minutos. Se consume en una transacción e invalida sesiones al recuperar. No se presupone que una dirección ya esté verificada por correo. El custodio debe entregar el enlace exclusivamente al destinatario.

Los tokens de sesión duran 14 días como máximo y se mantienen en sessionStorage. Un script malicioso del mismo origen podría leerlos. Antes de abrirlo fuera del círculo privado, revisar el modelo de sesión, CSP de la distribución estática, cookies HttpOnly de primera parte y segundo factor para administración. No copies invitaciones a chats públicos. Los tokens de invitación viajan en fragmentos retirados de la barra de direcciones por la interfaz.

## Controles implementados

- Backend con helmet, orígenes permitidos, cabecera Bearer, validación Zod, consultas parametrizadas y cuerpo JSON limitado a 192 KiB. Limitación por IP por minuto de 240 solicitudes globales, 12 de autenticación, 45 de catálogo, 65 de resolución y 20 de cambios administrativos. Una red familiar comparte IP.
- RLS, esquema privado, permisos por recurso, revisión optimista de listas y control de miembros y anfitrión. Desactivar un usuario invalida sus sesiones. El servidor verifica el rol DJ antes de abrir Studio. El código de análisis de archivos locales se distribuye como JavaScript y no constituye una barrera DRM.
- Las recomendaciones compartidas son voluntarias. La exportación JSON contiene datos sensibles. El borrado en la base activa no retira archivos externos, exportaciones descargadas ni copias históricas. En equipos compartidos usa un perfil de navegador por persona.
- Las portadas y el audio proceden de servidores de terceros que pueden observar IP y tráfico. No se guardan audio ni credenciales de los proveedores en la caché del Service Worker. Los destinos de Web Push se restringen a hosts admitidos.
- En Supabase desactiva el registro abierto. No conectes el cliente a una clave service_role. Los UID se crean en servidor y los privilegios se leen de la base local de WAVE. Valida en un entorno aislado las políticas, TLS y el rollback entre Auth y PostgreSQL.

## Operación ante un incidente

Revoca la sesión o suspende la cuenta. Deshabilita la integración afectada desde Administración. Rota el secreto en el servidor correspondiente, reinicia WAVE y verifica health, permisos y recuperación. Si la base puede estar dañada, conserva una copia protegida y prueba una restauración en otra base. Registra el alcance y las medidas sin guardar identificadores innecesarios. No publiques informes con direcciones, códigos temporales, contraseñas o URLs firmadas.

Pendientes de auditoría independiente, revisión del dominio y políticas de retención, cifrado y restauración externos, accesos Supabase reales y coste real de cuotas. El análisis npm de dependencias no sustituye una auditoría de seguridad.

Fuentes de diseño de los controles [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) y [alta en servidor](https://supabase.com/docs/reference/javascript/auth-admin-createuser).
