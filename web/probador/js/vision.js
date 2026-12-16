const MODEL_CDN = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
const WASM_CDN = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";

async function downloadModel(signal, status) {
  const request = new AbortController();
  const cancel = () => request.abort();
  signal.addEventListener("abort", cancel);
  const timer = setTimeout(cancel, 8000);
  try {
    const response = await fetch(MODEL_CDN, { signal: request.signal });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return new Uint8Array(await response.arrayBuffer());
  } catch {
    signal.throwIfAborted();
    status("Cargando el modelo local…");
    const response = await fetch(new URL("../models/pose_landmarker_lite.task", import.meta.url), { signal });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return new Uint8Array(await response.arrayBuffer());
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}

export async function createDetector(model) {
  const { FilesetResolver, PoseLandmarker } = await import("../lib/vision_bundle.mjs");
  const build = (files, delegate) => PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetBuffer: model, delegate }, runningMode: "VIDEO", numPoses: 1,
    minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5,
  });
  // El cargador solicita por sí mismo el WASM correcto (SIMD o sin SIMD).
  const local = await FilesetResolver.forVisionTasks(new URL("../wasm", import.meta.url).href);
  try { return await build(local, "GPU"); }
  catch {
    try { return await build(local, "CPU"); }
    catch { return build(await FilesetResolver.forVisionTasks(WASM_CDN), "CPU"); }
  }
}

// Solo hay una inferencia en vuelo. Cada llamada termina antes de pedir otro cuadro.
function send(worker, message, signal) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => done(new Error("El motor no respondió")), 30000);
    const cancel = () => done(signal.reason);
    function done(error, data) {
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
      worker.onmessage = worker.onerror = worker.onmessageerror = null;
      if (error) reject(error); else resolve(data);
    }
    signal.addEventListener("abort", cancel);
    worker.onmessage = ({ data }) => done(data.error && new Error(data.error), data);
    worker.onerror = worker.onmessageerror = event => {
      event.preventDefault();
      done(new Error(event.message || "Error de comunicación con el motor"));
    };
    try { worker.postMessage(message, message.bitmap ? [message.bitmap] : []); }
    catch (error) { message.bitmap?.close(); done(error); }
  });
}

export async function openVision(signal, status) {
  status("Cargando el modelo de visión…");
  const model = await downloadModel(signal, status);
  signal.throwIfAborted();
  status("Preparando el modelo de visión…");
  let worker, detector;
  signal.addEventListener("abort", () => {
    worker?.terminate();
    worker = null;
    detector?.close();
  }, { once: true });

  async function useMainThread() {
    signal.throwIfAborted();
    worker?.terminate();
    worker = null;
    const local = await createDetector(model);
    if (signal.aborted) { local.close(); signal.throwIfAborted(); }
    detector = local;
  }

  if (typeof Worker === "function" && typeof OffscreenCanvas === "function" && typeof createImageBitmap === "function") {
    try {
      worker = new Worker(new URL("./vision-worker.js", import.meta.url));
      await send(worker, { model }, signal);
    } catch { await useMainThread(); }
  } else await useMainThread();

  return async function detect(source, time) {
    if (worker) {
      try {
        const bitmap = await createImageBitmap(source);
        if (signal.aborted) { bitmap.close(); signal.throwIfAborted(); }
        return await send(worker, { bitmap, time }, signal);
      } catch { await useMainThread(); }
    }
    const started = performance.now();
    const result = detector.detectForVideo(source, time);
    return { result, inferenceMs: performance.now() - started, engine: "main" };
  };
}
