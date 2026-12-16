# Reporte de pruebas · 15 de diciembre de 2026

**Resultado.** La demo funciona de punta a punta en un navegador: catálogo, espejo con foto y cámara, cambio de prenda, enlace de WhatsApp, QR y widget. La suite da 26 de 27 pruebas aprobadas. La única falla es un error de la propia prueba, no de la app. Los pendientes para un piloto son el catálogo compartido entre equipos, los textos «XXX» de precios y la carga del hilo principal durante el análisis de video.

Revisión probada: `3cda94cab28a0f4e666efd37869108fbaa3f0241` (`main`). Ninguna prueba envió mensajes de WhatsApp ni usó la cámara de una persona.

## Entorno

| Elemento | Valor |
| --- | --- |
| Sistema | Linux en contenedor, sin GPU (WebGL por software) |
| Node.js | 22.23.5 |
| Navegador | Google Chrome for Testing 158.0.8127.88, sin interfaz |
| Herramienta | Playwright Core 1.62.1 (fijado en `package-lock.json`) |
| Red | jsDelivr bloqueado por la red del entorno. Por eso el motor de visión se cargó desde las copias locales de `wasm/`, lo que valida el respaldo sin CDN. |

Los fps medidos aquí no representan un equipo real: sin GPU el dibujo y la inferencia corren por software.

## 1. Suite automatizada (`npm test`)

```
npm ci --ignore-scripts
npm test
# tests 27 · pass 26 · fail 1 · duración 8,6 s
```

| Prueba | Resultado |
| --- | --- |
| Caché (6) | Aprobadas |
| Cámara (3 casos de `camera.test.cjs`) | Aprobadas |
| Espejo (`mirror.test.cjs`) | Aprobada |
| Panel: «Una tienda vacía explica cómo continuar antes de pedir acceso a la cámara» | **Falla en 5 de 5 ejecuciones** |
| Resto del panel | Aprobadas |

**Causa de la falla.** La prueba pulsa «Abrir probador» y espera `#app h1`. Ese encabezado ya existe en el panel («Hola, Tienda QA»), así que la espera termina antes de que cambie la ruta y la aserción lee el texto del panel. La app sí muestra el mensaje correcto («Esta tienda aún no tiene prendas publicadas»). Con la espera cambiada a `page.getByRole('heading', { name: /no tiene prendas/i }).waitFor()` la prueba pasó 3 de 3 veces. En la revisión anterior pasaba en Windows; depende de la velocidad del equipo.

## 2. Recorrido de pantallas

Se abrieron 11 rutas a 1440 × 900 y a 390 × 844 (móvil emulado): inicio, planes, registro, panel, prendas, compartir, analítica, plan, espejo, tótem y tienda inexistente.

| Comprobación | Resultado |
| --- | --- |
| Carga de cada ruta | Todas cargan con su título, sin excepciones de JavaScript |
| Desbordamiento horizontal | Ninguno en las 22 vistas |
| Tienda inexistente | Explica que no existe y ofrece volver al inicio |
| Textos provisionales | «XXX» visible en inicio («planes desde XXX al mes»), planes y Tu plan, en ambos tamaños |
| Menú del panel en móvil | Las pestañas Analítica y Plan quedan fuera de la pantalla; se llega deslizando, pero no hay indicio visual |
| Consola | Un `net::ERR_FAILED` por recurso externo bloqueado en este entorno; no afecta el uso |

## 3. Espejo con foto

Se usó la [foto pública de MediaPipe](https://storage.googleapis.com/mediapipe-assets/pose.jpg) (1000 × 667) en `#/t/demo`.

| Comprobación | Resultado |
| --- | --- |
| Tiempo desde elegir la foto hasta ver la prenda | 3,5 s, con motor y modelo desde las copias locales |
| Ajuste | La Oxford sigue hombros y brazos extendidos; las mangas terminan en las muñecas |
| Cambio de prenda | Al elegir la Chaqueta denim el nombre y el botón de compra cambian correctamente |
| Botón de compra | «Pedir por WhatsApp» con prenda y precio en el texto. La tienda demo no tiene número, así que el enlace es `https://wa.me/?text=…` y abre el selector de contactos |
| Hilo principal | 76 tareas largas en unos 8 s, la mayor de 2,5 s (preparación del modelo) y 9,9 s en total. Confirma que la visión bloquea la interfaz |
| Composición | La barra de compra y el nombre de la prenda tapan la mitad inferior de la camisa cuando la persona ocupa el centro de la imagen |

## 4. Espejo con cámara simulada

Chrome con cámara de prueba (patrón sintético, sin persona).

| Comprobación | Resultado |
| --- | --- |
| Permiso y pista | Pista activa a 1280 × 720 y 20 fps, igual al valor ideal pedido en `tryon.js` |
| Estado | «Ubícate dentro de la silueta», correcto porque no hay persona |
| Fluidez en este entorno | 6 fps sin GPU; no es representativo |
| Apagado al salir | Cubierto por la suite (`camera.test.cjs`) |

No se probó con una persona real, giro de torso, manos cruzadas ni gestos. Siguen requiriendo un dispositivo físico, como indica [PRUEBAS.md](PRUEBAS.md).

## 5. Widget en otra página

Se cargó `widget.js` con `data-tienda="demo"` en una página ajena. El botón «Pruébatelo» abre el probador en un iframe con `allow="camera"` y la ruta correcta. El iframe no tiene atributo `sandbox`.

## Pasos a seguir

Ordenados por lo que bloquea un piloto con una tienda real. El esfuerzo es una estimación.

| # | Paso | Motivo según la prueba | Esfuerzo |
| --- | --- | --- | --- |
| 1 | Corregir la espera de la prueba de tienda vacía (cambio de una línea en `tests/panel.test.cjs`) | Deja la suite en verde en Linux | 15 min |
| 2 | Ejecutar `npm test` en GitHub Actions en cada PR | La falla anterior solo aparece en algunos equipos; CI la habría mostrado | 1 día |
| 3 | Reemplazar «XXX» por precios reales o quitar el texto | Visible en tres pantallas públicas | 1 h |
| 4 | Backend con catálogo, imágenes y eventos por tienda (Supabase, con aislamiento por tienda) | Sin esto el QR abre un catálogo vacío en otro equipo | 2 a 3 semanas |
| 5 | Mover la visión a un Web Worker y analizar solo cuadros nuevos (`requestVideoFrameCallback`) | 9,9 s de tareas largas en el hilo principal en 8 s de uso | 1 semana |
| 6 | Reubicar la barra de compra y el nombre de la prenda para no tapar el ruedo | Oculta la parte de la prenda que el cliente quiere ver | 1 día |
| 7 | Indicar en el menú móvil del panel que hay más pestañas | Analítica y Plan quedan fuera de la vista | 2 h |
| 8 | Añadir `sandbox` al iframe del widget y cabeceras de seguridad en `netlify.toml` | El probador se incrusta en sitios de terceros | 1 día |
| 9 | Exigir número de WhatsApp con prefijo de país al crear la tienda | Sin número el enlace abre el selector de contactos | 2 h |
| 10 | Probar en equipos físicos: iPhone, Android y el puesto de vitrina, con el registro de [ESPEJO-4K.md](ESPEJO-4K.md) | Este entorno no tiene GPU ni cámara real | 1 día del socio |

El análisis completo, con herramientas externas para escalar (segmentación, APIs de try-on, integraciones), está en el documento de propuesta compartido aparte.

## Cómo repetir estas pruebas

```sh
git switch --detach 3cda94cab28a0f4e666efd37869108fbaa3f0241
npm ci --ignore-scripts
npm test
```

El recorrido de pantallas, la foto y la cámara simulada se hicieron con un script de Playwright aparte, con Chrome lanzado con `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream`. Las capturas quedan fuera del repositorio, según la política de privacidad de [AGENTS.md](../AGENTS.md).
