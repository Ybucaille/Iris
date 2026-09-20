const video = document.querySelector('#video');
const overlay = document.querySelector('#overlay');
const prediction = document.querySelector('#prediction');
const message = document.querySelector('#message');
const modelStatus = document.querySelector('#modelStatus');
const detMs = document.querySelector('#detectionMs');
const clsMs = document.querySelector('#classificationMs');
const capture = document.createElement('canvas');
let inferenceBusy = false;
let streamReady = false;
const sessionId = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());

async function status() {
  try {
    const r = await fetch('/api/status'); const s = await r.json();
    modelStatus.textContent = s.loaded ? `${s.model_version} · ${s.device}` : `model unavailable`;
    modelStatus.classList.toggle('bad', !s.loaded);
    if (s.error) modelStatus.title = s.error;
  } catch { modelStatus.textContent = 'status error'; }
}

function frameBlob() {
  if (!streamReady || !video.videoWidth) return Promise.resolve(null);
  capture.width = video.videoWidth; capture.height = video.videoHeight;
  capture.getContext('2d').drawImage(video, 0, 0);
  return new Promise(resolve => capture.toBlob(resolve, 'image/jpeg', 0.88));
}

function draw(preds) {
  overlay.width = video.videoWidth; overlay.height = video.videoHeight;
  overlay.style.width = `${video.clientWidth}px`; overlay.style.height = `${video.clientHeight}px`;
  const ctx=overlay.getContext('2d'); ctx.clearRect(0,0,overlay.width,overlay.height);
  ctx.lineWidth=Math.max(2, overlay.width/300); ctx.font=`${Math.max(18,overlay.width/32)}px system-ui`;
  for (const p of preds) {
    const [x1,y1,x2,y2]=p.bbox; ctx.strokeStyle='#79f2c0'; ctx.strokeRect(x1,y1,x2-x1,y2-y1);
    const name=p.known ? `${p.identity} ${(p.identity_confidence*100).toFixed(0)}%` : `Inconnu ${(p.identity_confidence*100).toFixed(0)}%`;
    ctx.fillStyle='#79f2c0'; ctx.fillText(name,x1,Math.max(22,y1-8));
  }
}

async function inferOnce() {
  if (inferenceBusy) return;
  const blob=await frameBlob(); if (!blob) return;
  inferenceBusy=true;
  try {
    const fd=new FormData(); fd.append('image',blob,'frame.jpg'); fd.append('capture_session_id',sessionId);
    const r=await fetch('/api/predict',{method:'POST',body:fd}); const data=await r.json();
    if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
    draw(data.predictions || []);
    const first=(data.predictions || [])[0];
    prediction.textContent = first ? (first.known ? `${first.identity} · ${(first.identity_confidence*100).toFixed(1)}%` : `Chat inconnu · ${(first.identity_confidence*100).toFixed(1)}%`) : 'Aucun chat détecté';
    detMs.textContent=`Detection ${data.timings_ms.detection} ms`; clsMs.textContent=`Classification ${data.timings_ms.classification} ms`;
  } catch (e) { prediction.textContent=`Erreur: ${e.message}`; }
  finally { inferenceBusy=false; }
}

async function annotate(label) {
  const blob=await frameBlob(); if (!blob) return;
  message.textContent='Annotation…';
  const fd=new FormData(); fd.append('image',blob,'frame.jpg'); fd.append('label',label); fd.append('capture_session_id',sessionId);
  try {
    const r=await fetch('/api/samples/manual',{method:'POST',body:fd}); const data=await r.json();
    if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
    message.textContent=`✓ crop approuvé pour ${label}${data.multiple_cats ? ' (plusieurs chats détectés : meilleur bbox utilisé)' : ''}`;
    navigator.vibrate?.(80);
  } catch(e) { message.textContent=`Erreur: ${e.message}`; }
}

document.querySelectorAll('button[data-label]').forEach(b=>b.addEventListener('click',()=>annotate(b.dataset.label)));

navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false})
  .then(stream=>{video.srcObject=stream; video.onloadedmetadata=()=>{streamReady=true; prediction.textContent='Caméra prête';};})
  .catch(e=>{prediction.textContent=`Caméra indisponible: ${e.message}`;});

// No accumulating fetch queue: a new request starts only after the previous one finishes.
setInterval(inferOnce, 500);
status();
