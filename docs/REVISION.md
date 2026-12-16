# Revisión de entrega · 14 de diciembre de 2026

Este documento conserva la revisión inicial. Para el estado posterior al reporte del socio, consulta el [seguimiento del 15 de diciembre](SEGUIMIENTO-QA.md).

**Dictamen.** La base permite pruebas locales del flujo de catálogo y espejo. Los primeros casos que necesitan un dispositivo físico son la alineación de hombros, el cruce de manos sobre la tela y el cambio de prenda por gesto. Las tiendas creadas localmente todavía no se comparten entre dispositivos.

## Qué se recuperó

- El árbol del probador del [PR 11 de Atajo Studio](https://github.com/Juanqita/atajo-studio/pull/11), revisión `1a5e3bb9b5a4763a4490afcff678a230af20c39b`, contiene la base del [PR 10](https://github.com/Juanqita/atajo-studio/pull/10) y añade movimiento, mangas, carga progresiva y caché.
- El commit [d66c47c](https://github.com/nicolasgilede-blip/Probador-3D/commit/d66c47c) conserva el mismo árbol Git de `web/probador`, la licencia y la configuración de Netlify. El [segundo commit](https://github.com/nicolasgilede-blip/Probador-3D/commit/8623de9) incluye los avisos de terceros y las exclusiones. El [código revisado](https://github.com/nicolasgilede-blip/Probador-3D/commit/4d77202) se puede comparar con esa base.
- Se excluyeron el sitio corporativo, los archivos de trabajo, los materiales comerciales y las capturas locales. La revisión de los archivos seleccionados no encontró credenciales ni datos reales de tiendas. Se compararon el modelo y los cinco archivos del motor con [sus fuentes](../THIRD_PARTY.md).

## Problemas reproducidos y corregidos

| Área | Problema observado | Resultado tras la corrección |
| --- | --- | --- |
| Cámara | Si el permiso llegaba después de salir, la cámara podía quedar activa. También ocurría ante un error de reproducción. | Se invalidan solicitudes anteriores y se detienen las pistas del espejo y del asistente de captura. |
| Caché | Al activar el servicio sin conexión se borraban cachés de otras aplicaciones del mismo origen. | Cada instalación administra su propio conjunto de cachés. Los archivos ausentes ya no reciben HTML en lugar de binarios. |
| Catálogo | Se podía abrir la cámara sin prendas o intentar probar una prenda oculta y ver otra. | Se explica el estado del catálogo antes de pedir la cámara. Se puede publicar o volver al catálogo según el caso. |
| Almacenamiento | El bloqueo de IndexedDB podía dejar la página vacía. | Se muestra una explicación y opciones para volver a intentar o abrir otra pestaña. |
| Enlaces | Entrar desde `index.html` con parámetros podía producir una ruta inválida a `widget.js`. | El enlace, el QR y el botón usan el directorio del probador. Se comprobó la apertura y el cierre del iframe. |
| Analítica | El total contaba la Oxford inicial y el detalle marcaba cero. Cargar ejemplos sin prendas fallaba. | El primer ajuste queda asociado a la prenda. La tienda vacía propone cargar una prenda antes de generar ejemplos. |
| Vista móvil y tótem | El carrusel tapaba parte del botón de compra y el precio se cortaba. | Se separaron los controles y el precio pasa a una segunda línea en pantallas estrechas. |

## Evidencia de pruebas

Windows, Node.js 24.16.0, Chrome 158 y Playwright Core 1.62.1. Se aplicaron las guías de reproducción y verificación de Superpowers y de prueba visual de Build Web Apps. El complemento Browser no estaba disponible. Se usó Playwright directamente en puertos temporales de `http://localhost`, ruta `/probador/`.

| Comprobación | Resultado |
| --- | --- |
| `npm test` | 27 aprobadas, 0 fallidas y 0 omitidas. Seis de caché, once de cámara, tres de espejo y siete de panel. |
| Identidad, contenido y errores de interfaz | Título Atajo Probador, siete tarjetas y controles visibles, sin pantalla en blanco ni superposición de error. |
| Capturas e interacción | A 1440 × 900 y 390 × 844 emulado se abrió el catálogo, se comprobó Compartir, se ajustó la Oxford y se cambió a lino. El enlace de WhatsApp contenía la prenda correcta. No se envió ningún mensaje. |
| Modelo de postura | Se usó una [foto pública de MediaPipe](https://storage.googleapis.com/mediapipe-assets/pose.jpg) como entrada temporal, con el modelo y WASM del proyecto. El desglose final registró una prueba por camisa. |
| Video y modo local | Con video sintético, modelo real y el servicio de caché habilitado, se alinearon hombros, se cambió de camisa y se comprobó que la pista terminó. Se reabrió el panel sin red con una sesión y dos pruebas. |
| Consola | Sin excepciones de la aplicación en los recorridos finales. La prueba aislada bloqueó intencionalmente el servicio de caché y las descargas externas para verificar el respaldo local. MediaPipe emitió un aviso sobre la comprobación de errores de OpenGL. |

Las pruebas de regresión se ejecutan con `npm test`. Las comprobaciones adicionales con la foto pública y el video sintético se realizaron aparte. No forman parte de la suite ni miden el rendimiento de una cámara física. Las capturas de esta revisión quedan fuera del repositorio público.

## Pendientes por prioridad

1. **Validar en tienda.** Probar una prenda fotografiada, giro de torso, puños, manos y gestos en iPhone, Android y el equipo de vitrina. Medir en frío y en caliente. Revisar el recorte al usar una cámara horizontal en vertical.
2. **Medir y entrenar para el espejo en vivo.** Seguir el [plan 4K](ESPEJO-4K.md). Los fps que se ven hoy miden dibujo. Una sesión con foto o una pantalla de alta resolución no certifican video 4K.
3. **Compartir catálogo y eventos.** Falta un servicio de datos con acceso por tienda. Validar desde dos dispositivos antes de usar el QR de una tienda nueva en un piloto real. Un widget en otro dominio puede tener almacenamiento independiente.
4. **Antes de vender.** Resolver textos de precio pendientes, definir planes, aclarar funciones futuras y validar el destino comercial de cada prenda. Faltan cuentas y pagos reales. Revisar límites de espacio, borrado y recuperación de datos y la precisión del conteo de selecciones repetidas.
5. **Automatización.** Los comandos de prueba funcionan en local. No se activó GitHub Actions ni un despliegue nuevo. La sesión de publicación tiene permiso de escritura, sin administración del repositorio ni permiso OAuth para crear flujos de GitHub Actions.
