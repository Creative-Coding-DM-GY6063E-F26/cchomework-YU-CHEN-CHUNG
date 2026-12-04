// Pinch / Release — the trained image classifier controls a p5 particle cloud.
const MODEL_URL = 'https://teachablemachine.withgoogle.com/models/QVd2TGTSF/';
let particles = [];
let model, webcam;
let running = false;
let cameraPinch = false;
let spaceHeld = false;
let attraction = 0;
let predictionTimer;

function setup() {
  const stage = document.getElementById('stage');
  const canvas = createCanvas(stage.clientWidth, stage.clientHeight);
  canvas.parent('stage');
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
  for (let i = 0; i < 240; i++) {
    particles.push({ angle: random(TWO_PI), radius: sqrt(random()), size: random(1.5, 4), speed: random(0.3, 1), phase: random(TWO_PI) });
  }
  startCamera();
}

function draw() {
  background(16, 24, 35);
  const pinching = cameraPinch || spaceHeld;
  attraction = lerp(attraction, pinching ? 1 : 0, 0.055);
  const t = millis() * 0.001;
  const radius = lerp(min(width, height) * 0.43, 42, attraction);
  translate(width / 2, height / 2);
  noFill();
  stroke(124, 158, 184, 24);
  circle(0, 0, min(width, height) * 0.86);
  circle(0, 0, min(width, height) * 0.58);
  noStroke();
  for (const p of particles) {
    const angle = p.angle + t * p.speed * lerp(0.12, 0.55, attraction);
    const r = p.radius * radius + sin(t * 1.5 + p.phase) * 7;
    const x = cos(angle) * r;
    const y = sin(angle) * r;
    fill(lerp(133, 255, attraction), lerp(190, 204, attraction), lerp(221, 133, attraction), 20);
    circle(x, y, p.size * 5);
    fill(lerp(169, 255, attraction), lerp(210, 218, attraction), lerp(234, 166, attraction), 200);
    circle(x, y, p.size);
  }
}

async function startCamera() {
  try {
    if (!window.tmImage) throw new Error('模型程式庫未載入，請確認網路後重新整理。');
    if (!navigator.mediaDevices || !window.isSecureContext) {
      throw new Error('請使用 localhost 或 HTTPS 開啟網頁，才能使用攝影機。');
    }
    model = await tmImage.load(MODEL_URL + 'model.json', MODEL_URL + 'metadata.json');
    webcam = new tmImage.Webcam(224, 224, true);
    await webcam.setup();
    await webcam.play();
    document.getElementById('webcam').replaceChildren(webcam.canvas);
    running = true;
    predictFrame();
  } catch (error) {
    stopCamera();
    console.error('無法啟動攝影機或模型：', error);
  }
}

async function predictFrame() {
  if (!running) return;
  try {
    webcam.update();
    const predictions = await model.predict(webcam.canvas);
    if (!running) return;
    const pinch = predictions.find(p => p.className.toLowerCase() === 'pinch');
    const confidence = pinch ? pinch.probability : 0;
    // Two thresholds keep small confidence changes from flickering the effect.
    if (confidence > 0.8) cameraPinch = true;
    if (confidence < 0.6) cameraPinch = false;
    predictionTimer = setTimeout(predictFrame, 80);
  } catch (error) {
    stopCamera();
    console.error('辨識中斷：', error);
  }
}

function stopCamera() {
  running = false;
  clearTimeout(predictionTimer);
  if (webcam) webcam.stop();
  webcam = null;
  cameraPinch = false;
  document.getElementById('webcam').replaceChildren();
}

window.addEventListener('keydown', event => {
  if (event.code === 'Space' && !['BUTTON', 'A', 'INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
    event.preventDefault();
    spaceHeld = true;
  }
});
window.addEventListener('keyup', event => { if (event.code === 'Space') spaceHeld = false; });
window.addEventListener('blur', () => { spaceHeld = false; });
window.addEventListener('pagehide', stopCamera);
function windowResized() {
  const stage = document.getElementById('stage');
  resizeCanvas(stage.clientWidth, stage.clientHeight);
}
