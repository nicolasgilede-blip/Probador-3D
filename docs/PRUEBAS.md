# Cómo probar el probador

Guía para el socio y su agente en `nicolasgilede-blip/Probador-3D`. El recorrido manual dura unos diez minutos tras la instalación.

## Preparar y registrar la versión

Sigue la [instalación del README](../README.md). Desde la raíz del repositorio, ejecuta estos comandos con Node.js 22 o posterior y Google Chrome instalado.

```sh
git rev-parse HEAD
git status --short
npm ci --ignore-scripts
npm test
npm start
```

- Compara el SHA completo de `HEAD` con el de la revisión que te compartieron. Si difieren, identifica qué versión probaste antes de atribuirle el resultado.
- Una salida vacía de `git status --short` indica una copia limpia. Si hay cambios locales, anota los archivos afectados y evita atribuir el resultado solo al SHA.
- Espera el resumen de `npm test`. Registra cuántas pruebas pasaron, fallaron o se omitieron. Para aprobar, el proceso debe terminar con código 0 y sin fallos.
- Las pruebas abren Chrome local sin interfaz y simulan la cámara con un lienzo. Verifican flujos de permisos y liberación de pistas. El ajuste, los gestos y la fluidez requieren cámara real.
- Deja `npm start` abierto y entra en [el probador local](http://localhost:8000/probador/) con un perfil de prueba limpio. Las rutas que empiezan por `#` van al final de esa dirección. Detén el servidor con `Ctrl+C`.

**Privacidad.** Usa una tienda ficticia y una imagen local de una camisa extendida sin personas. No subas datos personales, fotos ni vídeos de personas al repositorio, a incidencias o a servicios externos. Para el espejo usa solo tu cámara en directo, sin grabar.

Para evaluar el rendimiento, registrar primero el SHA y seguir el [protocolo del diagnóstico](DIAGNOSTICO.md). Las cifras obtenidas con cámara simulada se etiquetan por separado.

## Recorrido manual de 10 minutos

| Tiempo | ID | Acción | Resultado esperado |
| --- | --- | --- | --- |
| 0–1 min | P01 | Abre `#/panel/prendas` y luego **Abrir probador**. | La tienda demo tiene siete prendas. La cámara sigue apagada. |
| 1–3 min | P02 | Pulsa **Encender cámara**, permite el acceso y alinea los hombros con la guía. Mantente quieto un segundo. | Tras cargar el modelo aparece la primera prenda sobre el torso. Se ven su nombre, precio y los fps. |
| 3–4 min | P03 | Pulsa la flecha derecha una vez, dobla los codos y pulsa **Salir**. | Cambia la prenda, las mangas acompañan los brazos y el navegador deja de usar la cámara. |
| 4–5 min | P04 | Revisa **Inicio** y **Analítica** de la demo. | Con un solo ajuste y un cambio hay una sesión y dos pruebas, una por prenda. |
| 5–6 min | P05 | Abre `#/registro`, escribe `Tienda QA` y elige **Tienda**. Intenta guardar sin número, luego usa `+1 202 555 0147`. Pulsa **Abrir probador**. | Se solicita el teléfono internacional antes de crear la tienda. La tienda vacía ofrece **Subir una prenda** sin pedir acceso a la cámara. |
| 6–8 min | P06 | Abre **Subir una prenda → Subir una foto**. Elige la camisa, revisa luz, nitidez y fondo, continúa y ajusta la sensibilidad. | El recorte conserva las mangas y elimina el fondo. Pulsa **Se ve bien**. |
| 8–9 min | P07 | Elige la manga, ajusta los puntos y comprueba las dos vistas previas. Continúa, escribe `Camisa QA` y pulsa **Guardar y publicar**. | La prenda aparece en **Prendas** y sigue publicada al recargar. |
| 9–10 min | P08 | Abre **Compartir**, descarga el QR y pulsa **Abrir**. | Se descarga un GIF y el enlace abre el probador de la tienda creada. |

Si no tienes cámara física, marca P02–P04 como pendientes de validación real y continúa desde P05. El agente debe indicar qué comprobó con emulación.

## Casos ampliados

| ID | Pasos | Resultado esperado |
| --- | --- | --- |
| A01 | Bloquea la cámara para el sitio. Prueba **Encender cámara** en la demo y **Usar la cámara** al subir una prenda. Restablece el permiso. | Cada pantalla explica el problema y ofrece elegir un archivo. Al reintentar se puede pedir permiso de nuevo. |
| A02 | En la captura de prendas usa la cámara real, encuadra solo la camisa, pulsa **Tomar foto** y después **Repetir foto**. | La cámara se libera al pasar a revisión. Puedes repetir la captura sin que reaparezca la anterior. |
| A03 | En **Prendas → Editar → Ajustar puntos**, elige manga larga. Mueve hombros, axilas, codos, puños y ruedo con el ratón o las flechas. Pulsa **Guardar puntos** y vuelve a abrir. | Las dos poses reflejan el ajuste. Los puntos se conservan al volver. |
| A04 | Copia el enlace **Probar** de una prenda, ocúltala y recarga. Abre el enlace guardado. Después vuelve a publicarla. | Desaparece **Probar**. El enlace indica que la prenda o el catálogo ya no está disponible. Al publicar vuelve el acceso. |
| A05 | Con la demo seleccionada, abre `index.html?origen=qa#/panel/compartir`. Compara el enlace copiado con el QR leído sin abrirlo. | Ambos apuntan a `/probador/#/t/demo` sin parámetros. El código del botón usa `/probador/widget.js`. |
| A06 | En `#/t/demo/totem`, permite la cámara, alinéate y levanta la mano derecha sobre el hombro un segundo. Bájala. | El indicador circular se completa y avanza una prenda sin tocar la pantalla. |
| A07 | En la tienda de prueba, deja vacío el enlace de compra. Tras el ajuste, copia el destino de **Pedir por WhatsApp** sin abrirlo. | El destino usa `wa.me/12025550147` y el mensaje incluye la prenda. Copiarlo no suma pedidos ni envía mensajes. En la demo sin número aparece **Compartir por WhatsApp**. |
| A08 | Edita el enlace de compra a `http://localhost:8000/probador/`. Guarda, vuelve al espejo, alinéate y pulsa **Ver en la tienda** una vez. | Se abre la página local en otra pestaña y **Pedidos iniciados** sube en uno. El contador mide clics, no ventas. |
| A09 | Anota los totales de **Analítica**, pulsa **Cargar datos de ejemplo** y después **Borrar datos de ejemplo**. | Aparece el aviso de datos de ejemplo. Al borrarlos se recuperan los totales anteriores. |

### Cómo interpretar el QR y las métricas

El QR contiene una dirección. El catálogo se guarda en IndexedDB y solo está disponible en el mismo navegador, perfil y origen, incluidos protocolo, host y puerto. En otro equipo, `localhost` apunta a ese equipo. La tienda demo se inicializa de forma independiente en cada perfil.

Compara los cambios de los últimos 30 días en una misma tienda, sin datos de ejemplo. Abrir el enlace suma una visita. Iniciar el espejo con cámara o archivo suma una sesión cuando carga el modelo. Cada ajuste inicial o recuperado y cada selección suman una prueba. Si pierdes la alineación, repite P04 midiendo la diferencia entre los totales.

## Informar y repetir un fallo

Registra el ID, SHA completo, cambios locales, sistema, versión de Chrome, dispositivo, cámara real o emulada, permiso, ruta, pasos, resultado esperado y observado. Añade la frecuencia y el impacto. Usa texto sin datos personales.

**Ejemplo ficticio de fallo.** A04 en `<SHA original>`, copia limpia, Chrome `<versión>`, Windows, sin cámara. Oculté Camisa QA y recargué. Esperaba que desapareciera **Probar**, pero seguía visible en 3 de 3 intentos.

**Ejemplo de repetición.** A04 en `<SHA corregido>`, mismo entorno y catálogo inicial. Repetí tres veces, restaurando la publicación entre intentos. **Probar** desapareció las tres veces y volvió al publicar. Añade el resumen de `npm test` y vincula el informe original.

## Futuro espejo 4K en vivo

El espejo actual superpone prendas en 2D con MediaPipe. La integración con Hugging Face está prevista para una etapa posterior. Consulta [Espejo 4K](ESPEJO-4K.md) antes de evaluar resolución, latencia y fluidez. Los fps actuales por sí solos no acreditan una salida 4K.
