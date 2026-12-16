// Solo métricas agregadas. Ninguna referencia a cuadros ni coordenadas de la persona.
const tenth = n => Math.round(n * 10) / 10;
const size = (w, h) => w > 0 && h > 0 ? w + " × " + h : null;
const percentile = (sorted, p) => sorted[Math.ceil(sorted.length * p) - 1] ?? null;

export class Measurements {
  constructor(started) {
    this.started = started;
    this.processedFps = null;
    this.firstFitMs = this.inputFps = this.inferenceMs = this.engine = null;
    this.analyzed = this.tracked = this.lost = 0;
    this.rates = [];
  }
  observe(now, fitted, ms, engine) {
    this.analyzed++;
    this.inferenceMs = Number.isFinite(ms) ? tenth(ms) : null;
    this.engine = engine ?? null;
    if (fitted && this.firstFitMs == null) this.firstFitMs = Math.round(now - this.started);
    if (this.firstFitMs != null) {
      this.tracked++;
      if (!fitted) this.lost++;
    }
  }
  sample(now, count) {
    this.inputFps = null;
    if (count != null && this.previous != null && count >= this.previous && now > this.last) {
      this.inputFps = tenth(1000 * (count - this.previous) / (now - this.last));
      this.rates.push(this.inputFps);
      if (this.rates.length > 600) this.rates.shift();
    }
    this.processedFps = now > this.last ? tenth(1000 * (this.analyzed - this.lastAnalyzed) / (now - this.last)) : null;
    this.lastAnalyzed = this.analyzed;
    this.previous = count;
    this.last = now;
  }
  summary() {
    const sorted = [...this.rates].sort((a, b) => a - b);
    return {
      inputFps: this.inputFps, processedFps: this.processedFps, intervals: sorted.length,
      inputP5: percentile(sorted, .05), inputP50: percentile(sorted, .5),
      engine: this.engine, inferenceMs: this.inferenceMs, firstFitMs: this.firstFitMs,
      analyzed: this.analyzed, afterFit: this.tracked, lost: this.lost,
      lostPercent: this.tracked ? tenth(100 * this.lost / this.tracked) : null,
    };
  }
}

// Ciclo separado del de inferencia para contar también lo presentado durante una detección lenta.
function monitor(video, measurements, refresh) {
  let callback, presented = null;
  const native = typeof video.requestVideoFrameCallback === "function";
  function onFrame(_, metadata) {
    if (Number.isFinite(metadata.presentedFrames)) presented = metadata.presentedFrames;
    if (presented != null && measurements.previous == null && !document.hidden) {
      measurements.sample(performance.now(), presented);
    }
    callback = video.requestVideoFrameCallback(onFrame);
  }
  function count() {
    if (native) return presented;
    const q = video.getVideoPlaybackQuality?.();
    const n = q?.totalVideoFrames - q?.droppedVideoFrames;
    return Number.isFinite(n) && n >= 0 ? n : null;
  }
  if (native) callback = video.requestVideoFrameCallback(onFrame);
  else measurements.sample(performance.now(), count());
  function visibility() {
    presented = null;
    measurements.sample(performance.now(), document.hidden || native ? null : count());
  }
  document.addEventListener("visibilitychange", visibility);
  const timer = setInterval(() => {
    if (document.hidden) return;
    const now = performance.now();
    if (measurements.previous == null || now - measurements.last >= 950) measurements.sample(now, count());
    refresh();
  }, 1000);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", visibility);
    if (callback != null) video.cancelVideoFrameCallback(callback);
  };
}

const labels = {
  track: "Pista de cámara", input: "Entrada", canvas: "Lienzo", inputFps: "Cuadros nuevos",
  percentiles: "P5 / P50", processed: "Analizados", inferenceMs: "Inferencia",
  firstFitMs: "Primera prenda", lostPercent: "Sin seguimiento", sha: "Revisión",
};
const sources = { camera: "Cámara", video: "Video", photo: "Foto" };
const unit = (n, suffix) => n == null ? "—" : n + " " + suffix;

export function createDiagnostics(root, canvas, video) {
  const panel = document.createElement("details");
  panel.className = "to-diag";
  panel.hidden = true;
  panel.setAttribute("aria-live", "off");
  panel.innerHTML = '<summary>Diagnóstico</summary><div><h2></h2><dl></dl>' +
    '<button class="to-btn" type="button">Descargar mediciones</button></div>';
  root.querySelector(".to").append(panel);
  const fields = {};
  for (const [key, name] of Object.entries(labels)) {
    const dt = document.createElement("dt"), dd = document.createElement("dd");
    dt.textContent = name;
    panel.querySelector("dl").append(dt, dd);
    fields[key] = dd;
  }
  const rev = document.createElement("small");
  rev.className = "to-revision";
  rev.textContent = "Diagnóstico · Consultando revisión…";
  root.querySelector(".to-box").append(rev);
  const controller = new AbortController();
  let sha = null, session = null, stopMonitor = null;
  fetch(new URL("../revision.json", import.meta.url), { cache: "no-store", signal: controller.signal })
    .then(r => r.ok ? r.json() : null)
    .then(info => { if (/^[a-f0-9]{40}$/.test(info?.sha)) sha = info.sha; })
    .catch(() => {}) // Una copia estática o sin red también puede medir.
    .finally(() => {
      rev.textContent = "Diagnóstico · " + (sha ? sha.slice(0, 8) : "Revisión no disponible");
      refresh();
    });

  function report() {
    const { kind, source, track, metrics, method } = session;
    const settings = track?.getSettings?.() ?? {};
    const photo = kind === "photo";
    return {
      sha, source: kind, method,
      track: size(settings.width, settings.height),
      input: photo ? size(source.naturalWidth, source.naturalHeight) : size(video.videoWidth, video.videoHeight),
      canvas: size(canvas.width, canvas.height),
      elapsedMs: Math.round(performance.now() - metrics.started),
      ...metrics.summary(),
    };
  }
  function refresh() {
    if (!session) return;
    const r = report();
    const engine = r.engine === "worker" ? "Worker" : r.engine === "main" ? "Hilo principal" : "Preparando";
    panel.querySelector("h2").textContent = sources[r.source] + " · " + engine;
    fields.track.textContent = r.track ?? "—";
    fields.input.textContent = r.input ?? "—";
    fields.canvas.textContent = r.canvas;
    fields.inputFps.textContent = r.inputFps == null ? "—" : unit(r.inputFps, "fps") + (r.method === "rVFC" ? " · rVFC" : " · est.");
    fields.percentiles.textContent = r.intervals ? r.inputP5 + " / " + r.inputP50 + " fps" : "—";
    fields.processed.textContent = r.processedFps == null ? r.analyzed : unit(r.processedFps, "fps") + " · " + r.analyzed + " total";
    fields.inferenceMs.textContent = unit(r.inferenceMs, "ms");
    fields.firstFitMs.textContent = unit(r.firstFitMs, "ms");
    fields.lostPercent.textContent = unit(r.lostPercent, "%");
    fields.sha.textContent = sha ?? "No disponible";
  }
  panel.querySelector("button").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(report(), null, 2)], {type:"application/json"}));
    a.download = "diagnostico-" + (sha?.slice(0, 8) ?? "local") + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  function stop() {
    stopMonitor?.();
    stopMonitor = session = null;
    panel.hidden = true;
    panel.open = false;
  }
  return {
    begin(started, source, stream) {
      const metrics = new Measurements(started);
      const kind = stream ? "camera" : source === video ? "video" : "photo";
      const method = source !== video ? null : video.requestVideoFrameCallback ? "rVFC" :
        video.getVideoPlaybackQuality ? "playbackQuality" : null;
      session = { metrics, kind, source, method, track: stream?.getVideoTracks?.()[0] };
      if (source === video) stopMonitor = monitor(video, metrics, refresh);
      panel.hidden = false;
      refresh();
    },
    observe(fitted, ms, engine) {
      const m = session.metrics;
      const first = m.firstFitMs == null && fitted;
      m.observe(performance.now(), fitted, ms, engine);
      if (m.analyzed === 1 || first) refresh();
    },
    refresh, stop,
    destroy() { controller.abort(); },
  };
}
