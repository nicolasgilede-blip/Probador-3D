# Medir el espejo en una tienda

Usa una copia limpia del commit que se va a probar. En el equipo de desarrollo, ejecuta `git rev-parse HEAD`, `git status --short` y `npm start`. Reinicia el servidor después de cambiar de commit. El SHA local corresponde a HEAD al arrancar y no garantiza que los archivos estén limpios.

## Una sesión

1. En el mismo equipo abre el [espejo de diagnóstico](http://localhost:8000/probador/?diag=1#/t/demo). Para el tótem usa [la vista de vitrina](http://localhost:8000/probador/#/t/demo/totem?diag=1). En el teléfono usa el dominio HTTPS de la revisión, por ejemplo `https://<dominio>/probador/?diag=1#/t/demo`. En el celular, localhost apunta al propio teléfono.
2. Comprueba los primeros ocho caracteres del SHA en la pantalla de inicio. Pulsa **Encender cámara** y concede el permiso. Para probar sin cámara, elige un archivo y registra por separado si fue foto o video.
3. Abre **Diagnóstico**, comprueba el SHA completo y luego pliega el panel para ver la prenda. La medición continúa. Mantén la pestaña visible. Salir o cambiar la fuente inicia una sesión distinta.
4. Alinea los hombros. Mantén la posición de frente y luego prueba perfil, brazos arriba, manos cruzadas y giro. Registra cuándo las manos quedan ocultas y cuándo fallan las mangas. Una pose detectada puede tener mal ajuste.
5. Al terminar, abre el panel y pulsa **Descargar mediciones** antes de salir. Se guarda un JSON local con indicadores y revisión. No contiene fotos, video, puntos del cuerpo, identificadores de cámara ni datos de la tienda. Registra por separado el dispositivo y las observaciones. Pulsa **Salir** y comprueba que se apague el indicador de cámara.

## Interpretación

| Indicador | Qué se midió |
| --- | --- |
| Pista de cámara | Ancho y alto devueltos por `getSettings()`. Si el dispositivo no los informa o se usa un archivo, quedan vacíos. |
| Entrada y lienzo | Dimensiones del video decodificado o la foto y píxeles internos del lienzo al descargar. Pueden cambiar con la orientación y la carga del equipo. La resolución física de pantalla se comprueba aparte. |
| Cuadros nuevos | Diferencia de `presentedFrames` de rVFC dividida por tiempo real entre muestras, independiente de la detección. Sin rVFC se estima con cuadros totales menos descartados si el navegador informa ambos. Se cuentan cuadros presentados por el reproductor, sin inferir la frecuencia del sensor. |
| P5 / P50 | Percentil bajo y mediana de la tasa de entrada en las últimas 600 ventanas disponibles de aproximadamente un segundo. Se conservan los ceros visibles y se descartan los intervalos que atraviesan cambios de visibilidad. Anota el número de ventanas. En una foto no hay fps. |
| Analizados | Detecciones completadas por segundo y total de cuadros procesados. Un cambio de prenda sobre una foto reutiliza la postura. |
| Inferencia | Duración de la última llamada a `detectForVideo`, en el worker o en el hilo principal. Excluye carga, transferencia y dibujo. El retardo visible requiere medición independiente. |
| Primera prenda | Milisegundos desde el inicio de la fuente hasta terminar de dibujar la primera prenda. Incluye permiso, carga y alineación. Si no hay ajuste el valor queda vacío. |
| Sin seguimiento | Fracción de cuadros analizados desde el primer ajuste en los que no se dibujó la prenda por pérdida de cuerpo o realineación. El JSON incluye los conteos `lost` y `afterFit`. |
| Revisión | SHA de 40 caracteres del servidor local o de la compilación de Netlify. Sin revisión verificable, repite la sesión antes de comparar resultados. |

## Registro para el socio

Repite el recorrido en iPhone, Android de gama media y puesto de vitrina. Usa tres prendas y los cinco movimientos en cada equipo. Haz una prueba con perfil limpio y otra con el modelo en caché. Anota si el permiso ya estaba concedido, la duración y cualquier cambio de orientación. Como referencia inicial, busca menos de 4 s hasta la primera prenda en caliente, al menos 20 cuadros nuevos/s y menos del 5 % de pérdida. Son metas de evaluación propuestas. Una cámara simulada no valida esos objetivos.

| SHA | Equipo y navegador | Fuente, luz y permiso | Frío o caliente | Prenda y movimiento | Ventanas | P5 / P50 de entrada | Primera prenda (ms) | Pérdida (%) | Fallos de manos y mangas |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Pendiente | — | — | — | — | — | — | — | — | — |

Para la vitrina completa también el [registro 4K](ESPEJO-4K.md). No adjuntes imágenes ni datos personales a GitHub. Cada fallo reproducible debe indicar revisión, pasos, frecuencia y resultado esperado.

## Preparar una vista previa

La configuración de [Netlify](../netlify.toml) publica solo `web/`. Durante la compilación, `node scripts/revision.cjs` escribe el SHA validado de `COMMIT_REF` en `web/probador/revision.json`. Si falta o es inválido, guarda `null`. Comprueba que la revisión HTTPS coincide con el PR antes de abrir la cámara en el móvil. La vista previa de la demo no sincroniza el catálogo de una tienda propia. La aplicación conserva IndexedDB.
