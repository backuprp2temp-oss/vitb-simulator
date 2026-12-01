import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Every texture in the simulator is drawn on a canvas at boot. No image
// downloads, no asset licensing, and the whole thing works offline.
// ---------------------------------------------------------------------------

const cache = new Map();

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTexture(c, rx = 1, ry = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function repeatTexture(source, x, y) {
  const t = source.clone();
  t.needsUpdate = true;
  t.repeat.set(x, y);
  return t;
}

function noise(ctx, w, h, count, colors, alpha = 0.25, size = 2) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[(Math.random() * colors.length) | 0];
    ctx.globalAlpha = alpha * (0.4 + Math.random() * 0.6);
    const s = size * (0.4 + Math.random() * 1.2);
    ctx.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
  ctx.globalAlpha = 1;
}

// --- ground -----------------------------------------------------------------

export function grassTexture() {
  if (cache.has('grass')) return cache.get('grass');
  const c = canvas(1024, 1024);
  const x = c.getContext('2d');
  const r = rng(7);
  x.fillStyle = '#4f7c3f';
  x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 700; i++) {
    const g = 90 + r() * 45;
    x.fillStyle = `rgba(${38 + r() * 30},${g},${38 + r() * 26},0.30)`;
    x.beginPath();
    x.ellipse(r() * 1024, r() * 1024, 18 + r() * 70, 12 + r() * 50, r() * 3.14, 0, 6.29);
    x.fill();
  }
  for (let i = 0; i < 14000; i++) {
    const v = 55 + r() * 70;
    x.fillStyle = `rgba(${30 + r() * 30},${v + 25},${34 + r() * 20},${0.25 + r() * 0.45})`;
    x.fillRect(r() * 1024, r() * 1024, 1 + r() * 2, 2 + r() * 4);
  }
  const t = makeTexture(c, 60, 60);
  cache.set('grass', t);
  return t;
}

export function dryGrassTexture() {
  if (cache.has('drygrass')) return cache.get('drygrass');
  const c = canvas(512, 512);
  const x = c.getContext('2d');
  const r = rng(11);
  x.fillStyle = '#7d8a4c';
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) {
    x.fillStyle = `rgba(${100 + r() * 60},${110 + r() * 50},${50 + r() * 40},${0.2 + r() * 0.4})`;
    x.fillRect(r() * 512, r() * 512, 1, 3 + r() * 4);
  }
  const t = makeTexture(c, 20, 20);
  cache.set('drygrass', t);
  return t;
}

export function asphaltTexture(dashed = false) {
  const key = `asphalt-${dashed}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(256, 512);
  const x = c.getContext('2d');
  const r = rng(21);
  x.fillStyle = '#343a44';
  x.fillRect(0, 0, 256, 512);
  noise(x, 256, 512, 5000, ['#22262e', '#4a515c', '#565d68', '#2b3038'], 0.4, 2);
  // faint tyre tracks
  x.fillStyle = 'rgba(20,23,28,0.25)';
  x.fillRect(48, 0, 26, 512);
  x.fillRect(182, 0, 26, 512);
  if (dashed) {
    x.fillStyle = 'rgba(232,226,200,0.78)';
    for (let y = 0; y < 512; y += 64) x.fillRect(124, y + 10, 8, 34);
  }
  const t = makeTexture(c);
  cache.set(key, t);
  return t;
}

export function pavementTexture() {
  if (cache.has('pave')) return cache.get('pave');
  const c = canvas(256, 256);
  const x = c.getContext('2d');
  const r = rng(31);
  x.fillStyle = '#b9b4a8';
  x.fillRect(0, 0, 256, 256);
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const v = 170 + r() * 30;
      x.fillStyle = `rgb(${v},${v - 4},${v - 12})`;
      x.fillRect(gx * 64 + 2, gy * 64 + 2, 60, 60);
    }
  }
  x.strokeStyle = 'rgba(90,86,78,0.35)';
  x.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke();
    x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke();
  }
  noise(x, 256, 256, 1200, ['#8e8a80', '#d4cfc2', '#a8a397'], 0.3, 2);
  const t = makeTexture(c);
  cache.set('pave', t);
  return t;
}

export function plazaTexture() {
  if (cache.has('plaza')) return cache.get('plaza');
  const c = canvas(512, 512);
  const x = c.getContext('2d');
  const r = rng(41);
  x.fillStyle = '#c9c2b2';
  x.fillRect(0, 0, 512, 512);
  for (let gy = 0; gy < 8; gy++) {
    for (let gx = 0; gx < 8; gx++) {
      const v = 190 + r() * 26;
      x.fillStyle = `rgb(${v},${v - 6},${v - 18})`;
      x.fillRect(gx * 64 + 3, gy * 64 + 3, 58, 58);
    }
  }
  noise(x, 512, 512, 1800, ['#a9a292', '#e2dccd'], 0.25, 2);
  const t = makeTexture(c, 1, 1);
  cache.set('plaza', t);
  return t;
}

export function pathTexture() {
  if (cache.has('path')) return cache.get('path');
  const c = canvas(256, 256);
  const x = c.getContext('2d');
  const r = rng(51);
  x.fillStyle = '#c2a98a';
  x.fillRect(0, 0, 256, 256);
  noise(x, 256, 256, 3500, ['#a98e6d', '#d8c1a2', '#b79c7b', '#e3d0b4'], 0.35, 2);
  const t = makeTexture(c);
  cache.set('path', t);
  return t;
}

export function fieldTexture() {
  if (cache.has('field')) return cache.get('field');
  const c = canvas(1024, 680);
  const x = c.getContext('2d');
  const r = rng(61);
  // mown stripes
  for (let i = 0; i < 14; i++) {
    x.fillStyle = i % 2 ? '#3f7a3c' : '#478843';
    x.fillRect((i * 1024) / 14, 0, 1024 / 14 + 1, 680);
  }
  noise(x, 1024, 680, 9000, ['#2f6130', '#5a9c51', '#356d35'], 0.25, 2);
  x.strokeStyle = 'rgba(245,245,240,0.85)';
  x.lineWidth = 4;
  x.strokeRect(50, 50, 924, 580);
  x.beginPath(); x.moveTo(512, 50); x.lineTo(512, 630); x.stroke();
  x.beginPath(); x.arc(512, 340, 82, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.arc(512, 340, 5, 0, Math.PI * 2); x.fillStyle = '#f5f5f0'; x.fill();
  // penalty boxes
  x.strokeRect(50, 190, 120, 300);
  x.strokeRect(854, 190, 120, 300);
  x.strokeRect(50, 265, 46, 150);
  x.strokeRect(928, 265, 46, 150);
  // cricket pitch
  x.fillStyle = 'rgba(196,176,132,0.95)';
  x.fillRect(472, 270, 80, 140);
  x.strokeStyle = 'rgba(255,255,255,0.8)';
  x.lineWidth = 2;
  x.strokeRect(472, 270, 80, 140);
  x.fillStyle = 'rgba(255,255,255,0.85)';
  x.fillRect(486, 268, 4, 10); x.fillRect(502, 268, 4, 10); x.fillRect(518, 268, 4, 10);
  x.fillRect(486, 402, 4, 10); x.fillRect(502, 402, 4, 10); x.fillRect(518, 402, 4, 10);
  // pitch mowing dots
  const t = makeTexture(c, 1, 1);
  cache.set('field', t);
  return t;
}

export function courtTexture() {
  if (cache.has('court')) return cache.get('court');
  const c = canvas(512, 288);
  const x = c.getContext('2d');
  const r = rng(71);
  x.fillStyle = '#2f7d78';
  x.fillRect(0, 0, 512, 288);
  x.fillStyle = '#3b8f88';
  x.fillRect(10, 10, 492, 268);
  noise(x, 512, 288, 2500, ['#276b67', '#4aa39a', '#2d7a74'], 0.22, 2);
  x.strokeStyle = 'rgba(255,255,255,0.9)';
  x.lineWidth = 4;
  x.strokeRect(14, 14, 484, 260);
  x.beginPath(); x.moveTo(256, 14); x.lineTo(256, 274); x.stroke();
  x.beginPath(); x.arc(256, 144, 44, 0, Math.PI * 2); x.stroke();
  // three point arcs
  x.beginPath(); x.arc(20, 144, 108, -Math.PI / 2, Math.PI / 2); x.stroke();
  x.beginPath(); x.arc(492, 144, 108, Math.PI / 2, -Math.PI / 2); x.stroke();
  // keys
  x.strokeRect(14, 88, 92, 112);
  x.strokeRect(406, 88, 92, 112);
  x.fillStyle = 'rgba(255,255,255,0.9)';
  x.beginPath(); x.arc(256, 144, 6, 0, 6.29); x.fill();
  const t = makeTexture(c);
  cache.set('court', t);
  return t;
}

// --- buildings --------------------------------------------------------------

const WALLS = {
  academic: '#e9e3d6',
  library: '#f0ece2',
  glass: '#c9dde8',
  workshop: '#bdb9af',
  hostel: '#dde3ea',
  auditorium: '#d8d0bf',
  sports: '#dbe7e8',
  shop: '#e6e7ea',
};

export function facadeTextures({ style = 'academic', accent = '#2f6fd0', floors = 4, seed = 1 }) {
  const key = `facade-${style}-${accent}-${floors}-${seed}`;
  if (cache.has(key)) return cache.get(key);

  const W = 512;
  const H = 512;
  const c = canvas(W, H);
  const x = c.getContext('2d');
  const e = canvas(W, H);
  const ex = e.getContext('2d');
  const r = rng(seed * 977 + floors);

  const wall = WALLS[style] || WALLS.academic;
  x.fillStyle = wall;
  x.fillRect(0, 0, W, H);
  ex.fillStyle = '#000000';
  ex.fillRect(0, 0, W, H);

  // subtle wall texture
  noise(x, W, H, 2600, ['#ffffff', '#b9b3a5', '#d8d2c4'], 0.12, 3);

  const cols = style === 'glass' ? 4 : style === 'hostel' ? 5 : 5;
  const rows = Math.max(2, floors);
  const mx = style === 'glass' ? 10 : 22;
  const my = 16;
  const gapX = style === 'glass' ? 12 : 16;
  const gapY = 12;
  const cw = (W - mx * 2 - gapX * (cols - 1)) / cols;
  const ch = (H - my * 2 - gapY * (rows - 1)) / rows;

  // floor bands
  for (let ry = 0; ry < rows; ry++) {
    const y0 = my + ry * (ch + gapY);
    x.fillStyle = 'rgba(255,255,255,0.16)';
    x.fillRect(0, y0 + ch + gapY / 2 - 1, W, 2);
  }

  // accent band on hostels / lower edge on others
  if (style === 'hostel') {
    x.fillStyle = accent;
    x.globalAlpha = 0.9;
    x.fillRect(0, H - 26, W, 8);
    for (let ry = 0; ry < rows; ry += 2) {
      x.fillRect(0, my + ry * (ch + gapY) - 5, W, 4);
    }
    x.globalAlpha = 1;
  } else if (style === 'academic' || style === 'library') {
    x.fillStyle = accent;
    x.globalAlpha = 0.85;
    x.fillRect(0, H - 18, W, 5);
    x.globalAlpha = 1;
  }

  for (let ry = 0; ry < rows; ry++) {
    for (let cx = 0; cx < cols; cx++) {
      const wx = mx + cx * (cw + gapX);
      const wy = my + ry * (ch + gapY);
      const lit = r() < (style === 'glass' ? 0.72 : 0.6);

      // frame
      x.fillStyle = 'rgba(52,60,70,0.85)';
      x.fillRect(wx - 2, wy - 2, cw + 4, ch + 4);

      // glass gradient
      const g = x.createLinearGradient(wx, wy, wx + cw, wy + ch);
      if (style === 'glass') {
        g.addColorStop(0, '#7fb3cc');
        g.addColorStop(0.5, '#a9d2e2');
        g.addColorStop(1, '#5f93ad');
      } else {
        g.addColorStop(0, '#33506f');
        g.addColorStop(0.45, '#5b7f9f');
        g.addColorStop(0.55, '#456883');
        g.addColorStop(1, '#2a425a');
      }
      x.fillStyle = g;
      x.fillRect(wx, wy, cw, ch);

      // reflection streak
      x.fillStyle = 'rgba(255,255,255,0.14)';
      x.beginPath();
      x.moveTo(wx + cw * 0.1, wy + ch);
      x.lineTo(wx + cw * 0.45, wy);
      x.lineTo(wx + cw * 0.62, wy);
      x.lineTo(wx + cw * 0.27, wy + ch);
      x.closePath();
      x.fill();

      // mullion
      x.fillStyle = 'rgba(230,235,240,0.5)';
      x.fillRect(wx + cw / 2 - 1, wy, 2, ch);
      if (style === 'glass') {
        x.fillStyle = 'rgba(255,255,255,0.5)';
        x.fillRect(wx, wy + ch * 0.5 - 1, cw, 2);
      }

      // emissive window
      if (lit) {
        const warm = style === 'glass' ? '#d6ecff' : '#ffd79a';
        ex.fillStyle = warm;
        ex.globalAlpha = 0.55 + r() * 0.4;
        ex.fillRect(wx, wy, cw, ch);
        ex.globalAlpha = 1;
      }
    }
  }

  // ground-floor entrance band
  if (style !== 'glass' && style !== 'hostel') {
    x.fillStyle = 'rgba(30,40,52,0.28)';
    x.fillRect(0, H - 8, W, 8);
  }

  const map = makeTexture(c);
  const emissive = makeTexture(e);
  const out = { map, emissive };
  cache.set(key, out);
  return out;
}

export function roofTexture() {
  if (cache.has('roof')) return cache.get('roof');
  const c = canvas(256, 256);
  const x = c.getContext('2d');
  const r = rng(81);
  x.fillStyle = '#9a978f';
  x.fillRect(0, 0, 256, 256);
  noise(x, 256, 256, 4000, ['#807d75', '#b3b0a7', '#8c8981', '#c4c1b8'], 0.35, 2);
  x.strokeStyle = 'rgba(70,68,62,0.25)';
  x.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke();
    x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke();
  }
  const t = makeTexture(c);
  cache.set('roof', t);
  return t;
}

export function containerTexture(color = '#e0702a') {
  const key = `container-${color}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(256, 256);
  const x = c.getContext('2d');
  const r = rng(91);
  x.fillStyle = color;
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 16) {
    x.fillStyle = 'rgba(0,0,0,0.16)';
    x.fillRect(i, 0, 6, 256);
    x.fillStyle = 'rgba(255,255,255,0.12)';
    x.fillRect(i + 8, 0, 3, 256);
  }
  x.fillStyle = 'rgba(0,0,0,0.18)';
  x.fillRect(0, 0, 256, 12);
  x.fillRect(0, 244, 256, 12);
  for (let i = 0; i < 40; i++) {
    x.fillStyle = `rgba(90,55,30,${0.08 + r() * 0.18})`;
    x.fillRect(r() * 256, r() * 256, 2 + r() * 9, 1 + r() * 5);
  }
  const t = makeTexture(c);
  cache.set(key, t);
  return t;
}

// --- nature / water ---------------------------------------------------------

export function waterTexture() {
  if (cache.has('water')) return cache.get('water');
  const c = canvas(512, 512);
  const x = c.getContext('2d');
  const r = rng(101);
  const g = x.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, '#1f4f5c');
  g.addColorStop(0.5, '#2c6b76');
  g.addColorStop(1, '#1b4552');
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 120; i++) {
    x.strokeStyle = `rgba(${150 + r() * 60},${200 + r() * 40},${210 + r() * 30},${0.05 + r() * 0.16})`;
    x.lineWidth = 1 + r() * 2.5;
    x.beginPath();
    const y = r() * 512;
    x.moveTo(r() * 512, y);
    x.bezierCurveTo(r() * 512, y - 8, r() * 512, y + 8, r() * 512, y);
    x.stroke();
  }
  const t = makeTexture(c, 2, 2);
  cache.set('water', t);
  return t;
}

export function cloudTexture() {
  if (cache.has('cloud')) return cache.get('cloud');
  const c = canvas(256, 128);
  const x = c.getContext('2d');
  const r = rng(111);
  x.clearRect(0, 0, 256, 128);
  for (let i = 0; i < 22; i++) {
    const cx = 40 + r() * 176;
    const cy = 55 + r() * 38;
    const rad = 18 + r() * 34;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx, cy, rad, 0, 6.29);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set('cloud', t);
  return t;
}

// --- signage / UI -----------------------------------------------------------

export function signTexture(title = 'VIT BHOPAL', sub = 'UNIVERSITY') {
  const key = `sign-${title}-${sub}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(1024, 256);
  const x = c.getContext('2d');
  x.fillStyle = '#0a2a5e';
  x.fillRect(0, 0, 1024, 256);
  const g = x.createLinearGradient(0, 0, 1024, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.05)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0.02)');
  x.fillStyle = g;
  x.fillRect(0, 0, 1024, 256);
  x.strokeStyle = 'rgba(255,255,255,0.35)';
  x.lineWidth = 3;
  x.strokeRect(14, 14, 996, 228);
  x.fillStyle = '#ffffff';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '300 92px "Segoe UI", Inter, system-ui, sans-serif';
  x.fillText(title, 512, 112);
  x.fillStyle = 'rgba(255,255,255,0.72)';
  x.font = '400 30px "Segoe UI", Inter, system-ui, sans-serif';
  x.fillText(sub, 512, 190);
  x.fillStyle = '#ffb020';
  x.fillRect(392, 146, 240, 4);
  const t = makeTexture(c);
  cache.set(key, t);
  return t;
}

export function labelTexture(name, sub = '') {
  const key = `label-${name}-${sub}`;
  if (cache.has(key)) return cache.get(key);
  const pad = 34;
  const c = canvas(512, 128);
  const x = c.getContext('2d');
  const text = name.toUpperCase();
  x.font = '600 40px "Segoe UI", Inter, system-ui, sans-serif';
  const w = Math.min(500, x.measureText(text).width + pad * 2);
  const bx = (512 - w) / 2;
  x.fillStyle = 'rgba(7,13,26,0.78)';
  x.beginPath();
  x.roundRect(bx, 20, w, 66, 16);
  x.fill();
  x.strokeStyle = 'rgba(120,180,255,0.55)';
  x.lineWidth = 2;
  x.stroke();
  x.fillStyle = '#eaf2ff';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '600 34px "Segoe UI", Inter, system-ui, sans-serif';
  x.fillText(text, 256, 53, w - 30);
  if (sub) {
    x.fillStyle = 'rgba(160,195,255,0.9)';
    x.font = '500 22px "Segoe UI", Inter, system-ui, sans-serif';
    x.fillText(sub.toUpperCase(), 256, 104);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}

export function billboardTexture() {
  if (cache.has('billboard')) return cache.get('billboard');
  const c = canvas(512, 256);
  const x = c.getContext('2d');
  x.fillStyle = '#0b1c3d';
  x.fillRect(0, 0, 512, 256);
  x.strokeStyle = '#2f6fd0';
  x.lineWidth = 6;
  x.strokeRect(8, 8, 496, 240);
  x.fillStyle = '#ffb020';
  x.font = '700 64px "Segoe UI", Inter, system-ui, sans-serif';
  x.textAlign = 'center';
  x.fillText('AdVITya', 256, 108);
  x.fillStyle = '#eaf2ff';
  x.font = '400 26px "Segoe UI", Inter, system-ui, sans-serif';
  x.fillText('SPORTS · TECH · CULTURE', 256, 158);
  x.fillStyle = 'rgba(160,195,255,0.75)';
  x.font = '400 20px "Segoe UI", Inter, system-ui, sans-serif';
  x.fillText('VIT BHOPAL', 256, 204);
  const t = makeTexture(c);
  cache.set('billboard', t);
  return t;
}
