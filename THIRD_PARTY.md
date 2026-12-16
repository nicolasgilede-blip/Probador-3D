# Origen y dependencias

El primer commit conserva `LICENSE`, `netlify.toml` y el árbol `web/probador` de [Atajo Studio, PR 11](https://github.com/Juanqita/atajo-studio/tree/1a5e3bb9b5a4763a4490afcff678a230af20c39b/web/probador). El código de Atajo conserva su [licencia MIT](LICENSE). Los avisos propios de los componentes de terceros se mantienen.

| Componente | Procedencia y comprobación |
| --- | --- |
| `web/probador/vendor/qrcode.js` | Generador de [Kazuhiko Arase](https://github.com/kazuhikoarase/qrcode-generator). [Licencia MIT](licenses/qrcode-MIT.txt). |
| `lib/vision_bundle.mjs` y los cuatro archivos de `wasm/` | Coinciden byte por byte con el paquete [@mediapipe/tasks-vision 0.10.14](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.14). [Apache 2.0](licenses/Apache-2.0.txt). |
| `models/pose_landmarker_lite.task` | [Pose Landmarker Lite](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker), float16, revisión 1. Coincide con el [archivo de Google](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task). SHA-256 `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`. |
| Tipografías Inter y Unbounded | Se consultan en Google Fonts al cargar la página. |
| `playwright-core` | Herramienta de pruebas de desarrollo, fijada en `package-lock.json`. [Apache 2.0](licenses/Apache-2.0.txt). |
| `@electric-sql/pglite` | PostgreSQL temporal para pruebas del catálogo. Solo desarrollo. [Apache 2.0](licenses/Apache-2.0.txt). |

El motor intenta cargar recursos de jsDelivr y Google Storage y tiene copias locales de respaldo. Al actualizar el motor hay que conservar juntas las versiones de la librería, los binarios y los cargadores, revisar las condiciones de los modelos y cambiar la versión de caché de recursos pesados en `sw.js`. No se incluyen pesos de entrenamiento del futuro espejo 4K.
