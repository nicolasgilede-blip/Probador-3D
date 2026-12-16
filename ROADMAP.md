# Hoja de ruta · Probador-3D (Atajo Probador)

> Actualización del 16 de diciembre de 2026. Los PR 1, 2 y 3 se integraron en `main` y [las 50 pruebas pasaron en Ubuntu](https://github.com/nicolasgilede-blip/Probador-3D/actions/runs/49924067664) sobre `7e1d84d78461e6acaded58eda01e64841a4221a2`. El diagnóstico está en revisión.
> Este documento se actualiza al cerrar cada fase: cambia la puntuación de la rúbrica y enlaza la evidencia (SHA + reporte).

## Resumen

La demo funciona de punta a punta **en un solo navegador**: la tienda carga una prenda, ajusta mangas y la publica; el comprador la prueba con cámara o foto, cambia de prenda y abre WhatsApp o un enlace de compra. El espejo es **2D**. Usa pose de MediaPipe y un lienzo 2D. Las prendas fotografiadas se deforman con WebGL2 cuando está disponible.

Lo que impide un piloto real, en orden:

1. **El catálogo vive en IndexedDB.** El teléfono del cliente no encuentra una tienda creada en otro equipo. La migración de Supabase ya está en el repositorio y falta conectar la aplicación.
2. **No hay ninguna medición en hardware real.** Las mediciones disponibles son de laboratorio. No sabemos si el espejo es usable en un iPhone, un Android de gama media o el puesto de vitrina.
3. **Falta exigir las pruebas antes de integrar.** La suite ya corre en GitHub Actions. El propietario debe configurar el control obligatorio en `main`.

La recomendación es **no entrenar modelos ni perseguir 4K hasta tener catálogo compartido y una línea base medida en equipos reales**.

---

## 1. Diagnóstico

### 1.1 Qué ya funciona (verificado)

| Área | Estado | Evidencia |
| --- | --- | --- |
| Flujo comercio: alta, captura guiada de prenda, puntos de hombros/codos/puños, publicar | Funciona en local | Recorrido de 11 rutas en escritorio y móvil, sin errores JS ([reporte 15-dic](docs/REPORTE-PRUEBAS-2026-12-15.md)) |
| Flujo comprador: cámara o foto, cambio de prenda, WhatsApp / enlace | Funciona en local | Foto pública de MediaPipe: prenda visible en 3,5 s; mangas terminan en las muñecas |
| Compartir: enlace, QR, widget `widget.js`, modo tótem | Funciona en local | Widget probado en página ajena; en el PR 2 también entre dos orígenes |
| Modo sin CDN / sin conexión | Funciona | MediaPipe vendorizado en `lib/`, `wasm/`, `models/`; `sw.js` con caché propia |
| Pruebas automatizadas | **50/50 en `main`** | El socio repitió la suite en Linux con Chrome sobre `756bc78`. El conjunto integrado también pasó en `7e1d84d` |
| Privacidad | Bien planteada | Video procesado en el navegador; `AGENTS.md` prohíbe subir fotos, teléfonos o pesos |

### 1.2 Qué está a medias

| Área | Qué falta | Dónde está |
| --- | --- | --- |
| Catálogo compartido | Auth, Storage de recortes, recepción de eventos en servidor, conectar panel y espejo | Migración SQL + pruebas PGlite en el PR 2; app sigue en IndexedDB |
| Visión fuera de la interfaz | **Medir en equipo real** | Web Worker + un cuadro a la vez + `requestVideoFrameCallback` en el PR 2 |
| CI | Exigir la ejecución satisfactoria en `main` | `.github/workflows/pruebas.yml` en el PR 2 |
| Precios y planes | Definir precios o mantener «por definir» | PR 2 quita los «XXX» |
| Diagnóstico de cámara | Vista con resolución real, tamaño de lienzo y cuadros nuevos/s | [Vista y protocolo en revisión](docs/DIAGNOSTICO.md) |
| Despliegue | Vista previa HTTPS (necesaria para cámara en celular) | `netlify.toml` listo; nada desplegado |

### 1.3 Cuellos de botella técnicos

| # | Cuello de botella | Por qué importa | Severidad |
| --- | --- | --- | --- |
| C1 | **Datos locales** (IndexedDB por navegador) | El QR, el widget en otro dominio y la analítica no sirven para una tienda real | Bloquea piloto |
| C2 | **Sin línea base en dispositivos** | Cualquier decisión de rendimiento o de modelo se toma a ciegas. El contador del espejo mide resultados procesados. El diagnóstico separa los cuadros de entrada | Bloquea piloto |
| C3 | **Carga del hilo principal** | 9,9 s de tareas largas en 8 s de uso en `main` (la mayor, 2,5 s al preparar el modelo). Resuelto en el PR 2 en teoría; falta medirlo | Alta |
| C4 | **Oclusión de manos por tono de piel** (`ambient.js`, Cr/Cb de la cara) | Frágil con poca luz, tonos de piel variados, guantes, mangas largas o fondos color piel. Es lo que más se nota cuando falla | Media-alta |
| C5 | **Modelo de prenda 2D** (torso 6×8 + mangas en dos tramos, solo partes de arriba) | No informa talla ni caída real. Correcto para una demo; hay que comunicarlo bien («probador virtual», no «3D») | Media (expectativas) |
| C6 | **Carga de prendas manual** (foto + puntos por prenda, máx. 1100 px) | Escalar a 30-100 prendas por tienda cuesta tiempo del comercio | Media |
| C7 | **Proceso** | Camilo integra. Falta que el administrador exija pruebas antes de fusionar en `main` | Media |

### 1.4 Decisiones ya tomadas

- Web estática, sin instalación, procesamiento en el navegador (privacidad y coste cero por sesión).
- MediaPipe Pose Landmarker vendorizado, con respaldo sin CDN.
- Supabase como backend propuesto, con RLS por propietario (migración en el PR 2).
- Netlify como hosting estático (`web/`, app en `/probador/`).
- Conversión vía WhatsApp y enlace externo; sin pagos propios.
- Objetivo de investigación: espejo 4K en vivo para vitrina, con modelo ligero de segmentación ([plan](docs/ESPEJO-4K.md)).
- Flujo de trabajo: rama corta → PR con SHA → el socio prueba esa revisión → se integra.

### 1.5 Decisiones abiertas (necesitan a Nico)

| # | Pregunta | Afecta a |
| --- | --- | --- |
| D1 | ¿Qué tienda piloto y cuántas prendas reales (fotos autorizadas)? | Fase 3 |
| D2 | ¿Qué equipo de vitrina? (cámara, pantalla, PC/mini-PC, navegador) | Fases 2 y 5 |
| D3 | ~~¿Quién crea y es dueño de las cuentas de Supabase y Netlify?~~ **Camilo** (a confirmar el alcance) | Fases 1 y 2 |
| D4 | ¿Precios reales o «por definir» durante el piloto? | Fase 0 |
| D5 | ~~¿Quién revisa e integra los PR en `main`?~~ **Camilo** | Todas |
| D6 | ¿Nombre público: «Probador 3D» o «probador virtual»? | Comunicación |

---

## 2. Qué priorizar y qué no

**Ahora (antes del piloto):** proteger `main`, publicar una vista previa HTTPS, medir en dispositivos reales y conectar el catálogo compartido.

**Después (con datos del piloto):** segmentación de manos/brazos con un modelo ya entrenado (MediaPipe Image Segmenter, *selfie multiclass*), recorte automático de prendas, integraciones con tiendas en línea.

**No hacer todavía (sobreingeniería en esta etapa):**

- Entrenar un modelo propio (MobileNetV3 + decodificador) antes de probar los modelos listos de MediaPipe.
- Captura y salida 4K antes de tener un puesto de vitrina definido.
- Simulación física de tela o avatares 3D.
- Try-on generativo en vivo (FASHN, Kling, Vertex, etc.). Como mucho, un experimento acotado de «foto premium» en el modo foto (Fase 4).
- Cuentas, suscripciones y pagos reales.

---

## 3. Fases

Duraciones estimadas para una persona de desarrollo a tiempo parcial; se ajustan al cerrar cada fase.

### Fase 0 · Base estable — *esta semana*

**Objetivo:** que `main` refleje el trabajo hecho y que nada se integre sin pruebas.

| Entregable | Criterio de aceptación |
| --- | --- |
| PR 1 (reporte) y PR 2 (correcciones) revisados e integrados | `main` contiene `756bc78` o posterior; los «XXX» ya no aparecen en ninguna ruta |
| CI obligatorio | GitHub Actions corre `npm test` en cada PR; protección de rama en `main` exige check verde |
| Responsable de integración definido (D5: Camilo) | Escrito en `README.md` → «Así trabajamos» |
| Vista de diagnóstico del espejo (`?diag=1`) | Muestra resolución real de la pista (`getSettings()`), tamaño del lienzo, cuadros de cámara nuevos/s (rVFC) y tiempo de inferencia, por separado |

### Fase 1 · Línea base en dispositivos reales — *1 semana, en paralelo con la Fase 2*

**Objetivo:** saber con números si el espejo actual es usable y dónde falla.

| Entregable | Criterio de aceptación |
| --- | --- |
| Vista previa HTTPS en Netlify de una revisión concreta | URL accesible desde celular; cámara funciona; SHA visible en la vista de diagnóstico |
| Registro de pruebas en iPhone, Android gama media y equipo de vitrina (tabla de `ESPEJO-4K.md`) | Al menos 3 equipos × 5 movimientos (frente, perfil, brazos arriba, manos cruzadas, giro) × 3 prendas |
| Métricas base | Por equipo: tiempo hasta primera prenda (frío/caliente), cuadros nuevos/s p50 y p5, % de cuadros con pérdida de seguimiento, fallos de oclusión de manos |
| Lista de fallos priorizada | Una incidencia por fallo reproducible, con SHA y pasos |

**Metas de referencia (a confirmar con los datos):** primera prenda < 4 s en caliente; ≥ 20 cuadros nuevos/s en celular de gama media; seguimiento perdido < 5 % del tiempo en movimientos normales.

### Fase 2 · Catálogo compartido — *2 a 3 semanas*

**Objetivo:** que el QR y el widget funcionen en el celular de cualquier cliente.

| Entregable | Criterio de aceptación |
| --- | --- |
| Proyecto Supabase con la migración aplicada (D3) | Migración versionada; pruebas de aislamiento PGlite siguen verdes en CI |
| Autenticación del comercio (enlace mágico por email) | Dos tiendas de prueba no ven ni editan datos de la otra (prueba automatizada) |
| Storage de recortes de prenda | Subida desde el asistente; la imagen pública solo existe si la prenda está publicada |
| Panel y espejo leen/escriben en Supabase; IndexedDB queda como caché | Prenda publicada en el portátil se ve en otro celular vía QR en < 10 s, sin pasos extra |
| Eventos por función de servidor (Edge Function) | `view`, `try`, `whatsapp`, `buy` llegan con validación; analítica del panel muestra los del celular |
| Tienda demo sigue funcionando sin cuenta | `#/t/demo` abre sin red ni login |

### Fase 3 · Piloto con una tienda — *2 a 4 semanas*

**Objetivo:** validar que el flujo genera interés real, no solo que funciona.

| Entregable | Criterio de aceptación |
| --- | --- |
| Tienda piloto con 10-30 prendas reales cargadas (D1) | Carga hecha por el comercio con el asistente; se mide minutos por prenda |
| QR en tienda + widget en su web | Funciona en el dominio real por HTTPS |
| Prueba de usabilidad | ≥ 9 de 10 recorridos de QR a primera prenda sin ayuda (muestra y fallos registrados) |
| Métricas de negocio en el panel | Sesiones, pruebas por prenda, clics a WhatsApp/compra por semana |
| Retroalimentación del comercio | Entrevista breve: ¿lo seguiría usando? ¿qué falta? |

### Fase 4 · Calidad visual con modelos existentes — *2 a 3 semanas, tras la Fase 3*

**Objetivo:** atacar los fallos visuales que más se vieron en las Fases 1 y 3, sin entrenar.

| Entregable | Criterio de aceptación |
| --- | --- |
| Oclusión de manos/brazos con MediaPipe Image Segmenter (*selfie multiclass*) en el worker, con respaldo al método actual | En las mismas secuencias de la Fase 1, menos fallos de oclusión que la versión actual y sin bajar de la meta de fluidez |
| Recorte de prenda asistido (segmentación) y puntos sugeridos mejores | Tiempo de carga por prenda baja ≥ 30 % frente a la Fase 3 |
| (Opcional) Experimento «foto premium» con una API de try-on en el modo foto | Coste por imagen, latencia y calidad documentados en 20 casos; decisión sí/no |

### Fase 5 · Espejo de vitrina en vivo / 4K — *solo si las Fases 1-4 lo justifican*

**Objetivo:** el plan de [`ESPEJO-4K.md`](docs/ESPEJO-4K.md), etapas 0 a 5.

**Condición de entrada:** puesto de vitrina definido (D2), presupuesto aprobado y evidencia de que los modelos existentes de la Fase 4 no alcanzan la calidad necesaria. Los criterios de aceptación son los de ese documento (10 min UHD sostenidos, ≥ 24 cuadros/s en el 95 % de intervalos, retardo p95 ≤ 150 ms, 9 de 10 secuencias sin saltos).

---

## 4. Rúbrica de avance

### 4.1 Escala por entregable

| Nivel | Significado | Evidencia mínima |
| --- | --- | --- |
| 0 · Sin empezar | No hay código ni documento | — |
| 1 · En curso | Hay rama o PR abierto | Enlace al PR |
| 2 · Integrado | En `main`, pruebas automatizadas verdes | SHA + check de CI |
| 3 · Verificado | Probado por el socio en esa revisión, en el entorno real que corresponda (dispositivo, dominio, tienda) | Reporte con SHA, equipo y resultados |

Una fase está **cerrada** cuando todos sus entregables obligatorios están en nivel 3 (o en 2 si el entregable no requiere entorno real) y sus criterios de aceptación se cumplen con datos.

### 4.2 Rúbrica por dimensión (estado general del producto)

| Dimensión | 1 · Demo | 2 · Listo para piloto | 3 · Listo para vender | Hoy |
| --- | --- | --- | --- | --- |
| Funcionalidad | Flujo completo en un navegador | Catálogo compartido entre dispositivos, QR y widget funcionan | Varias tiendas en producción, carga de prendas rápida | **1** |
| Calidad y pruebas | Pruebas locales | CI obligatorio, suite verde, sin pruebas inestables | Pruebas de extremo a extremo contra el backend y en dispositivos | **1** (falta exigir el control en `main`) |
| Rendimiento | Medido en emulación | Línea base medida en 3 equipos reales y metas cumplidas | Monitoreo de rendimiento en uso real | **1** |
| Calidad visual | Prenda sigue hombros y brazos en foto | Oclusión y mangas aceptables en movimientos normales en equipo real | ≥ 9/10 secuencias sin fallos visibles | **1** |
| Datos y seguridad | Local, sin datos personales | RLS probada, cabeceras de seguridad, widget restringido, HTTPS | Política de privacidad, borrado de datos, respaldo | **1** (cabeceras y RLS en el PR 2) |
| UX | Pantallas cargan sin errores | Comprador llega de QR a prenda sin ayuda en ≥ 9/10 casos | Validado con varias tiendas | **1** |
| Negocio | Precios provisionales | Tienda piloto activa, métricas de uso | Precios, planes y cobro definidos | **1** |

### 4.3 Tablero de fases

| Fase | Estado | Entregables (nivel) | Evidencia |
| --- | --- | --- | --- |
| 0 · Base estable | En curso | PR 1 y 2 en nivel 2 · CI en nivel 1 hasta exigirlo · Responsable en nivel 2 (Camilo) · Diagnóstico en nivel 1 | [CI de main](https://github.com/nicolasgilede-blip/Probador-3D/actions/runs/49924067664) · [Diagnóstico](docs/DIAGNOSTICO.md) |
| 1 · Línea base en dispositivos | Sin empezar | — | — |
| 2 · Catálogo compartido | En curso | Migración y pruebas locales en nivel 2 · Proyecto remoto y conexión en nivel 0 | [Migración](supabase/migrations/202612150001_catalog.sql) y [pruebas locales](tests/catalog.test.cjs) |
| 3 · Piloto | Sin empezar | — | — |
| 4 · Calidad visual | Sin empezar | — | — |
| 5 · Vitrina 4K | Planificada | Plan escrito | [`docs/ESPEJO-4K.md`](docs/ESPEJO-4K.md) |

---

## 5. Próximos 10 días

| # | Tarea | Responsable | Listo cuando |
| --- | --- | --- | --- |
| 1 | Revisar e integrar PR 1 y PR 2 | Camilo | Completado en `7e1d84d`, incluido el PR 3, con CI verde |
| 2 | Activar protección de rama en `main` (check «Ubuntu · Node 22 · Chrome» obligatorio) | Nico (dueño del repo) | Un PR sin check verde no se puede integrar |
| 3 | Responder D1, D2, D4 y D6 | Nico | Respuestas anotadas en este documento |
| 4 | Vista de diagnóstico `?diag=1` | Desarrollo | Integrada con prueba automatizada |
| 5 | Vista previa HTTPS en Netlify | Desarrollo + Camilo (cuenta) | URL abre el espejo con cámara en un celular |
| 6 | Primera ronda de mediciones en 2-3 equipos | Socio | Tabla de registro completa con SHA |
| 7 | Crear proyecto Supabase y aplicar migración | Camilo (cuenta) + desarrollo | Pruebas de aislamiento corren también contra el proyecto de pruebas |

## Cómo actualizar este documento

1. Al integrar o verificar un entregable, sube su nivel en 4.3 y enlaza la evidencia.
2. Al cerrar una fase, actualiza la tabla 4.2 y la fecha del encabezado.
3. Si los datos contradicen una meta, cambia la meta y anota por qué; no la ocultes.
