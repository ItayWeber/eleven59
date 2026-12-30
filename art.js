'use strict';
// Background: brush strokes paint themselves on once at launch. After that, only finishing a task swaps one stroke for a new one.
const Art = (() => {
  const COLORS = ['#1F9E93', '#5AA6F2', '#4766E0', '#7FDCCB', '#0F6F8C', '#8CCBF5'], KEEP = 4, IN = 1150, OUT = 1300;
  // The curved stroke is revealed along its own path; points are in the picture's pixels.
  const SPINE = [[545, 95], [400, 55], [235, 95], [165, 210], [215, 350], [95, 440], [230, 540], [430, 510], [640, 390], [830, 250], [1010, 270], [1100, 420], [1150, 640]];
  let sprites = [], cache = new Map(), items = [], raf = 0, moving = true, lastC = -1, lastK = -1, ready = false;
  const el = () => document.getElementById('art'), hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), still = () => !moving || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, clamp = t => Math.min(Math.max(t, 0), 1);
  function tinted(k, c) {
    const key = k + '|' + c; if (cache.has(key)) return cache.get(key);
    const src = sprites[k], d = new ImageData(new Uint8ClampedArray(src.data), src.width, src.height), p = d.data, base = hex(COLORS[c]), dk = mix(base, [6, 22, 40], .48), lt = mix(base, [255, 255, 255], .62), ramp = [];
    for (let i = 0; i < 256; i++) { const t = i / 255; ramp.push(t < .5 ? mix(dk, base, t * 2) : mix(base, lt, t * 2 - 1)); }
    for (let i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; const q = ramp[p[i]]; p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; }
    const o = new OffscreenCanvas(d.width, d.height); o.getContext('2d').putImageData(d, 0, 0); cache.set(key, o); return o;
  }
  const size = o => { const c = el(), u = clamp((Math.sqrt(c.clientWidth * c.clientHeight) / 900 - .8) / .5) * .45 + .85, im = sprites[o.k], w = im.width * .56 * o.s * u; return [w, w * im.height / im.width]; };
  function pick() {
    const c = el(), W = c.clientWidth, H = c.clientHeight, m = c.getBoundingClientRect(), walls = [...document.querySelectorAll('.pn,.head h1')].map(n => n.getBoundingClientRect()), keep = [...document.querySelectorAll('.head h1,.head + .row')].map(n => { const q = document.createRange(); q.selectNodeContents(n); return q.getBoundingClientRect(); }), live = items.filter(o => !o.out); keep.push({ left: m.left + W * .4, right: m.right - W * .06, top: m.top, bottom: m.top + 130 }); let best, top = -1e9;
    for (let i = 0; i < 160; i++) {
      const o = { x: Math.random(), y: .03 + Math.random() * .97, a: Math.random() * 360, s: .6 + Math.random() * .4, k: Math.floor(Math.random() * 3) }, [w, h] = size(o), r = o.a * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r); let seen = 0, hit = 0;
      for (let j = -5; j <= 5; j++) for (let k = -2; k <= 2; k++) { const x = o.x * W + cs * w * j / 10 - sn * h * k / 4 + m.left, y = o.y * H + sn * w * j / 10 + cs * h * k / 4 + m.top; if (keep.some(b => x > b.left - 26 && x < b.right + 26 && y > b.top - 26 && y < b.bottom + 26)) hit++; }
      for (let j = -3; j <= 3; j++) { const x = o.x * W + Math.cos(r) * w * j / 7, y = o.y * H + Math.sin(r) * w * j / 7; if (x > 0 && y > 0 && x < W && y < H && !walls.some(b => x + m.left > b.left && x + m.left < b.right && y + m.top > b.top && y + m.top < b.bottom)) seen++; }
      let sc = seen / 7 * .75 + Math.random() * .12 - (o.k === lastK ? .2 : 0) - hit * .4; for (const q of live) { sc -= Math.max(0, .55 - Math.hypot((q.x - o.x) * W / H, q.y - o.y)) * 1.5; if (Math.abs((q.a - o.a + 540) % 180 - 90) > 65) sc -= .05; }
      if (sc > top) { top = sc; best = o; }
    }
    const used = live.map(q => q.c), free = COLORS.map((_, i) => i).filter(i => i !== lastC && !used.includes(i)); best.c = free[Math.floor(Math.random() * free.length)] ?? 0; lastC = best.c; lastK = best.k; return best;
  }
  function add(t, delay = 0) {
    const o = pick(); o.t0 = t + delay; o.jit = Array.from({ length: 36 }, () => Math.random()); items.push(o);
    if (Math.random() < .55) { const [w] = size(o), c = el(), r = o.a * Math.PI / 180, d = o.k === 2 ? .3 : .52; if (o.y > .3) o.drops = { k: 3, c: o.c, a: o.a + (o.k === 2 ? 45 : 0), s: .5 + Math.random() * .25, x: o.x + Math.cos(r) * w * d / c.clientWidth, y: o.y + Math.sin(r) * w * d / c.clientHeight, jit: o.jit }; }
  }
  function mask(g, o, w, h, from, to) {
    if (o.k === 2) {
      const f = w / sprites[2].width, L = []; let n = 0; for (let i = 1; i < SPINE.length; i++) { const l = Math.hypot(SPINE[i][0] - SPINE[i - 1][0], SPINE[i][1] - SPINE[i - 1][1]); L.push(l); n += l; }
      const at = t => { let d = t * n; for (let i = 0; i < L.length; i++) { if (d <= L[i] || i === L.length - 1) return SPINE[i].map((v, j) => (v + (SPINE[i + 1][j] - v) * Math.min(d / L[i], 1)) * f); d -= L[i]; } };
      g.lineWidth = 400 * f; g.lineCap = g.lineJoin = 'round'; if (from <= 0 && to >= 1) { g.fillRect(0, 0, w, h); return; } g.lineCap = 'butt'; g.beginPath(); for (let i = 0; i <= 44; i++) g.lineTo(...at(from + (to - from) * i / 44)); g.stroke(); return;
    }
    const N = o.jit.length; for (let i = 0; i < N; i++) { const j = o.jit[i], x0 = from <= 0 ? 0 : w * (from * 1.25 - j * .25), x1 = to >= 1 ? w : w * (to * 1.25 - j * .25); if (x1 > x0) g.fillRect(x0, h * i / N - .5, x1 - x0, h / N + 1); }
  }
  function one(g, o, W, H, d, from, to) {
    if (to <= 0 || from >= 1) return; const im = tinted(o.k, o.c), [w, h] = size(o);
    g.save(); g.translate(o.x * W, o.y * H); g.rotate(o.a * Math.PI / 180);
    if (from <= 0 && to >= 1) g.drawImage(im, -w / 2, -h / 2, w, h);
    else { const b = o.buf && o.buf.width === Math.ceil(w * d) ? o.buf : (o.buf = new OffscreenCanvas(Math.ceil(w * d), Math.ceil(h * d))), q = b.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, b.width, b.height); q.scale(d, d); q.imageSmoothingQuality = 'high'; mask(q, o, w, h, from, to); q.globalCompositeOperation = 'source-in'; q.drawImage(im, 0, 0, w, h); g.drawImage(b, -w / 2, -h / 2, w, h); }
    g.restore();
  }
  function frame(t) {
    const c = el(), W = c.clientWidth, H = c.clientHeight, d = Math.min(devicePixelRatio || 1, 2); if (!ready || !W || !H) return false;
    if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    if (!items.length) for (let i = 0; i < KEEP; i++) add(still() ? t - 1e5 : t, still() ? 0 : i * 300);
    if (still()) items = items.filter(o => !o.out);
    items = items.filter(o => !o.out || t < o.out + OUT); let busy = false; const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.imageSmoothingQuality = 'high'; g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--base').trim(); g.fillRect(0, 0, W, H);
    for (const o of items) { const p = still() ? 1 : clamp((t - o.t0) / IN), q = o.out ? clamp((t - o.out) / OUT) : 0; if (p < 1 || o.out) busy = true; one(g, o, W, H, d, ease(q), ease(p)); if (o.drops) { const r = still() ? 1 : clamp((t - o.t0 - IN * .7) / 320); if (r < 1) busy = true; g.globalAlpha = 1 - ease(q); one(g, o.drops, W, H, d, 0, r); g.globalAlpha = 1; } }
    return busy;
  }
  function loop() { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(t => { if (frame(t) && !still()) loop(); }); }
  function swap(t = performance.now()) { if (!ready || still()) return; const old = items.filter(o => !o.out); add(t); if (old.length >= KEEP) old[0].out = t + 200; loop(); }
  async function start(bufs, on) {
    moving = on !== false; sprites = await Promise.all(bufs.map(async b => { const m = await createImageBitmap(new Blob([b], { type: 'image/png' })), c = new OffscreenCanvas(m.width, m.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0); return g.getImageData(0, 0, m.width, m.height); }));
    ready = true; new ResizeObserver(loop).observe(el()); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', loop); document.addEventListener('visibilitychange', loop); loop();
  }
  return { start, swap, live: on => { moving = on; loop(); }, frame, stop: () => { cancelAnimationFrame(raf); moving = true; items = []; } };
})();
