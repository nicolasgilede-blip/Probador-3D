/* Probador en vivo embebible: cámara + MediaPipe Pose + prendas de la tienda. */
import { drawGarment, drawGuide, guideGeom, drawThumb, len, sub, lerp } from "./engine.js";
import { prepareGarment, PhotoRig, renderPhoto } from "./garment.js";
import { PointFilter, OneEuro } from "./filters.js";
import { Ambient, HandOcclusion } from "./ambient.js";
import { cop } from "./db.js";

import { createDiagnostics } from "./diagnostics.js";
import { openVision } from "./vision.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* items: [{ g, img }] — g es la prenda guardada, img la foto sin fondo (si es fotografiada). */
export function mountTryon(root, { shop, items, totem = false, diagnostics = false, track = () => {}, exitHref }) {
  root.innerHTML = `
  <div class="to ${totem ? "to-totem" : ""}">
    <canvas class="to-view" aria-label="Vista del probador"></canvas>
    <video class="to-cam" playsinline muted></video>
    <header class="to-top">
      <div class="to-brand">${esc(shop.name)}<small>Probador virtual</small></div>
      <div class="to-tools">
        <button type="button" class="to-btn" data-act="shot">Tomar foto</button>
        ${exitHref ? `<a class="to-btn" href="${exitHref}">Salir</a>` : ""}
      </div>
    </header>
    <p class="to-status" role="status">Cargando…</p>
    <div class="to-meta"></div>
    <div class="to-buy" hidden>
      <div><b class="to-buy-name"></b><span class="to-buy-price"></span></div>
      <a class="to-cta" target="_blank" rel="noopener">Pedir por WhatsApp</a>
    </div>
    <nav class="to-rail" aria-label="Prendas"></nav>
    <div class="to-splash">
      <div class="to-box">
        <h1>Pruébate la ropa de ${esc(shop.name)} sin ir al vestier</h1>
        <p>Elige una prenda, párate dentro de la silueta y la cámara te la pone encima en tiempo real. El video se procesa en tu equipo y no se envía a ningún servidor.</p>
        <div class="to-row">
          <button type="button" class="to-btn to-start" data-act="start">Encender cámara</button>
          <label class="to-btn">Probar con una foto<input type="file" accept="image/*,video/*" data-act="file" hidden></label>
        </div>
        <p class="to-err"></p>
        ${totem ? "" : `<p class="to-tip">Consejo: levanta la mano derecha por encima del hombro un segundo para pasar a la siguiente prenda.</p>`}
      </div>
    </div>
  </div>`;
  const $ = s => root.querySelector(s);
  const cv = $(".to-view"), ctx = cv.getContext("2d"), video = $(".to-cam");
  const diagnostic = diagnostics ? createDiagnostics(root, cv, video) : null;
  const statusEl = $(".to-status"), metaEl = $(".to-meta");
  let current = items[0], source = null, srcW = 0, srcH = 0, isImage = false;
  let photoPose = null, vision = null, cancelFrame = null;
  let perfSent = false, filters = {}, yawF = new OneEuro({ minCutoff: .8, beta: .3 }), rig = null, rigFor = null, lastT = 0, lowFps = 0;
  const ambient = new Ambient(), hands = new HandOcclusion();
  const fx = { occlusion: true, shadow: true, light: true };
  let smooth = null, locked = false, alignStart = 0, lostAt = 0, lastSeen = 0, stopped = false, stream = null;
  const gesture = { start: 0, cool: 0 }, stats = { frames: 0, fps: 0, last: performance.now() };
  const status = (t, ok) => { statusEl.textContent = t; statusEl.classList.toggle("ok", !!ok); };

  // Riel
  const rail = $(".to-rail");
  items.forEach((it, i) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "to-card"; b.setAttribute("aria-pressed", i === 0);
    const th = document.createElement("canvas"); th.width = th.height = 200; b.append(th);
    b.insertAdjacentHTML("beforeend", `<b>${esc(it.g.name)}</b><span>${it.g.price ? cop(it.g.price) : ""}</span>`);
    b.onclick = () => select(it);
    rail.append(b); drawThumb(th, it.g, it.img); it.el = b;
  });
  function select(it) {
    current = it;
    items.forEach(o => o.el.setAttribute("aria-pressed", o === it));
    it.el.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    track("try", { garmentId: it.g.id });
    updateBuy();
    if (photoPose) drawFrame(source, photoPose);
  }
  function updateBuy() {
    const box = $(".to-buy"); if (!locked || !current) { box.hidden = true; return; }
    box.hidden = false;
    $(".to-buy-name").textContent = current.g.name;
    $(".to-buy-price").textContent = current.g.price ? cop(current.g.price) : "";
    const cta = $(".to-cta");
    if (current.g.link) { cta.href = current.g.link; cta.textContent = "Ver en la tienda"; }
    else {
      const item = `"${current.g.name}"${current.g.price ? " (" + cop(current.g.price) + ")" : ""}`;
      const msg = destination ? `Hola ${shop.name}, me probé ${item} en el probador virtual y me interesa. ¿Qué tallas tienen disponibles?`
        : `Me probé ${item} en el probador virtual de ${shop.name}.`;
      cta.href = `https://wa.me/${destination}?text=${encodeURIComponent(msg)}`;
      cta.textContent = destination ? "Pedir por WhatsApp" : "Compartir por WhatsApp";
    }
  }
  const destination = /^[1-9]\d{7,14}$/.test(shop.whatsapp) ? shop.whatsapp : "";
  $(".to-cta").onclick = () => track(current.g.link ? "buy" : destination ? "whatsapp" : "share", { garmentId: current.g.id });

  // Resolución del lienzo: en celular se parte de 1,5x y baja sola si faltan cuadros por segundo
  let dprCap = matchMedia("(pointer: coarse)").matches ? 1.5 : 2;
  function resize() {
    const d = Math.min(devicePixelRatio || 1, dprCap), r = cv.getBoundingClientRect();
    const w = Math.max(1, Math.floor(r.width * d)), h = Math.max(1, Math.floor(r.height * d));
    if (cv.width === w && cv.height === h) return;
    cv.width = w; cv.height = h;
    diagnostic?.refresh();
    smooth = null; rig?.reset();
    if (photoPose) drawFrame(source, photoPose);
  }
  const ro = new ResizeObserver(resize); ro.observe(cv); resize();

  const mapPt = l => { const W = cv.width, H = cv.height, s = Math.max(W / srcW, H / srcH), dx = (W - srcW * s) / 2, dy = (H - srcH * s) / 2;
    return { x: W - (dx + l.x * srcW * s), y: dy + l.y * srcH * s, z: (l.z || 0) * srcW * s, v: l.visibility ?? 1 }; };

  // Con un solo cuadro en vuelo, si la inferencia se retrasa tomamos el
  // siguiente cuadro disponible y nunca acumulamos imágenes pendientes.
  function nextVideoFrame() {
    return new Promise(resolve => {
      if (video.requestVideoFrameCallback) {
        const id = video.requestVideoFrameCallback(() => resolve());
        cancelFrame = () => { video.cancelVideoFrameCallback(id); resolve(); };
      } else {
        const id = requestAnimationFrame(() => resolve());
        cancelFrame = () => { cancelAnimationFrame(id); resolve(); };
      }
    });
  }
  async function processFrames(request, detect) {
    let previous;
    while (request === revision) {
      // El primer cuadro puede estar ya presentado cuando el modelo está listo.
      const stamp = isImage ? 0 : video.getVideoPlaybackQuality?.().totalVideoFrames || video.currentTime;
      if (isImage || (video.readyState >= 2 && stamp !== previous)) {
        previous = stamp;
        const { bitmap, result, inferenceMs, engine } = await detect(source, performance.now());
        try {
          if (request !== revision) return;
          if (isImage) photoPose = result;
          else { srcW = bitmap?.width || video.videoWidth; srcH = bitmap?.height || video.videoHeight; }
          const fitted = drawFrame(bitmap || source, result);
          diagnostic?.observe(fitted, inferenceMs, engine);
        } finally { bitmap?.close(); }
        if (isImage) {
          // Bastan las coordenadas normalizadas para redibujar la foto.
          vision.abort();
          return;
        }
      }
      await nextVideoFrame();
    }
  }
  function drawFrame(input, res) {
    const W = cv.width, H = cv.height, s = Math.max(W / srcW, H / srcH);
    ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1); ctx.drawImage(input, (W - srcW * s) / 2, (H - srcH * s) / 2, srcW * s, srcH * s); ctx.restore();
    if (!res) return; // Se puede ver la cámara mientras se prepara el modelo.
    const frameInfo = { W, H, s, dx: (W - srcW * s) / 2, dy: (H - srcH * s) / 2, srcW, srcH };
    const lm = res.landmarks && res.landmarks[0], now = performance.now();
    let body = null;
    if (lm) {
      const P = i => mapPt(lm[i]);
      const raw = { nose: P(0), s11: P(11), s12: P(12), e11: P(13), e12: P(14), w11: P(15), w12: P(16), h23: P(23), h24: P(24),
        p17: P(17), p18: P(18), i19: P(19), i20: P(20), t21: P(21), t22: P(22) };
      if (raw.s11.v > .5 && raw.s12.v > .5) {
        // Filtro One Euro (A2): quita el temblor sin retraso visible. beta se normaliza por el tamaño del cuerpo.
        const tS = now / 1000, size = Math.max(40, len(sub(raw.s11, raw.s12)) * 3);
        if (!smooth) filters = {};
        smooth = {};
        for (const k in raw) { const f = filters[k] || (filters[k] = new PointFilter({ minCutoff: isImage ? 1e3 : .9, beta: 25, dCutoff: 1 })); smooth[k] = f.filter(raw[k], tS, size); }
        // Giro del torso con los puntos 3D (metros) de MediaPipe: hombro 11 menos hombro 12
        const wl = res.worldLandmarks && res.worldLandmarks[0];
        let yaw = 0;
        if (wl) yaw = Math.atan2(wl[11].z - wl[12].z, wl[11].x - wl[12].x);
        yaw = isImage ? yaw : yawF.filter(yaw, tS);
        body = { ...smooth, yaw, visHips: raw.h23.v > .4 && raw.h24.v > .4 }; lastSeen = now;
      }
    }
    if (!body && now - lastSeen > 400) { smooth = null; yawF.reset(); rig?.reset(); }
    if (!locked) {
      let ok = false, msg = "Ubícate dentro de la silueta";
      if (body) {
        const g = guideGeom(cv), sw = len(sub(body.s11, body.s12)), mid = lerp(body.s12, body.s11, .5), ratio = sw / g.gsw;
        if (ratio > 1.4) msg = "Aléjate un poco de la cámara";
        else if (ratio < 0.6) msg = "Acércate un poco";
        else if (Math.abs(mid.x - g.cx) > W * 0.12) msg = mid.x < g.cx ? "Muévete un poco a tu izquierda" : "Muévete un poco a tu derecha";
        else if (Math.abs(mid.y - g.sy) > H * 0.14) msg = "Ajusta la altura: hombros sobre la línea";
        else ok = true;
      }
      if (isImage && body) ok = true;
      if (ok) { if (!alignStart) alignStart = now; } else alignStart = 0;
      const prog = alignStart ? Math.min(1, (now - alignStart) / 700) : 0;
      if (!isImage || !ok) drawGuide(ctx, ok, prog);
      status(ok ? "¡Quieto! Te estoy midiendo…" : msg, ok);
      if (prog >= 1 || (isImage && ok)) { locked = true; lostAt = 0; track("fit", { garmentId: current.g.id }); updateBuy(); }
    }
    if (locked) {
      if (body) {
        lostAt = 0;
        if (current.g.source === "photo" && current.img) drawPhoto(body, now, input);
        else drawGarment(ctx, body, current.g);
        if (fx.occlusion) hands.draw(ctx, input, body, frameInfo, current, current.g.source === "photo" ? rig?.lastFrame : null);
        status(current.g.name, true);
        gestureCheck(body, now);
      } else { if (!lostAt) lostAt = now; if (now - lostAt > 1500) { locked = false; alignStart = 0; updateBuy(); } }
    }
    const fitted = locked && !!body;
    if (isImage) { metaEl.textContent = "Foto"; return fitted; }
    stats.frames++; if (now - stats.last > 1000) { stats.fps = stats.frames * 1000 / (now - stats.last); stats.frames = 0; stats.last = now; if (locked && !perfSent && stats.fps) { perfSent = true; track("perf", { fps: Math.round(stats.fps) }); }
      // A5: si bajan de 15 cuadros por segundo dos segundos seguidos, se apagan los efectos más caros
      if (locked && !isImage) {
        // Primero se baja la resolución (no se nota en pantalla de celular); si aún va lento, se apagan los efectos caros
        lowFps = stats.fps < 20 ? lowFps + 1 : 0;
        if (lowFps >= 2 && dprCap > 1 && Math.min(devicePixelRatio || 1, dprCap) > 1) { dprCap = Math.max(1, dprCap - .25); resize(); lowFps = 0; }
        else if (lowFps >= 2 && stats.fps < 15 && (fx.occlusion || fx.shadow)) { fx.occlusion = false; fx.shadow = false; console.info("Probador: bajo rendimiento, apago brazos por delante y sombra"); }
      }
    }
    metaEl.textContent = `${stats.fps.toFixed(0)} fps${fx.occlusion ? "" : " · modo liviano"}`;
    return fitted;
  }
  function drawPhoto(body, now, input) {
    const it = current;
    if (rigFor !== it) {
      const prep = prepareGarment(it.img, it.g.anchors);
      rig = new PhotoRig(prep, it.g); rigFor = it;
    }
    rig.dynamic = !isImage;
    const dt = lastT ? Math.min(.1, (now - lastT) / 1000) : 0; lastT = now;
    const frame = rig.update(body, dt); rig.lastFrame = frame;
    const look = { edge: .9, shadow: fx.shadow ? .3 : 0, tint: fx.light ? ambient.sample(input, body, frame, mapBack) : [1, 1, 1] };
    renderPhoto(ctx, rig.prep, frame, look);
  }
  // pantalla (espejo) -> coordenadas de la fuente, para medir la luz del video
  const mapBack = p => { const W = cv.width, H = cv.height, s = Math.max(W / srcW, H / srcH), dx = (W - srcW * s) / 2, dy = (H - srcH * s) / 2;
    return { x: (W - p.x - dx) / s, y: (p.y - dy) / s }; };
  function gestureCheck(b, now) {
    if (isImage || now < gesture.cool) return;
    const sw = len(sub(b.s11, b.s12)), up = b.w12.v > .5 && b.w12.y < b.s12.y - sw * 0.35;
    if (up) { if (!gesture.start) gesture.start = now;
      const p = Math.min(1, (now - gesture.start) / 800);
      ctx.save(); ctx.strokeStyle = "#F08A12"; ctx.lineWidth = Math.max(4, sw * 0.03); ctx.beginPath(); ctx.arc(b.w12.x, b.w12.y, sw * 0.18, -Math.PI / 2, -Math.PI / 2 + p * 6.283); ctx.stroke(); ctx.restore();
      if (p >= 1) { const i = items.indexOf(current); select(items[(i + 1) % items.length]); gesture.start = 0; gesture.cool = now + 1500; }
    } else gesture.start = 0;
  }
  const startButton = $(".to-start");
  let revision = 0, fileUrl = null;
  function stopSource() {
    // Un permiso puede llegar incluso después de salir o de elegir otro archivo.
    revision++;
    diagnostic?.stop();
    cancelFrame?.();
    cancelFrame = null;
    vision?.abort();
    vision = null;
    photoPose = null;
    smooth = null;
    yawF.reset(); rig?.reset();
    source = null;
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    video.pause();
    video.srcObject = null;
    if (fileUrl) {
      if (video.hasAttribute("src")) { video.removeAttribute("src"); video.load(); }
      URL.revokeObjectURL(fileUrl);
      fileUrl = null;
    }
  }
  async function startSource(file) {
    if (stopped || (!file && startButton.disabled)) return;
    stopSource();
    const request = revision, started = performance.now();
    startButton.disabled = true;
    $(".to-err").textContent = "";
    try {
      if (file) fileUrl = URL.createObjectURL(file);
      if (file && !file.type.startsWith("video")) {
        const img = new Image();
        img.src = fileUrl;
        await img.decode();
        if (request !== revision) return;
        srcW = img.naturalWidth; srcH = img.naturalHeight; source = img; isImage = true;
      } else {
        if (file) {
          video.src = fileUrl;
          video.loop = true;
        } else {
          const next = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" }, audio: false });
          if (request !== revision) { next.getTracks().forEach(track => track.stop()); return; }
          stream = next;
          video.srcObject = stream;
        }
        await video.play();
        if (request !== revision) return;
        srcW = video.videoWidth; srcH = video.videoHeight; source = video; isImage = false;
      }
      locked = false; alignStart = 0;
      stats.frames = stats.fps = 0;
      metaEl.textContent = "";
      diagnostic?.begin(started, source, stream);
      $(".to-splash").hidden = true;
      drawFrame(source);
      vision = new AbortController();
      const detect = await openVision(vision.signal, status);
      if (request !== revision) return;
      status("Ubícate dentro de la silueta");
      track("start", { mode: isImage ? "foto" : "camara" });
      stats.last = performance.now();
      await processFrames(request, detect);
    } catch (e) {
      if (request !== revision) return;
      const modelFailed = !!source;
      stopSource();
      startButton.disabled = false;
      $(".to-splash").hidden = false;
      $(".to-err").textContent = modelFailed ? "No cargó el modelo de visión. Vuelve a intentarlo." :
        file ? "No se pudo abrir el archivo. Elige otra foto o video." :
        location.protocol === "file:" ? "El navegador bloquea la cámara al abrir el archivo directo. Ábrelo desde un servidor o desde la web." :
        "No pude abrir la cámara (" + (e.message || e.name) + "). Revisa el permiso de cámara o prueba con una foto.";
    }
  }
  root.addEventListener("click", e => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "start") startSource();
    if (act === "shot") cv.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `probador-${shop.slug}-${Date.now()}.png`; a.click(); track("photo", { garmentId: current?.g.id }); });
  });
  $('[data-act="file"]').onchange = e => {
    const file = e.target.files[0];
    e.target.value = "";
    if (file) startSource(file);
  };
  const onKey = e => { const i = items.indexOf(current);
    if (e.key === "ArrowRight") select(items[(i + 1) % items.length]);
    if (e.key === "ArrowLeft") select(items[(i - 1 + items.length) % items.length]); };
  addEventListener("keydown", onKey);

  return () => { stopped = true; ro.disconnect(); removeEventListener("keydown", onKey); stopSource(); diagnostic?.destroy(); };
}
