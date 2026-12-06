import { FaceLandmarker, FilesetResolver } from
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";

const $ = (selector) => document.querySelector(selector);
const video = $("#video"), canvas = $("#overlay"), ctx = canvas.getContext("2d");
const startButton = $("#startButton"), stopButton = $("#stopButton");
const placeholder = $("#placeholder"), statusText = $("#statusText");
const trackingLabel = $("#trackingLabel"), liveDot = $("#liveDot");
const faceStatus = $("#faceStatus"), fpsValue = $("#fpsValue"), latencyValue = $("#latencyValue");

let stream = null, landmarker = null, rafId = 0, running = false;
let lastVideoTime = -1, lastDetectAt = 0, lastFrameAt = 0, frames = 0, fpsStart = 0;
let smoothedPoints = null;
let firstFaceAt = 0;
let lastRawPoints = null;

// Dibujamos solo puntos útiles para la experiencia inicial, no los 478 puntos.
const KEY_POINTS = [
  10, 151, 9, 8, 168, 6, 197, 195, 5, 4, 1, 2, 98, 327,
  33, 133, 159, 145, 362, 263, 386, 374,
  61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291,
  234, 127, 162, 21, 54, 103, 67, 109, 338, 297, 332, 284,
  251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378,
  400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93
];
const FACE_OUTLINE = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109,10];

function setStatus(text, active = false) {
  statusText.textContent = text;
  liveDot.classList.toggle("active", active);
}
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
async function createLandmarker() {
  if (landmarker) return landmarker;
  trackingLabel.textContent = "CARGANDO DETECCIÓN";
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
  );
  const common = {
    runningMode: "VIDEO", numFaces: 1,
    outputFaceBlendshapes: false,
    outputFacialTransformationMatrixes: false
  };
  try {
    landmarker = await FaceLandmarker.createFromOptions(vision, {
      ...common, baseOptions: {
        modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
        delegate: "GPU"
      }
    });
  } catch (gpuError) {
    console.warn("GPU no disponible; se probará CPU.", gpuError);
    landmarker = await FaceLandmarker.createFromOptions(vision, {
      ...common, baseOptions: {
        modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
        delegate: "CPU"
      }
    });
  }
  return landmarker;
}
function smoothLandmarks(points, now) {
  // La primera detección se dibuja directamente: no hay coordenadas previas
  // que deban mezclarse ni un filtro que tenga que "alcanzar" al rostro.
  if (!smoothedPoints || smoothedPoints.length !== points.length) {
    smoothedPoints = points.map(p => ({ x: p.x, y: p.y, z: p.z }));
    firstFaceAt = now;
    lastRawPoints = points.map(p => ({ x: p.x, y: p.y, z: p.z }));
    return smoothedPoints;
  }

  // Medimos el movimiento usando puntos representativos del rostro.
  const sample = [1, 4, 10, 33, 133, 152, 263, 362];
  let movement = 0;
  if (lastRawPoints) {
    for (const i of sample) {
      movement += Math.hypot(
        points[i].x - lastRawPoints[i].x,
        points[i].y - lastRawPoints[i].y
      );
    }
    movement /= sample.length;
  }

  const startup = now - firstFaceAt < 1200;
  // Un alpha alto sigue más rápido; en quietud se filtra un poco más el ruido.
  const alpha = startup ? 0.92 : movement > 0.009 ? 0.94 : movement > 0.003 ? 0.84 : 0.70;

  for (let i = 0; i < points.length; i++) {
    smoothedPoints[i].x += alpha * (points[i].x - smoothedPoints[i].x);
    smoothedPoints[i].y += alpha * (points[i].y - smoothedPoints[i].y);
    smoothedPoints[i].z += alpha * (points[i].z - smoothedPoints[i].z);
  }

  lastRawPoints = points.map(p => ({ x: p.x, y: p.y, z: p.z }));
  return smoothedPoints;
}
function drawFace(points) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  ctx.clearRect(0, 0, w, h);
  if (!points) return;
  const xy = (index) => ({ x: (1 - points[index].x) * w, y: points[index].y * h });
  ctx.strokeStyle = "rgba(224,190,128,.72)";
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  FACE_OUTLINE.forEach((index, i) => {
    const p = xy(index);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.fillStyle = "rgba(240,213,164,.9)";
  for (const index of KEY_POINTS) {
    const p = xy(index);
    ctx.beginPath(); ctx.arc(p.x, p.y, 1.45, 0, Math.PI * 2); ctx.fill();
  }
}
function renderLoop(now) {
  if (!running) return;
  if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    // Procesa como máximo una vez por fotograma disponible; evita colas de análisis.
    if (now - lastDetectAt >= 20) {
      lastDetectAt = now;
      const t0 = performance.now();
      try {
        const result = landmarker.detectForVideo(video, now);
        const raw = result.faceLandmarks?.[0];
        if (raw) {
          drawFace(smoothLandmarks(raw, now));
          faceStatus.textContent = "Rostro detectado · seguimiento activo";
          trackingLabel.textContent = "SEGUIMIENTO ACTIVO";
        } else {
          smoothedPoints = null;
          lastRawPoints = null;
          firstFaceAt = 0;
          drawFace(null);
          faceStatus.textContent = "Acércate y mira hacia la cámara";
          trackingLabel.textContent = "BUSCANDO ROSTRO";
        }
        latencyValue.textContent = Math.round(performance.now() - t0);
      } catch (err) { console.warn("Error al analizar fotograma", err); }
    }
    frames++;
    if (!fpsStart) fpsStart = now;
    if (now - fpsStart >= 1000) {
      fpsValue.textContent = Math.round(frames * 1000 / (now - fpsStart));
      frames = 0; fpsStart = now;
    }
  }
  rafId = requestAnimationFrame(renderLoop);
}
async function startMirror() {
  startButton.disabled = true;
  startButton.textContent = "Preparando cámara…";
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("La cámara requiere HTTPS y un navegador compatible.");
    setStatus("Solicitando permiso de cámara…");
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } }
    });
    video.srcObject = stream;
    await video.play();
    video.style.display = "block"; placeholder.style.display = "none";
    resizeCanvas(); setStatus("Cámara activa", true);
    await createLandmarker();
    running = true; smoothedPoints = null; lastRawPoints = null; firstFaceAt = 0; lastVideoTime = -1; lastDetectAt = 0; fpsStart = 0; frames = 0;
    faceStatus.textContent = "Buscando rostro";
    rafId = requestAnimationFrame(renderLoop);
    stopButton.disabled = false;
    startButton.textContent = "Espejo activado";
  } catch (err) {
    console.error(err);
    let message = err.message || "No se pudo activar la cámara.";
    if (err.name === "NotAllowedError") message = "Permiso de cámara denegado. Habilítalo en Chrome.";
    if (err.name === "NotFoundError") message = "No se encontró una cámara disponible.";
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null; setStatus(message); faceStatus.textContent = "No se pudo iniciar";
    startButton.textContent = "Intentar de nuevo"; startButton.disabled = false;
  }
}
function stopMirror() {
  running = false;
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = null; video.pause(); video.srcObject = null; video.style.display = "none";
  placeholder.style.display = "flex"; ctx.clearRect(0, 0, canvas.width, canvas.height);
  smoothedPoints = null; lastRawPoints = null; firstFaceAt = 0; stopButton.disabled = true; startButton.disabled = false;
  startButton.textContent = "Activar espejo"; faceStatus.textContent = "Esperando rostro";
  trackingLabel.textContent = "SEGUIMIENTO INACTIVO"; fpsValue.textContent = "—"; latencyValue.textContent = "—";
  setStatus("Cámara desactivada");
}
startButton.addEventListener("click", startMirror);
stopButton.addEventListener("click", stopMirror);
window.addEventListener("resize", resizeCanvas);
window.addEventListener("pagehide", stopMirror);
resizeCanvas();
