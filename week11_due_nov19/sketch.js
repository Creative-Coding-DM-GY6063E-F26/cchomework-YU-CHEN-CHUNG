/*
 * Body Score
 * Turns 26 activity records into a visual and musical score of everyday movement.
 * Each form represents one record, arranged in order from left to right, top to bottom.
 * Circle area represents active calories, stem length increases with exercise minutes,
 * and each outer dash represents one standing hour.
 * Exercise minutes control tone duration; standing hours control the number of short pulses.
 * Pitch and color follow repeating sequences. Playback timing is an artistic arrangement,
 * rather than a reconstruction of when the activities happened.
 * Click anywhere to start sequential, looping playback. Click a form to continue from it.
 * Space pauses or resumes, arrow keys change records, and Esc stops playback.
 */

const CalThatDay = [247, 408, 644, 337, 471, 314, 593, 214, 204, 223, 312, 433, 269, 416, 400, 385, 452, 210, 559, 561, 272, 484, 433, 287, 560, 285];
const exercise = [16, 27, 56, 22, 54, 6, 37, 7, 4, 9, 7, 18, 9, 17, 33, 24, 37, 5, 45, 58, 11, 45, 28, 16, 34, 41];
const stand = [6, 13, 13, 10, 13, 11, 10, 10, 8, 11, 11, 11, 10, 14, 12, 13, 9, 8, 13, 12, 10, 10, 14, 12, 12, 11];
const activityData = CalThatDay.map((calories, i) => ({ calories, exercise: exercise[i], stand: stand[i] }));
const records = activityData;
let selected = 0;
let audioContext;
let master;
let voices = [];
let session = null;
let paper;
let bodies = [];
let reducedMotion = false;
const melody = [220, 261.63, 329.63, 293.66, 392, 329.63, 440];
const palette = [[236, 148, 120], [190, 199, 227], [238, 113, 89],
  [206, 191, 159], [229, 171, 171], [139, 175, 196], [239, 199, 145]];

function setup() {
  const canvas = createCanvas(windowWidth, windowHeight);
  canvas.parent('score');
  canvas.attribute('tabindex', '0');
  canvas.attribute('aria-label', 'Click anywhere to begin playing all 26 activity records in order and repeat. Click a form to continue playback from it. Space pauses or resumes; Escape stops.');
  pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
  frameRate(30);
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  makeComposition();
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopPlayback(); });
}

function makeComposition() {
  // Fit every record on screen; center the final, partially filled row.
  const marginX = width * 0.06;
  const marginY = height * 0.07;
  const availableWidth = width - marginX * 2;
  const availableHeight = height - marginY * 2;
  const columns = Math.max(1, Math.min(records.length, Math.ceil(Math.sqrt(records.length * availableWidth / availableHeight))));
  const rows = Math.ceil(records.length / columns);
  const cellWidth = availableWidth / columns;
  const cellHeight = availableHeight / rows;
  const unit = Math.min(cellWidth, cellHeight);
  const maxCalories = Math.max(...CalThatDay);
  const maxExercise = Math.max(...exercise);
  bodies = records.map((record, i) => {
    const row = Math.floor(i / columns);
    const count = Math.min(columns, records.length - row * columns);
    return {
      x: width / 2 + (i % columns - (count - 1) / 2) * cellWidth,
      y: marginY + (row + 0.5) * cellHeight + unit * 0.035,
      r: unit * 0.22 * Math.sqrt(record.calories / maxCalories),
      stem: unit * (0.07 + record.exercise / maxExercise * 0.2),
      unit,
      color: palette[i % palette.length]
    };
  });
  if (paper) paper.remove();
  paper = createGraphics(width, height);
  paper.pixelDensity(1);
  paper.clear();
  paper.randomSeed(17);
  paper.noStroke();
  for (let i = 0; i < width * height / 105; i++) {
    paper.fill(200, 207, 225, paper.random(5, 23));
    paper.circle(paper.random(width), paper.random(height), paper.random(0.4, 1.4));
  }
}

function draw() {
  background(12, 17, 28);
  if (!records.length) return;
  if (session && performance.now() / 1000 >= session.end) {
    if (session.playAll) scheduleDay((session.index + 1) % records.length);
    else stopPlayback();
  }
  const ctx = drawingContext;
  bodies.forEach((body, i) => drawBody(ctx, body, i));
  image(paper, 0, 0);
  const hovered = hitBody(mouseX, mouseY);
  cursor(hovered >= 0 ? 'pointer' : 'default');
}

function drawBody(ctx, b, index) {
  const playing = session && session.index === index && Number.isFinite(session.start);
  const progress = playing ? constrain((performance.now() / 1000 - session.start) / session.duration, 0, 1) : 0;
  const pulse = playing ? Math.exp(-((progress * records[index].stand) % 1) * 6) : 0;
  const hover = hitBody(mouseX, mouseY) === index;
  const [red, green, blue] = b.color;
  ctx.save();
  ctx.translate(b.x, b.y);

  // A simple note head: its area carries calories.
  ctx.beginPath();
  ctx.arc(0, 0, b.r, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(${red},${green},${blue},${playing || hover ? 0.95 : 0.72})`;
  ctx.fill();

  // A straight stem carries exercise minutes, independent of circle size.
  ctx.beginPath();
  ctx.moveTo(b.r * 0.72, 0);
  ctx.lineTo(b.r * 0.72, -b.r - b.stem);
  ctx.strokeStyle = `rgba(${red},${green},${blue},0.95)`;
  ctx.lineWidth = Math.max(1, b.unit * 0.012);
  ctx.stroke();

  // Fixed positions make counts comparable: one dash per standing hour.
  const orbit = b.unit * 0.35;
  for (let j = 0; j < records[index].stand; j++) {
    const angle = Math.PI * 0.12 + j / 14 * Math.PI * 1.65;
    const lit = playing && Math.floor(progress * records[index].stand) === j;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * orbit, Math.sin(angle) * orbit);
    ctx.lineTo(Math.cos(angle) * (orbit + b.unit * 0.035), Math.sin(angle) * (orbit + b.unit * 0.035));
    ctx.strokeStyle = lit ? '#fff1d8' : `rgba(${red},${green},${blue},0.5)`;
    ctx.lineWidth = lit ? 2.4 : 1.2;
    ctx.stroke();
  }

  if (playing) {
    const expansion = reducedMotion ? 1.12 : 1.12 + progress * 0.32 + pulse * 0.06;
    ctx.beginPath();
    ctx.arc(0, 0, b.r * expansion, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${red},${green},${blue},${(1 - progress) * 0.5})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function hitBody(x, y) {
  let nearest = -1;
  let distance = Infinity;
  bodies.forEach((b, i) => {
    const d = Math.hypot(x - b.x, y - b.y);
    if (d < b.unit * 0.43 && d < distance) { nearest = i; distance = d; }
  });
  return nearest;
}

function mousePressed() {
  if (mouseX < 0 || mouseY < 0 || mouseX > width || mouseY > height) return;
  if (!audioContext || audioContext.state !== 'running') {
    startPlayback(session ? session.index : selected, true);
    return;
  }
  const index = hitBody(mouseX, mouseY);
  if (index >= 0) startPlayback(index, true);
  else if (session) stopPlayback();
  else startPlayback(0, true);
}

function keyPressed(event) {
  if (event.code === 'Space') {
    if (session && audioContext && audioContext.state === 'running') stopPlayback();
    else startPlayback(selected, true);
    return false;
  }
  if (event.key === 'Escape') stopPlayback();
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    selected = (selected + 1) % records.length;
    startPlayback(selected, true);
    return false;
  }
  if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    selected = (selected - 1 + records.length) % records.length;
    startPlayback(selected, true);
    return false;
  }
  if (event.key === 'Enter') startPlayback(selected, true);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  makeComposition();
}

function showHint(message) {
  const hint = document.getElementById('hint');
  if (message) hint.textContent = message;
  hint.classList.toggle('hidden', !message);
}

async function startPlayback(index, playAll) {
  stopPlayback();
  if (!records[index]) return;
  const token = { index, playAll, start: Infinity, end: Infinity };
  session = token;
  showHint('Starting sound…');
  try {
    if (!audioContext) {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
      master = audioContext.createGain();
      master.gain.value = 0.19;
      master.connect(audioContext.destination);
    }
    if (audioContext.state !== 'running') await audioContext.resume();
    if (session !== token) return;
    if (audioContext.state !== 'running') throw new Error('Audio is still suspended');
    scheduleDay(index);
    showHint(null);
  } catch (error) {
    if (session !== token) return;
    stopPlayback();
    showHint('Click to try sound again');
    console.warn('Audio could not start:', error);
  }
}

function scheduleDay(index) {
  const duration = 4 * 60 / 72;
  const visualStart = performance.now() / 1000 + 0.035;
  Object.assign(session, { index, start: visualStart, end: visualStart + duration, duration });
  selected = index;
  if (!audioContext || audioContext.state !== 'running') return;
  const start = audioContext.currentTime + 0.035;
  const day = records[index];
  // Movement controls the sustained tone; standing controls the pulse count.
  const sustain = 0.25 + (day.exercise / 60) * (duration - 0.7);
  const frequency = melody[index % melody.length];
  tone(frequency, start, sustain, 0.23, 'sine');
  tone(frequency * 2, start, sustain * 0.65, 0.055, 'triangle');
  for (let i = 0; i < day.stand; i++) {
    tone(frequency * 4, start + i / day.stand * (duration - 0.18), 0.09, 0.055, 'sine');
  }
}

function tone(frequency, when, duration, volume, type) {
  const oscillator = audioContext.createOscillator();
  const envelope = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  envelope.gain.setValueAtTime(0, when);
  envelope.gain.linearRampToValueAtTime(volume, when + 0.015);
  envelope.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  oscillator.connect(envelope);
  envelope.connect(master);
  const voice = { oscillator, envelope };
  voices.push(voice);
  oscillator.onended = () => {
    oscillator.disconnect();
    envelope.disconnect();
    voices = voices.filter(item => item !== voice);
  };
  oscillator.start(when);
  oscillator.stop(when + duration + 0.02);
}

function stopPlayback() {
  session = null;
  showHint('Click anywhere to continue · Space to play / pause');
  for (const voice of voices) {
    voice.envelope.gain.cancelScheduledValues(audioContext.currentTime);
    voice.envelope.gain.setTargetAtTime(0, audioContext.currentTime, 0.008);
    voice.oscillator.stop(audioContext.currentTime + 0.04);
  }
}
