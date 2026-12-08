// Doodle on the dotted background with a ballpoint-style line.
// perfect-freehand turns the pointer path into a smooth outline with round
// ends and an almost even width; a stylus adds a little pressure variation.
import { getStroke } from 'https://cdn.jsdelivr.net/npm/perfect-freehand@1.2.2/+esm';

// create the drawing layer if a page forgot it, so the button never lies
let canvas = document.getElementById('doodle');
if (!canvas) {
  canvas = document.createElement('canvas');
  canvas.id = 'doodle';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
}
const clearBtn = document.getElementById('clear-doodle') || document.createElement('button');
const ctx = canvas.getContext('2d');

const INK = '#2f2d2d';
const STROKE = {
  size: 3.2,          // ballpoint: thin and even
  thinning: 0.12,     // barely reacts to speed or pressure
  smoothing: 0.5,
  streamline: 0.35,
  start: { taper: 0, cap: true },  // round, full-width ends
  end: { taper: 0, cap: true },
};

let dpr = window.devicePixelRatio || 1;
const strokes = [];   // finished strokes, kept as points so we can redraw on resize
let current = null;   // the stroke being drawn right now

// --- outline -> canvas path ----------------------------------------------------
function outlinePath(points) {
  const outline = getStroke(points, { ...STROKE, simulatePressure: false });
  const path = new Path2D();
  if (outline.length < 4) {
    outline.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    return path;
  }
  const avg = (a, b) => (a + b) / 2;
  let [a, b, c] = outline;
  path.moveTo(a[0], a[1]);
  path.quadraticCurveTo(b[0], b[1], avg(b[0], c[0]), avg(b[1], c[1]));
  for (let i = 2; i < outline.length - 1; i++) {
    a = outline[i];
    b = outline[i + 1];
    path.quadraticCurveTo(a[0], a[1], avg(a[0], b[0]), avg(a[1], b[1]));
  }
  path.closePath();
  return path;
}

function paint(points) {
  ctx.fillStyle = INK;
  ctx.fill(outlinePath(points));
}

function redraw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  strokes.forEach(paint);
  if (current) paint(current);
}

// --- sizing: cover the whole page, measured from the content -------------------
function size() {
  const foot = document.querySelector('.foot');
  const w = document.documentElement.clientWidth;
  const h = Math.ceil(Math.max(foot.getBoundingClientRect().bottom + window.scrollY, window.innerHeight));
  const nextDpr = window.devicePixelRatio || 1;
  if (canvas.width === Math.round(w * nextDpr) && canvas.height === Math.round(h * nextDpr)) return;
  dpr = nextDpr;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  redraw();
}

// --- input ---------------------------------------------------------------------
// a pen reports real pressure; mouse and others draw at an even 0.5
const pt = (e) => [e.pageX, e.pageY, e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5];

canvas.addEventListener('pointerdown', (e) => {
  // touch scrolls the page as usual; mouse and pen draw
  if (e.pointerType === 'touch' || e.button !== 0) return;
  e.preventDefault();
  try { canvas.setPointerCapture(e.pointerId); } catch { /* not a live pointer */ }
  current = [pt(e)];
  if (!clearBtn.classList.contains('has-ink')) { clearBtn.classList.add('has-ink'); clearBtn.disabled = false; }
  redraw();
});

canvas.addEventListener('pointermove', (e) => {
  if (!current) return;
  const coalesced = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  const events = coalesced.length ? coalesced : [e];
  events.forEach((ev) => current.push(pt(ev)));
  redraw();
});

function finish() {
  if (!current) return;
  strokes.push(current);
  current = null;
  redraw();
}
canvas.addEventListener('pointerup', finish);
canvas.addEventListener('pointercancel', finish);

clearBtn.addEventListener('click', () => {
  strokes.length = 0;
  current = null;
  redraw();
  clearBtn.classList.remove('has-ink');
  clearBtn.disabled = true;
});

size();
window.addEventListener('resize', size);
new ResizeObserver(size).observe(document.body);
