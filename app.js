import { FaceLandmarker, FilesetResolver } from
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";

const video = document.querySelector("#video");
const canvas = document.querySelector("#overlay");
const ctx = canvas.getContext("2d");
const startButton = document.querySelector("#startButton");
const stopButton = document.querySelector("#stopButton");
const placeholder = document.querySelector("#placeholder");
const statusText = document.querySelector("#statusText");
const trackingLabel = document.querySelector("#trackingLabel");
const liveDot = document.querySelector("#liveDot");
const faceStatus = document.querySelector("#faceStatus");

let stream = null;
let faceLandmarker = null;
let animationFrame = null;
let lastVideoTime = -1;
let running = false;
let lastDetectionAt = 0;

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";

function setStatus(message, active = false) {
  statusText.textContent = message;
  liveDot.classList.toggle("active", active);
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

async function loadFaceLandmarker() {
  if (faceLandmarker) return faceLandmarker;
  trackingLabel.textContent = "CARGANDO DETECCIÓN";
  const vision = await FilesetResolver.forVisionTasks(WASM_URL);
  faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: MODEL_URL,
      delegate: "GPU"
    },
    runningMode: "VIDEO",
    numFaces: 1,
    outputFaceBlendshapes: false,
    outputFacialTransformationMatrixes: false
  });
  return faceLandmarker;
}

function drawLandmarks(landmarks) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  ctx.clearRect(0, 0, width, height);
  if (!landmarks) return;

  // La cámara y el canvas están reflejados horizontalmente por CSS.
  // Invertimos X para que los puntos coincidan visualmente con el video.
  ctx.fillStyle = "rgba(224, 190, 128, 0.88)";
  for (let i = 0; i < landmarks.length; i++) {
    const point = landmarks[i];
    const x = (1 - point.x) * width;
    const y = point.y * height;
    const radius = i % 8 === 0 ? 1.8 : 1.05;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Contorno facial aproximado con puntos seleccionados.
  const outline = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323,
    361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149,
    150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10];
  ctx.strokeStyle = "rgba(224, 190, 128, 0.65)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  outline.forEach((index, i) => {
    const p = landmarks[index];
    const x = (1 - p.x) * width;
    const y = p.y * height;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function renderLoop() {
  if (!running) return;
  if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const now = performance.now();
    if (now - lastDetectionAt > 30) {
      lastDetectionAt = now;
      try {
        const result = faceLandmarker.detectForVideo(video, now);
        const face = result.faceLandmarks?.[0];
        drawLandmarks(face || null);
        if (face) {
          faceStatus.textContent = "Rostro detectado · seguimiento activo";
          trackingLabel.textContent = "SEGUIMIENTO ACTIVO";
        } else {
          faceStatus.textContent = "Acércate y mira hacia la cámara";
          trackingLabel.textContent = "BUSCANDO ROSTRO";
        }
      } catch (error) {
        console.warn("No se pudo analizar un fotograma:", error);
      }
    }
  }
  animationFrame = requestAnimationFrame(renderLoop);
}

async function startMirror() {
  startButton.disabled = true;
  startButton.textContent = "Preparando cámara…";
  try {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("La cámara requiere HTTPS o localhost y un navegador compatible.");
    }
    setStatus("Solicitando permiso de cámara…");
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: "user",
        width: { ideal: 1280 },
        height: { ideal: 960 },
        frameRate: { ideal: 30, max: 30 }
      }
    });
    video.srcObject = stream;
    await video.play();
    video.style.display = "block";
    placeholder.style.display = "none";
    resizeCanvas();
    setStatus("Cámara activa", true);

    try {
      await loadFaceLandmarker();
      faceStatus.textContent = "Buscando rostro…";
      running = true;
      renderLoop();
    } catch (modelError) {
      console.error(modelError);
      faceStatus.textContent = "Cámara activa · detección no disponible";
      trackingLabel.textContent = "ERROR DE MODELO";
      setStatus("Cámara activa; no se pudo cargar MediaPipe", true);
    }
    stopButton.disabled = false;
    startButton.textContent = "Espejo activado";
  } catch (error) {
    console.error(error);
    let message = error.message || "No se pudo activar la cámara.";
    if (error.name === "NotAllowedError") message = "Permiso de cámara denegado. Habilítalo en Chrome.";
    if (error.name === "NotFoundError") message = "No se encontró una cámara disponible.";
    setStatus(message);
    faceStatus.textContent = "No se pudo iniciar";
    startButton.textContent = "Intentar de nuevo";
    startButton.disabled = false;
  }
}

function stopMirror() {
  running = false;
  if (animationFrame) cancelAnimationFrame(animationFrame);
  animationFrame = null;
  if (stream) stream.getTracks().forEach(track => track.stop());
  stream = null;
  video.pause();
  video.srcObject = null;
  video.style.display = "none";
  placeholder.style.display = "flex";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  stopButton.disabled = true;
  startButton.disabled = false;
  startButton.textContent = "Activar espejo";
  faceStatus.textContent = "Esperando rostro";
  trackingLabel.textContent = "SEGUIMIENTO INACTIVO";
  setStatus("Cámara desactivada");
}

startButton.addEventListener("click", startMirror);
stopButton.addEventListener("click", stopMirror);
window.addEventListener("resize", resizeCanvas);
window.addEventListener("pagehide", stopMirror);
resizeCanvas();
