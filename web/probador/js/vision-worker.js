// Worker clásico. El cargador de MediaPipe 0.10.14 necesita importScripts
// para iniciar el motor WASM, incluso al importar el bundle como módulo.
let detector;
self.onmessage = async ({ data: { model, bitmap, time } }) => {
  try {
    if (model) {
      const { createDetector } = await import("./vision.js");
      detector = await createDetector(model);
      self.postMessage({ ready: true });
      return;
    }
    const { landmarks, worldLandmarks } = detector.detectForVideo(bitmap, time);
    // Devolver la misma imagen evita dibujar una postura sobre un cuadro posterior.
    self.postMessage({ bitmap, result: { landmarks, worldLandmarks } }, [bitmap]);
  } catch (error) {
    bitmap?.close();
    self.postMessage({ error: String(error) });
  }
};
