import { FaceLandmarker, FilesetResolver } from
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";

const $ = (selector) => document.querySelector(selector);
const video = $("#video"), canvas = $("#overlay"), ctx = canvas.getContext("2d");
const startButton = $("#startButton"), stopButton = $("#stopButton");
const placeholder = $("#placeholder"), statusText = $("#statusText");
const trackingLabel = $("#trackingLabel"), liveDot = $("#liveDot");
const faceStatus = $("#faceStatus"), fpsValue = $("#fpsValue"), latencyValue = $("#latencyValue");
const shapeName = $("#shapeName"), shapeDescription = $("#shapeDescription");
const shapeConfidence = $("#shapeConfidence"), measureList = $("#measureList");
const alignmentHint = $("#alignmentHint");

let stream = null, landmarker = null, rafId = 0, running = false;
let lastVideoTime = -1, lastDetectAt = 0, frames = 0, fpsStart = 0;
let smoothedPoints = null, firstFaceAt = 0, lastRawPoints = null;
let measurementHistory = [];

const KEY_POINTS = [10,151,9,8,168,6,197,195,5,4,1,2,98,327,33,133,159,145,362,263,386,374,61,146,91,181,84,17,314,405,321,375,291,234,127,162,21,54,103,67,109,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93];
const FACE_OUTLINE = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109,10];
// Anchors used for a first, approximate face-shape estimate.
const ANCHORS = { top:10, chin:152, foreheadL:127, foreheadR:356, cheekL:234, cheekR:454, jawL:172, jawR:397, nose:1, eyeL:33, eyeR:263, templeL:127, templeR:356 };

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
  const vision = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
  const common = { runningMode:"VIDEO", numFaces:1, outputFaceBlendshapes:false, outputFacialTransformationMatrixes:false };
  try {
    landmarker = await FaceLandmarker.createFromOptions(vision, { ...common, baseOptions:{
      modelAssetPath:"https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task", delegate:"GPU" } });
  } catch (gpuError) {
    console.warn("GPU no disponible; se probará CPU.", gpuError);
    landmarker = await FaceLandmarker.createFromOptions(vision, { ...common, baseOptions:{
      modelAssetPath:"https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task", delegate:"CPU" } });
  }
  return landmarker;
}
function smoothLandmarks(points, now) {
  if (!smoothedPoints || smoothedPoints.length !== points.length) {
    smoothedPoints = points.map(p => ({x:p.x,y:p.y,z:p.z})); firstFaceAt = now;
    lastRawPoints = points.map(p => ({x:p.x,y:p.y,z:p.z})); return smoothedPoints;
  }
  const sample = [1,4,10,33,133,152,263,362]; let movement = 0;
  if (lastRawPoints) {
    for (const i of sample) movement += Math.hypot(points[i].x-lastRawPoints[i].x, points[i].y-lastRawPoints[i].y);
    movement /= sample.length;
  }
  const startup = now-firstFaceAt < 1200;
  const alpha = startup ? .92 : movement > .009 ? .94 : movement > .003 ? .84 : .70;
  for (let i=0;i<points.length;i++) {
    smoothedPoints[i].x += alpha*(points[i].x-smoothedPoints[i].x);
    smoothedPoints[i].y += alpha*(points[i].y-smoothedPoints[i].y);
    smoothedPoints[i].z += alpha*(points[i].z-smoothedPoints[i].z);
  }
  lastRawPoints = points.map(p => ({x:p.x,y:p.y,z:p.z})); return smoothedPoints;
}
function drawFace(points) {
  const w=canvas.clientWidth,h=canvas.clientHeight; ctx.clearRect(0,0,w,h); if(!points) return;
  const xy = i => ({x:(1-points[i].x)*w,y:points[i].y*h});
  ctx.strokeStyle="rgba(224,190,128,.72)"; ctx.lineWidth=1.15; ctx.beginPath();
  FACE_OUTLINE.forEach((i,n)=>{const p=xy(i); if(n===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);}); ctx.stroke();
  // Guías discretas para frente, pómulos y mandíbula.
  const guides=[[127,356],[234,454],[172,397]];
  ctx.setLineDash([5,5]); ctx.strokeStyle="rgba(115,201,180,.82)"; ctx.lineWidth=1;
  for(const [a,b] of guides){const p=xy(a),q=xy(b);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();}
  ctx.setLineDash([]); ctx.fillStyle="rgba(240,213,164,.92)";
  for(const i of KEY_POINTS){const p=xy(i);ctx.beginPath();ctx.arc(p.x,p.y,1.45,0,Math.PI*2);ctx.fill();}
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function measureFace(p) {
  const width=(a,b)=>distance(p[a],p[b]);
  const faceLength=distance(p[10],p[152]);
  const forehead=width(127,356), cheeks=width(234,454), jaw=width(172,397);
  const eyeWidth=width(33,263), eyeMid=(p[33].x+p[263].x)/2;
  const noseOffset=Math.abs(p[1].x-eyeMid)/(eyeWidth||1);
  const ratios={length:faceLength/(cheeks||1), forehead:forehead/(cheeks||1), jaw:jaw/(cheeks||1), cheek:cheeks};
  return { ...ratios, frontal:noseOffset<.16, noseOffset };
}
function classifyFace(m) {
  if(!m.frontal) return {name:"Ajusta tu posición",confidence:"Medición pendiente",description:"Mira directamente a la cámara y mantén la cabeza recta para medir ambos lados de forma equilibrada."};
  let name="Ovalado", confidence="Orientativa", description="Las proporciones se aproximan a un rostro ovalado: longitud algo mayor que la anchura de los pómulos y mandíbula suavemente más estrecha.";
  if(m.length<1.22 && m.jaw>.84 && m.forehead>.84){name="Redondo";description="La longitud y la anchura son parecidas, con contornos relativamente suaves.";}
  else if(m.length<1.34 && m.jaw>.88 && m.forehead>.84){name="Cuadrado";description="La mandíbula y la frente mantienen anchuras cercanas a la zona de los pómulos.";}
  else if(m.length>1.48){name="Alargado";description="La longitud del rostro destaca claramente frente a su anchura.";}
  else if(m.forehead>1.04 && m.jaw<.79){name="Corazón";description="La parte superior parece más ancha y la mandíbula más estrecha.";}
  else if(m.cheek>0 && m.forehead<.91 && m.jaw<.83){name="Diamante";description="La zona de los pómulos destaca respecto a la frente y la mandíbula.";}
  const spread=Math.max(m.length, m.forehead, m.jaw)-Math.min(m.length,m.forehead,m.jaw);
  if(spread<.16) confidence="Baja · rasgos cercanos";
  else if(spread>.42) confidence="Media · proporciones marcadas";
  return {name,confidence,description};
}
function updateAnalysis(points) {
  const m=measureFace(points); measurementHistory.push(m); if(measurementHistory.length>24)measurementHistory.shift();
  const avg=measurementHistory.reduce((a,v)=>({length:a.length+v.length,forehead:a.forehead+v.forehead,jaw:a.jaw+v.jaw,cheek:a.cheek+v.cheek,frontal:a.frontal+Number(v.frontal)}),{length:0,forehead:0,jaw:0,cheek:0,frontal:0});
  const n=measurementHistory.length; for(const k of ["length","forehead","jaw","cheek"])avg[k]/=n; avg.frontal/=n; avg.frontal=avg.frontal>.65;
  const result=classifyFace(avg); shapeName.textContent=result.name; shapeConfidence.textContent=result.confidence; shapeDescription.textContent=result.description;
  alignmentHint.textContent=avg.frontal?"Vista frontal suficiente para una estimación inicial.":"Gira menos la cabeza y centra nariz y ojos frente a la cámara.";
  measureList.innerHTML = `<div><span>Longitud / pómulos</span><b>${avg.length.toFixed(2)}</b></div><div><span>Frente / pómulos</span><b>${avg.forehead.toFixed(2)}</b></div><div><span>Mandíbula / pómulos</span><b>${avg.jaw.toFixed(2)}</b></div>`;
}
function resetAnalysis(){measurementHistory=[];shapeName.textContent="Esperando rostro";shapeConfidence.textContent="Sin medición";shapeDescription.textContent="Activa la cámara y mira al frente para estimar las proporciones.";alignmentHint.textContent="Mantén el rostro centrado y evita inclinar la cabeza.";measureList.innerHTML="";}
function renderLoop(now) {
  if(!running)return;
  if(video.readyState>=2 && video.currentTime!==lastVideoTime){
    lastVideoTime=video.currentTime;
    if(now-lastDetectAt>=20){lastDetectAt=now;const t0=performance.now();
      try{const result=landmarker.detectForVideo(video,now);const raw=result.faceLandmarks?.[0];
        if(raw){const points=smoothLandmarks(raw,now);drawFace(points);updateAnalysis(points);faceStatus.textContent="Rostro detectado · análisis de proporciones";trackingLabel.textContent="ANÁLISIS ACTIVO";}
        else{smoothedPoints=null;lastRawPoints=null;firstFaceAt=0;drawFace(null);resetAnalysis();faceStatus.textContent="Acércate y mira hacia la cámara";trackingLabel.textContent="BUSCANDO ROSTRO";}
        latencyValue.textContent=Math.round(performance.now()-t0);
      }catch(err){console.warn("Error al analizar fotograma",err);}
    }
    frames++;if(!fpsStart)fpsStart=now;if(now-fpsStart>=1000){fpsValue.textContent=Math.round(frames*1000/(now-fpsStart));frames=0;fpsStart=now;}
  }
  rafId=requestAnimationFrame(renderLoop);
}
async function startMirror(){
  startButton.disabled=true;startButton.textContent="Preparando cámara…";
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error("La cámara requiere HTTPS y un navegador compatible.");
    setStatus("Solicitando permiso de cámara…");
    stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:"user",width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}}});
    video.srcObject=stream;await video.play();video.style.display="block";placeholder.style.display="none";resizeCanvas();setStatus("Cámara activa",true);
    await createLandmarker();running=true;smoothedPoints=null;lastRawPoints=null;firstFaceAt=0;lastVideoTime=-1;lastDetectAt=0;fpsStart=0;frames=0;resetAnalysis();faceStatus.textContent="Buscando rostro";rafId=requestAnimationFrame(renderLoop);stopButton.disabled=false;startButton.textContent="Espejo activado";
  }catch(err){console.error(err);let message=err.message||"No se pudo activar la cámara.";if(err.name==="NotAllowedError")message="Permiso de cámara denegado. Habilítalo en Chrome.";if(err.name==="NotFoundError")message="No se encontró una cámara disponible.";if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;setStatus(message);faceStatus.textContent="No se pudo iniciar";startButton.textContent="Intentar de nuevo";startButton.disabled=false;}
}
function stopMirror(){running=false;if(rafId)cancelAnimationFrame(rafId);rafId=0;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.pause();video.srcObject=null;video.style.display="none";placeholder.style.display="flex";ctx.clearRect(0,0,canvas.width,canvas.height);smoothedPoints=null;lastRawPoints=null;firstFaceAt=0;stopButton.disabled=true;startButton.disabled=false;startButton.textContent="Activar espejo";faceStatus.textContent="Esperando rostro";trackingLabel.textContent="SEGUIMIENTO INACTIVO";fpsValue.textContent="—";latencyValue.textContent="—";resetAnalysis();setStatus("Cámara desactivada");}
startButton.addEventListener("click",startMirror);stopButton.addEventListener("click",stopMirror);window.addEventListener("resize",resizeCanvas);window.addEventListener("pagehide",stopMirror);resizeCanvas();resetAnalysis();
