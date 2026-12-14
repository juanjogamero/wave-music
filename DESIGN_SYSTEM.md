# Identidad visual

WAVE usa una marca de onda propia, Inter variable local con licencia OFL, iconos Lucide y un acento verde menta. La estructura de la interfaz prioriza el contenido, la búsqueda y el transporte persistente.

| Token | Valor inicial | Uso |
|---|---|---|
| bg / base | #060707 / #121313 | Contorno y lienzo principal |
| layer / hover | #1C1E1E / #292B2B | Panel interior, fila activa y estados |
| fg / muted | #FAFAFA / #A9AEAE | Texto y metadatos |
| accent | #46E79B | Reproducir, foco, favorito y controles activos |
| danger | #FF9797 | Error o acción destructiva sobre fondo oscuro |
| Títulos | 29–46 / 21–27 / 17 px | Página, sección y grupo |
| Texto | 14–15 / 12–13 / 10–11 px | Cuerpo, referencia y etiqueta breve |
| Espaciado | 4, 8, 12, 16, 20, 24, 32 px | Escala base, con márgenes fluidos |
| Portadas | 128 / 161 / 210 px de referencia | Ajuste de columnas según el espacio útil |
| Filas | 50 / 60 / 71 px | Densidad compacta, normal o amplia |

La cabecera de escritorio mide 68 px. La barra lateral se ajusta entre 207 y 340 px. A 1.100 px el panel se superpone, por debajo de 901 px se simplifican controles y hasta 760 px se activa la navegación móvil. Las consultas de contenedor ajustan portada, carruseles y filas a 950, 750 y 550 px. El móvil admite áreas seguras y gestos sobre portada y minirreproductor.

Icon es un botón nativo con nombre accesible, estado, foco y título emergente. Art prueba espejos de la portada y muestra un disco neutro en ausencia de imagen. Modal usa dialog con cierre por Escape. Las pestañas y filtros indican selección. Los formularios tienen etiquetas persistentes. Se usa realimentación de carga, error con reintento, vacío explícito y avisos de sesión. Las transiciones duran 150–160 ms y respetan la preferencia de movimiento reducido. La identidad permite tema claro, oscuro y OLED.

La auditoría inicial de contraste y etiquetado cubre el aspecto predeterminado. Faltan contrastes de todos los acentos elegibles, lector de pantalla en dispositivos reales y verificación de todos los objetivos táctiles.
