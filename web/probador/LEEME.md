# Atajo Probador · Guía del motor

Para instalar y probar la versión actual, consulta el [README](../../README.md), el [recorrido del socio](../../docs/PRUEBAS.md) y la [revisión técnica](../../docs/REVISION.md).

Plataforma por suscripción para que las tiendas de ropa tengan su propio probador virtual. Esta es la **versión demo**: todo corre en el navegador y los datos se guardan en ese navegador (IndexedDB). No hay servidor, cobros ni cuentas reales todavía.

## Qué se puede mostrar

| Ruta | Qué es |
|---|---|
| `#/` | Página de inicio del producto con planes |
| `#/planes` | Detalle de los planes Vitrina, Tienda y Cadena |
| `#/registro` | Crear una tienda (nombre, enlace, WhatsApp, plan) |
| `#/panel` | Panel de la tienda: resumen, primeros pasos y lo que viene |
| `#/panel/prendas` | Catálogo: publicar, ocultar, editar, probar |
| `#/panel/prendas/nueva` | Captura guiada: consejos, foto con revisión de luz, nitidez y fondo, recorte automático (sensibilidad elegida sola), puntos de hombros, ruedo, axilas, codos y puños con vista previa en dos poses, datos y caída de la tela |
| `#/panel/compartir` | Enlace, código QR, botón para web (`widget.js`) y modo tótem |
| `#/panel/analitica` | Sesiones, pedidos iniciados, prendas más probadas (con datos de ejemplo opcionales y marcados) |
| `#/panel/plan` | Uso del plan y cambio de plan |
| `#/t/<tienda>` | Probador público de la tienda (cámara o foto) con botón Pedir por WhatsApp |
| `#/t/<tienda>/totem` | Modo tótem para vitrina |

Viene una **tienda demo** (`#/t/demo`) con las 7 prendas de la demo de Novecento.

## Cómo abrirla

La cámara requiere HTTPS o `localhost`. Desde la raíz del repositorio ejecuta

```bash
npm start
```

Abre [el probador local](http://localhost:8000/probador/). El directorio publicable es `web/`.

## Cómo probar el realismo de la prenda (Módulo A)

1. Crea una tienda en `#/registro` y entra a **Prendas → Subir una prenda**.
2. Sube la foto de una camisa extendida sobre un fondo liso (sirve también la foto de catálogo con fondo blanco).
3. En **Puntos**, revisa hombros, ruedo, axilas, codos y puños, y mira la vista previa con brazos abajo y brazos en movimiento.
4. Guarda y abre el probador (`#/t/<tu-tienda>`) en el mismo navegador y origen. Enciende la cámara, párate en la silueta y mueve los brazos. Las mangas deben doblarse en el codo, la mano debe verse encima de la camisa al cruzarla y el ruedo debe mecerse al girar.
5. Arriba a la derecha se ven los cuadros por segundo. La meta es 20 o más; si dice "modo liviano", el equipo bajó de 15 y se apagaron las manos por delante y la sombra.

## Estructura

- `index.html`, `css/app.css`
- `js/app.js`: rutas y pantallas
- `js/db.js`: datos (tiendas, prendas, eventos) y planes
- `js/tryon.js`: probador en vivo (MediaPipe Pose Landmarker, Apache 2.0)
- `js/engine.js`: dibujo de prendas procedurales, silueta guía y maniquí
- `js/garment.js`: prenda fotografiada con malla (torso 6x8 deformable con giro, mangas en dos tramos, resortes) dibujada con WebGL2; respaldo Canvas 2D (`texTri`)
- `js/filters.js`: filtro One Euro para los puntos de MediaPipe y resorte amortiguado; rigidez por tipo de prenda
- `js/ambient.js`: luz del ambiente sobre la prenda y manos por delante de la camisa (tono de piel de la cara)
- `js/capture.js`: revisión de calidad, recorte de fondo, puntos sugeridos (incluye mangas)
- `sw.js`: modo sin conexión (app con red primero; modelo y motor desde la caché). Si se cambia el modelo o el wasm, sube `HEAVY` de versión
- `widget.js`: botón "Pruébatelo" para cualquier web
- `lib/`, `wasm/`, `models/`: MediaPipe vendorizado (funciona sin CDN)
- `vendor/qrcode.js`: generador de QR (MIT, Kazuhiko Arase)

## Siguientes pasos

La prioridad es evaluar el [espejo 4K en vivo y el entrenamiento con Hugging Face](../../docs/ESPEJO-4K.md). El [plan de trabajo](../../README.md#qué-sigue) incluye datos compartidos y una prueba con tienda. Los cobros, la foto generativa, el visor 3D y las integraciones comerciales quedan para evaluar después.

## Límites conocidos

- El espejo en vivo es 2D: muestra estilo, color y estampado, no la talla ni la caída real. Las mangas siguen los brazos y la prenda se mece, pero no hay simulación de tela.
- Si el probador baja de 15 cuadros por segundo, apaga solo las manos por delante y la sombra (modo liviano).
- Las manos por delante se detectan por el tono de piel de la cara; con guantes, tapabocas o luz muy rara pueden fallar.
- El recorte automático funciona con prendas sobre fondo liso que contraste; en la versión con servidor se usará un modelo de recorte.
- Los datos de la demo no se comparten entre navegadores: una tienda creada en un equipo no aparece en otro.
