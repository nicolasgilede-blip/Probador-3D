# Atajo Probador · Probador-3D

Demo de probador virtual para tiendas de ropa. El comercio carga una prenda, ajusta las mangas y la publica. El comprador usa la cámara o una foto, cambia de prenda y puede abrir un enlace de compra o preparar un mensaje en WhatsApp.

**El espejo actual es 2D.** MediaPipe estima la postura y la aplicación dibuja la prenda. La talla, la caída de la tela y la precisión del ajuste requieren validación física. El próximo objetivo es un [espejo 4K en vivo con un modelo de Hugging Face](docs/ESPEJO-4K.md). El entrenamiento está en planificación.

[Hoja de ruta](ROADMAP.md) · [Pruebas de 10 minutos](docs/PRUEBAS.md) · [Revisión técnica](docs/REVISION.md) · [Trabajo de los agentes](AGENTS.md) · [Reportar un fallo](https://github.com/nicolasgilede-blip/Probador-3D/issues/new/choose)

**Entrega para QA del 16 de diciembre.** El [informe inicial](docs/REPORTE-PRUEBAS-2026-12-15.md), las [correcciones](docs/SEGUIMIENTO-QA.md) y la hoja de ruta ya están en `main`. El [protocolo del espejo](docs/DIAGNOSTICO.md) explica cómo medir cada equipo. GitHub Actions ejecuta las pruebas de Chrome y PostgreSQL en Ubuntu en cada PR a `main` y al actualizar esa rama. El catálogo compartido tiene una primera migración de prueba. El panel y el espejo siguen usando almacenamiento local.

## Abrir la demo

Instala Git y Node.js 22 o superior con npm. Desde una terminal en una carpeta para proyectos, ejecuta una sola vez los dos primeros comandos. El servidor funciona sin instalar paquetes, cuentas ni claves.

```sh
git clone https://github.com/nicolasgilede-blip/Probador-3D.git
cd Probador-3D
npm start
```

Deja la terminal abierta. Abre [el catálogo con siete prendas](http://localhost:8000/probador/#/panel/prendas) y pulsa **Abrir probador**. Permite la cámara, alinea los hombros y cambia de prenda. Vuelve al panel con **Salir**. Para detener el servidor pulsa `Ctrl+C`. Si PowerShell bloquea `npm.ps1`, usa `npm.cmd` en lugar de `npm`.

| Entrada local | Qué comprobar |
| --- | --- |
| [Espejo](http://localhost:8000/probador/#/t/demo) | Cámara, archivo, selección de prenda y enlace de pedido |
| [Diagnóstico](http://localhost:8000/probador/?diag=1#/t/demo) | Pista, entrada, lienzo, cuadros nuevos, inferencia y descarga local de mediciones |
| [Crear tienda](http://localhost:8000/probador/#/registro) | Alta local, captura y publicación de una prenda |
| [Cambiar de tienda](http://localhost:8000/probador/#/entrar) | Volver a la demo después de crear una tienda |
| [Compartir](http://localhost:8000/probador/#/panel/compartir) | Enlace, QR, botón web y modo tótem |
| [Analítica](http://localhost:8000/probador/#/panel/analitica) | Sesiones, pruebas por prenda y clics de pedido |

**Para dos equipos.** Cada navegador crea su propia tienda demo. Una tienda nueva, sus fotos de prendas y sus eventos quedan en IndexedDB del mismo perfil, dirección y puerto. El QR lleva a una dirección y no transporta el catálogo. En el celular, `localhost` apunta al celular. Para usar la cámara fuera del equipo local se necesita una vista previa HTTPS de la revisión que se va a probar. La configuración estática está en `netlify.toml` y publica `web/` con la app en `/probador/`. Este repositorio no activa un despliegue.

**Alcance comercial.** Los planes son de demostración y los precios están por definir. El registro pide WhatsApp en formato internacional. Para pruebas usa `+1 202 555 0147` y evita enviar mensajes. La tienda demo permite compartir sin registrar un pedido. En una tienda con destino de compra, un pedido iniciado equivale a un clic. El video se procesa en el navegador. La aplicación puede consultar servicios externos para obtener fuentes y archivos de visión. Consulta [origen y dependencias](THIRD_PARTY.md).

## Probar una entrega

Usa Chrome instalado y una segunda terminal dentro del repositorio. Cada prueba automatizada empieza en un perfil temporal, sin tocar el catálogo del usuario.

```sh
git status --short
git rev-parse HEAD
npm ci --ignore-scripts
npm test
```

Si hay cambios locales, identifícalos antes de comparar resultados. Para actualizar una copia limpia de `main` usa `git switch main` y `git pull --ff-only`. Para una rama en revisión usa el commit exacto que indique el desarrollador. En [Pruebas](docs/PRUEBAS.md) se distinguen los casos de navegador y los que requieren cámara física.

## Así trabajamos

1. **Desarrollo** abre una rama corta desde `main`, prepara el cambio con pruebas y comparte una solicitud de cambios (PR) con el SHA completo, instrucciones y limitaciones.
2. **El socio y su agente** trabajan sobre una copia propia. Repiten las pruebas en esa revisión y entregan un informe con los casos aprobados, fallidos y pendientes. Una incidencia por fallo reproducible.
3. **Desarrollo** corrige en la misma rama. El socio repite el caso sobre el nuevo SHA. **Camilo** revisa e integra los PR en `main` tras verificar el SHA y la suite. Nico administra la protección de la rama. Está pendiente exigir el control `Ubuntu · Node 22 · Chrome` antes de cada integración.

Cada persona conecta su propia cuenta de GitHub a su agente. Para leer este repositorio público basta con clonarlo. Para comentar o publicar incidencias se necesita una cuenta con acceso a esa acción. Nadie tiene que compartir tokens en el chat.

## Qué sigue

| Prioridad | Desarrollo | Prueba de aceptación |
| --- | --- | --- |
| 1 | Medir el espejo actual en equipos físicos y preparar el [experimento 4K en vivo](docs/ESPEJO-4K.md) | El socio registra cámara, resolución real, tiempo hasta la primera prenda y fallos de movimiento. |
| 2 | Añadir almacenamiento compartido, autenticación y aislamiento por tienda | Una prenda publicada en el portátil se ve en el celular mediante QR. El clic vuelve al panel correcto. |
| 3 | Validar el flujo con una tienda y prendas autorizadas | Meta propuesta de al menos 9 de 10 recorridos de QR a primera prueba sin ayuda. Registrar el tamaño de muestra y los fallos. |
| 4 | Comparar la oclusión de manos y brazos con modelos de segmentación existentes | Registrar errores, latencia y estabilidad en los mismos movimientos y prendas. |
| 5 | Evaluar el entrenamiento en Hugging Face y la vitrina 4K | Con el puesto definido y datos del piloto, comparar el detalle y la fluidez con los criterios del plan. |

## Dónde está cada parte

El código se conserva en [web/probador](web/probador/). Las pantallas y las rutas están en `js/app.js`, los datos en `js/db.js`, la cámara y el seguimiento en `js/tryon.js`, el dibujo en `js/engine.js` y `js/garment.js`, y la preparación de la prenda en `js/capture.js`. Consulta la [guía del motor](web/probador/LEEME.md) y los [casos automatizados](tests/).
