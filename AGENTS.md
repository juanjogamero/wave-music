# Continuar el proyecto WAVE

Lee README.md, el documento maestro privado si está disponible, docs/09-decisiones.md, TASKS.md, API_INTEGRATIONS.md y TESTING.md. En caso de conflicto, prioriza la petición vigente del propietario, las secciones 13–16 de la v1.4 y las decisiones posteriores que consten aprobadas. La matriz de estado en TASKS.md distingue alcance de resultados. La copia de Drive sirve de instantánea.

## Reglas de trabajo

- Mantén el acceso cerrado. No subas .env, .data, .cache, material de usuarios, credenciales ni enlaces firmados. Trabaja sobre una base temporal para QA.
- Preserva las referencias y el historial de cada persona. Añade migraciones acumulativas y ensaya la restauración antes de alterar datos existentes.
- Los permisos se evalúan en la API. Una fila de catálogo detectada no implica audio. No habilites integraciones comerciales, de pago, con anuncios o sin permiso. Separa el análisis local DJ de todo audio remoto.
- Los 500 registros proceden de una búsqueda limitada a diez resultados. No conviertas nulos en ceros. No reproduzcas 500 temas en bucle sin comprobar costes, licencia y reglas de medición. Los tonos de QA pertenecen solo a tests.
- Comprueba npm ci, npm test, npm run build, npm run e2e y la subruta de Pages. Registra por separado navegador emulado, móviles reales y servicios externos. La red de CI no necesita los proveedores en las pruebas deterministas.
- Añade cada cambio de alcance y su evidencia a CHANGELOG.md, TASKS.md y al registro de decisiones. Mantén la documentación en español. Los originales de Drive no se sobrescriben automáticamente.

## Siguiente trabajo

Empieza por CAT-03 y OPS-02. Si el catálogo continúa bloqueado, trabaja en API-02, AUDIO-03, PRIV-03 y PWA-03. No autorices Pages, ofertas de pago ni cambios sobre el VPS por tu cuenta.
