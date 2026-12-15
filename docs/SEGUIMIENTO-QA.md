# Seguimiento del reporte del 15 de diciembre de 2026

El [reporte del socio en el PR 1](https://github.com/nicolasgilede-blip/Probador-3D/pull/1) evaluó `3cda94c`. El [PR 2](https://github.com/nicolasgilede-blip/Probador-3D/pull/2) reúne las correcciones. Para repetir las pruebas usa el último commit del PR 2 y anota su SHA completo. El informe original conserva sus resultados.

| Punto | Qué se hizo | Qué verificar |
| --- | --- | --- |
| 1. Tienda vacía | La prueba espera el aviso específico del destino. El encabezado previo podía ser el saludo del panel. | Repetir P05 con una tienda nueva. |
| 2. Automatización | GitHub Actions ejecuta instalación reproducible y `npm test` en Ubuntu, Node 22 y Chrome en PR y cambios a `main`. | Abrir la pestaña Checks del PR y comparar el SHA con el del informe. |
| 3. Precios | Inicio, Planes y Tu plan muestran la demo sin cobros y precios por definir. | Revisar las tres rutas sin valores ficticios ni promesas de compra. |
| 4. Catálogo compartido | Primera migración y pruebas de aislamiento en PostgreSQL en memoria. La aplicación web sigue en IndexedDB. | Consultar la sección de datos al final. El QR de una tienda propia sigue limitado al navegador original. |
| 5. Visión | MediaPipe corre en un Web Worker cuando el navegador lo permite. Se procesa una sola imagen a la vez y la pose de una foto se reutiliza para cambios de prenda y tamaño. Hay alternativa en el hilo principal. | Intentar foto, cámara y cambio de prenda. El indicador distingue una foto del video. Comprobar cierre de pista al salir. |
| 6. Ruedo | Se separó el lienzo de la compra y el carrusel. En horizontal los controles quedan al costado. | Probar en vertical, horizontal y modo tótem. El nombre aparece una sola vez tras el ajuste. |
| 7. Panel móvil | Las seis opciones aparecen en dos filas en pantallas pequeñas. | Abrir Analítica y Plan sin deslizar horizontalmente. |
| 8. Widget | El iframe restringe permisos y referencia de origen. Netlify declara las cabeceras para scripts, recursos y cámara. | Se prueba entre dos orígenes locales con cámara sintética y descarga. Queda validar el alojamiento HTTPS y el dominio comercial. |
| 9. WhatsApp | Se exige formato internacional al registrar la tienda y se puede editar en Compartir. Una tienda sin número ofrece compartir y excluye ese clic de pedidos. | Comprobar A07. La validación es de formato y no confirma que exista una cuenta. |
| 10. Hardware | El protocolo manual está en [Pruebas](PRUEBAS.md) y [Espejo 4K](ESPEJO-4K.md). | Quedan iPhone, Android y la vitrina real. Especificar cámara, navegador y duración. |

## Cómo probar esta rama

En una carpeta nueva con Git, Node 22 o posterior y Chrome instalado, ejecutar

```sh
git clone --branch fix/qa-espejo-y-panel https://github.com/nicolasgilede-blip/Probador-3D.git
cd Probador-3D
git rev-parse HEAD
npm ci --ignore-scripts
npm test
npm start
```

Abrir [el catálogo](http://localhost:8000/probador/#/panel/prendas) y seguir P01–P08. Si ya hay otro servidor en el puerto 8000, comprobar que sirve la misma revisión. No adjuntar imágenes de personas ni datos de clientes a GitHub.

## Qué cubre la primera migración

La [migración de catálogo](../supabase/migrations/202612150001_catalog.sql) define tiendas, prendas y eventos. Las políticas por fila limitan el acceso de cada propietario a sus registros. La consulta pública por identificador legible devuelve únicamente datos comerciales de tiendas y prendas publicadas, incluido el WhatsApp de ventas. Las tablas no admiten eventos enviados directamente por el navegador.

Las [pruebas del catálogo](../tests/catalog.test.cjs) se ejecutan con PGlite y dos identidades simuladas. Verifican lectura, escritura, visibilidad de borradores y coherencia entre tienda y prenda. No necesitan credenciales ni modifican servicios remotos.

La migración no está aplicada a una instancia externa. Para activar el intercambio entre dispositivos faltan autenticación, almacenamiento de recortes, recepción de eventos con validación de servidor y conexión del panel y el espejo. La referencia de imagen reserva una ruta, sin subir imágenes. Antes del piloto se debe publicar una prenda de prueba, abrirla en otro dispositivo y comprobar que un clic vuelve al panel correcto.
