# Guía para los agentes del probador

Este repositorio contiene una demo web estática. Lee [README](README.md), [pruebas](docs/PRUEBAS.md) y [revisión](docs/REVISION.md). El objetivo de investigación es el [espejo 4K en vivo](docs/ESPEJO-4K.md).

## Al empezar

- Identifica el rol por la solicitud de la persona. Si pide probar una entrega, trabaja en modo QA. Si pide desarrollar o corregir, trabaja en una rama de desarrollo.
- Confirma con `git remote -v`, `git status --short --branch` y `git rev-parse HEAD` que revisas el repositorio y el commit acordados. No sobrescribas cambios locales.
- El servidor local se inicia con `npm start`. Las pruebas usan Node.js 22 o superior, npm y Chrome. Ejecuta `npm ci --ignore-scripts` y `npm test`. Se puede elegir Edge con la variable de entorno `CHROME_CHANNEL=msedge`.
- Si están disponibles, usa Superpowers para reproducir y verificar defectos y Build Web Apps para probar los flujos visibles. La suite del repositorio funciona de forma independiente de estos complementos.

## Desarrollo

- Usa ramas `feat/...` o `fix/...` por cambio. Antes de corregir un fallo, reproduce el caso en la versión afectada y añade una prueba que falle por ese motivo. Después prueba el caso, la suite completa y la interfaz que se modificó.
- Mantén las rutas bajo `web/probador/`. Preserva las alternativas sin cámara y sin CDN. Comprueba que la cámara se libera al salir o cambiar de fuente.
- Evita editar los archivos distribuidos en `lib/`, `wasm/`, `vendor/` y `models/` salvo actualización deliberada. Documenta la fuente, las versiones, los avisos y las pruebas de caché.
- Entrega un PR con SHA, alcance, pasos para probar, resultado real de los comandos y riesgos que quedan. No despliegues, mezcles ramas ni publiques en nombre de otra persona sin autorización para esa acción.

## Socio y agente de pruebas

- Usa una copia propia. Para una revisión concreta y con árbol limpio, ejecuta `git fetch origin` y `git switch --detach <SHA>`. Sustituye el marcador por el identificador recibido. Regresa con `git switch main` al terminar.
- Reproduce el fallo sin cambiar código, dependencias fijadas ni expectativas. Registra versión completa, entorno, ruta, tipo de cámara, pasos mínimos, frecuencia, esperado y observado. Indica si impide continuar.
- Distingue dispositivo real, navegador emulado y video sintético. Describe por separado qué requiere validación humana. Entrega un borrador de incidencia cuando no se haya autorizado publicarla. Tras una corrección, vuelve a probar el caso y la suite sobre el nuevo SHA.

## Privacidad

El repositorio y sus incidencias son públicos. Usa datos ficticios. No compartas fotos de clientes, videos, teléfonos, credenciales, archivos de configuración privados, datos de entrenamiento ni pesos experimentales. No envíes mensajes de WhatsApp para validar el enlace. El plan de investigación no autoriza usar la cámara de nadie, contratar GPU o transferir datos.
