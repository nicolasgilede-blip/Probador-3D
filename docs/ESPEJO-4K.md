# Espejo 4K en vivo con cámara

**Objetivo acordado el 14 de diciembre de 2026.** Una persona se mueve frente a la cámara de una tienda, ve la prenda elegida en una pantalla 4K y puede cambiarla mientras se mueve. El primer piloto será interactivo y continuo. La prioridad es que manos y brazos pasen por delante de la ropa cuando corresponda, sin saltos en los puños ni pérdida de detalle del estampado.

**Estado actual.** Investigación planificada. No se ha entrenado un modelo, elegido proveedor de GPU ni demostrado una sesión 4K. El código de [seguimiento](../web/probador/js/tryon.js) pide 1280 × 720 como valor ideal para la cámara frontal. El lienzo depende de la pantalla y se reduce cuando hay poca fluidez. El [asistente de prendas](../web/probador/js/capture.js) limita las imágenes a 1100 píxeles de lado mayor. Hay que resolver los tres puntos para evaluar el detalle.

## Qué vamos a entrenar

La primera hipótesis es que un modelo ligero ajustado con nuestras prendas mejorará el contorno de las mangas y la visibilidad de las manos sin retrasar el espejo. La persona y el fondo seguirán viniendo de la cámara. La textura procederá de una fotografía autorizada de la prenda. El dibujo combinará esos elementos en la GPU a resolución de salida.

Como candidato inicial proponemos [MobileNetV3 Small en Hugging Face](https://huggingface.co/timm/mobilenetv3_small_100.lamb_in1k). Es un extractor de características preentrenado para clasificación. Para estimar qué zona ocupa cada parte del cuerpo habrá que añadir y entrenar un decodificador de segmentación. El modelo por sí solo no genera ropa ni produce una imagen 4K. [FASHN VTON 1.5](https://huggingface.co/fashn-ai/fashn-vton-1.5) queda como referencia de fotografía a 576 × 864. Sus resultados en imágenes sueltas no permiten validar el espejo en vivo.

| Etapa | Desarrollo y entregable | Cómo lo comprueba el socio |
| --- | --- | --- |
| 0 · Equipo | Identificar cámara UHD, conexión, pantalla, GPU, sistema y navegador del primer puesto. Medir el espejo actual antes de cambiarlo. | Probar frente, perfil, manos cruzadas y tres cambios de camisa. Registrar pérdida de seguimiento, temperatura percibida y demora. |
| 1 · Video | Solicitar UHD sin impedir el uso de equipos 1080p. Medir captura, análisis y salida por separado. Procesar solo cuadros nuevos. | Verificar las dimensiones efectivas con una cámara 4K y otra limitada a 1080p. Confirmar que la interfaz identifica la reducción. |
| 2 · Datos | Preparar una muestra privada de camisas lisas, a rayas y con logo. Etiquetar fondo, torso, prenda, manos y brazos visibles. Reservar personas, prendas y sesiones completas para evaluación. | Revisar bordes, codos, oclusiones, variedad de tonos de piel, fondos y condiciones de luz. Mantener la muestra final fuera del entrenamiento. |
| 3 · Entrenamiento | Fijar revisión de pesos, código y semilla. Entrenar primero el decodificador y después ajustar los últimos bloques del modelo. Comparar recortes de torso de 384 y 512 px como experimentos. | Comparar en los mismos casos la versión actual y la nueva. Medir solapamiento de máscaras por clase, errores de borde y parpadeo por secuencia. |
| 4 · Integración | Ejecutar el modelo localmente, fuera de la interfaz principal. Combinar máscara y pose, conservar texturas de alta resolución y componer en WebGL2. Descartar cuadros obsoletos en lugar de acumularlos. | Comprobar que el logo se lee y mantiene su orientación, que los brazos ocultan la tela correctamente y que al salir se apaga la cámara. |
| 5 · Piloto | Comparar 720p, 1080p y UHD con la misma prenda, posición e iluminación. Documentar consumo, demoras y degradación automática. | Repetir sesiones sostenidas en el equipo de tienda. Aprobar cada configuración con sus mediciones. |

## Qué cuenta como 4K

- **Captura**. Leer el tamaño y la frecuencia de la pista con [getSettings()](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamTrack/getSettings) y compararlos con `videoWidth` y `videoHeight`. Registrar si hay recorte o reescalado.
- **Análisis**. Registrar la resolución que ve el modelo, la frecuencia de inferencia y el tiempo que tarda en actualizar la máscara. Puede trabajar sobre una versión reducida del torso.
- **Composición y pantalla**. Verificar los píxeles internos del lienzo y la señal física, 3840 × 2160 en horizontal o 2160 × 3840 en vertical. Si se amplía un video 1080p, informar «entrada 1080p, salida 4K reescalada». Reservar «captura y salida UHD» para una cadena verificada en ambos extremos.
- **Fluidez**. El espejo ya utiliza [requestVideoFrameCallback](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback) cuando está disponible y evita volver a analizar el mismo cuadro. El indicador muestra cuadros analizados por segundo. Falta medir por separado los cuadros capturados, descartados y presentados.
- **Retardo**. Para medir de movimiento a pantalla se puede usar una señal visual sin personas, como un destello en un panel, visible junto con su reflejo en una grabación de alta velocidad. Medir también la respuesta de la prenda al movimiento frente a la guía. El tiempo de inferencia cubre solo una parte de la demora.

## Criterios propuestos para el primer puesto

Son metas de ensayo que se revisarán al conocer el equipo disponible.

| Medida | Meta inicial |
| --- | --- |
| Prueba sostenida | 10 minutos con entrada y salida UHD verificadas y sin caída silenciosa de resolución |
| Fluidez | Objetivo de 30 cuadros distintos por segundo y al menos 24 en el 95 % de intervalos de un segundo |
| Retardo visible | Percentil 95 de hasta 150 ms en 30 movimientos medidos, con método y margen de error anotados |
| Ajuste | En al menos 9 de 10 secuencias, el estampado conserva su orientación y los puños siguen los brazos sin saltos visibles. Reportar también cada fallo |
| Degradación | En un equipo sin UHD, indicar la resolución efectiva y mantener un modo fluido de menor resolución |

### Registro para pruebas

Copiar una fila por revisión y equipo. No incluir identificadores de personas ni material de cámara en GitHub.

| SHA y modelo | Equipo y navegador | Cámara real | Análisis | Salida real | Duración | FPS útiles | Retardo p95 | Casos correctos / total | Incidencias |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Pendiente | — | — | — | — | — | — | — | — | — |

## Antes de entrenar

1. Elegir el puesto de tienda y medir su capacidad real de captura. Si aún no hay cámara UHD, documentar el ensayo de menor resolución.
2. Acordar presupuesto máximo, dónde se ejecutará el entrenamiento, quién accede a los datos y cuándo se eliminan. Revisar licencias de pesos, código y conjunto de datos para el uso previsto.
3. Utilizar solo material autorizado expresamente para entrenamiento. La autorización de usar el espejo no cubre entrenar con imágenes de clientes. Mantener las imágenes, videos y pesos experimentales fuera de este repositorio público.
4. Versionar en Git el código de entrenamiento, las configuraciones, las métricas agregadas y las instrucciones de reproducción. Mantener la versión de referencia para poder volver atrás.

**Siguiente medición.** Usar el [diagnóstico del espejo](DIAGNOSTICO.md) para completar una fila por equipo y revisión. Probar primero modelos de segmentación existentes con las mismas secuencias. Conservar el entrenamiento en Hugging Face como objetivo si la comparación lo justifica. La tasa de entrada y la duración de la inferencia por sí solas no acreditan salida UHD ni retardo de extremo a extremo.
