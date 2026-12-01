import {
  BOUNDS, PONDS, POND_LOOP, ROADS, PATHS, ALL_LANDMARKS, BUILDINGS, CAMPUS_POLY, GATE, PITCHES,
} from './config.js';

// ---------------------------------------------------------------------------
// The minimap and the full-screen map are drawn from the same campus data.
// ---------------------------------------------------------------------------

const CAT = {
  academic: '#4f8ef7',
  residential: '#e0a458',
  sports: '#3ecf9a',
  amenity: '#b07cff',
  food: '#ff9f43',
  gate: '#66d9ff',
  nature: '#3f9e6a',
};

function transform(canvas, bounds = BOUNDS) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const pad = Math.max(6, Math.min(w, h) * 0.035);
  const s = Math.min((w - pad * 2) / (bounds.maxX - bounds.minX), (h - pad * 2) / (bounds.maxZ - bounds.minZ));
  const ox = (w - (bounds.maxX - bounds.minX) * s) / 2;
  const oy = (h - (bounds.maxZ - bounds.minZ) * s) / 2;
  return { w, h, pad, s, ox, oy };
}

function wx(x, t) { return t.ox + (x - BOUNDS.minX) * t.s; }
function wz(z, t) { return t.oy + (z - BOUNDS.minZ) * t.s; }

export function mapToWorld(canvas, clientX, clientY) {
  const t = transform(canvas);
  const rect = canvas.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  return {
    x: BOUNDS.minX + (x - t.ox) / t.s,
    z: BOUNDS.minZ + (y - t.oy) / t.s,
  };
}

export function drawMap(canvas, player, opts = {}) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const t = transform(canvas);
  const labels = !!opts.labels;

  const polyPath = (pts) => {
    ctx.beginPath();
    pts.forEach((p, i) => {
      const x = wx(p[0], t);
      const y = wz(p[1], t);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
  };

  // background / campus plate
  ctx.fillStyle = opts.dark ? 'rgba(6,11,22,0.96)' : 'rgba(8,15,28,0.92)';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#0d1a2c';
  ctx.beginPath();
  ctx.roundRect(wx(BOUNDS.minX, t), wz(BOUNDS.minZ, t), (BOUNDS.maxX - BOUNDS.minX) * t.s, (BOUNDS.maxZ - BOUNDS.minZ) * t.s, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,170,255,0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // campus boundary
  if (CAMPUS_POLY.length > 2) {
    polyPath(CAMPUS_POLY);
    ctx.fillStyle = 'rgba(30,52,82,0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,190,255,0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // roads
  for (const r of ROADS) {
    ctx.strokeStyle = r.main ? '#38527a' : '#2b3d5b';
    ctx.lineWidth = Math.max(1.2, r.w * t.s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(wx(r.a[0], t), wz(r.a[1], t));
    ctx.lineTo(wx(r.b[0], t), wz(r.b[1], t));
    ctx.stroke();
  }
  for (const p of PATHS) {
    ctx.strokeStyle = 'rgba(130,120,95,0.55)';
    ctx.lineWidth = Math.max(0.8, p.w * t.s);
    ctx.beginPath();
    ctx.moveTo(wx(p.a[0], t), wz(p.a[1], t));
    ctx.lineTo(wx(p.b[0], t), wz(p.b[1], t));
    ctx.stroke();
  }

  // ponds
  for (const pond of PONDS) {
    polyPath(pond.pts);
    ctx.fillStyle = '#2a6f8a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,220,240,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // walking loop around the pond
  if (POND_LOOP.length > 2) {
    ctx.strokeStyle = 'rgba(170, 200, 220, 0.32)';
    ctx.lineWidth = Math.max(1, 1.4 * t.s);
    ctx.setLineDash([3, 3]);
    polyPath(POND_LOOP);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // sports grounds
  for (const p of PITCHES) {
    if (!p.pts) continue;
    polyPath(p.pts);
    ctx.fillStyle = 'rgba(62,140,92,0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(180,230,200,0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // main gate marker
  ctx.strokeStyle = '#66d9ff';
  ctx.lineWidth = Math.max(1.6, 3 * t.s);
  const gx = Math.cos(GATE.rot);
  const gz = -Math.sin(GATE.rot);
  ctx.beginPath();
  ctx.moveTo(wx(GATE.x - gx * 18, t), wz(GATE.z - gz * 18, t));
  ctx.lineTo(wx(GATE.x + gx * 18, t), wz(GATE.z + gz * 18, t));
  ctx.stroke();

  // buildings
  for (const b of BUILDINGS) {
    ctx.fillStyle = CAT[b.category] || '#7c8ba1';
    ctx.globalAlpha = 0.92;
    if (b.poly && b.poly.length > 2) {
      polyPath(b.poly);
      ctx.fill();
      if (t.s > 0.45) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(4,10,20,0.7)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    } else {
      const bw = Math.max(2, b.w * t.s);
      const bh = Math.max(2, b.d * t.s);
      ctx.save();
      ctx.translate(wx(b.x, t), wz(b.z, t));
      ctx.rotate(-(b.rot || 0));
      ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      if (t.s > 0.45) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(4,10,20,0.7)';
        ctx.lineWidth = 1;
        ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (labels && t.s > 0.55 && b.w * t.s > 26) {
      ctx.fillStyle = 'rgba(4,10,20,0.85)';
      ctx.font = `600 ${Math.max(8, Math.min(11, t.s * 10))}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const short = b.short.length > 12 ? b.short.slice(0, 12) : b.short;
      ctx.fillText(short, wx(b.x, t), wz(b.z, t));
    }
  }

  // extra landmark dots
  for (const l of ALL_LANDMARKS) {
    if (l.w) continue;
    const x = wx(l.x, t);
    const y = wz(l.z, t);
    ctx.fillStyle = CAT[l.category] || '#8fa3bd';
    ctx.beginPath();
    ctx.arc(x, y, labels ? 3 : 1.8, 0, 6.29);
    ctx.fill();
    if (labels && t.s > 0.6) {
      ctx.fillStyle = 'rgba(220,235,255,0.9)';
      ctx.font = '500 9px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(l.short, x, y - 7);
    }
  }

  // player
  const px = wx(player.x, t);
  const py = wz(player.z, t);
  const dirX = Math.sin(player.yaw);
  const dirZ = Math.cos(player.yaw);
  const R = labels ? 9 : 6.5;

  ctx.fillStyle = 'rgba(120,190,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(px, py);
  const spread = 0.55;
  for (const a of [-spread, spread]) {
    const ang = player.yaw + a;
    ctx.lineTo(px + Math.sin(ang) * 34, py + Math.cos(ang) * 34);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(px + dirX * R, py + dirZ * R);
  ctx.lineTo(px - dirX * R * 0.55 + Math.cos(player.yaw) * R * 0.5, py - dirZ * R * 0.55 - Math.sin(player.yaw) * R * 0.5);
  ctx.lineTo(px - dirX * R * 0.55 - Math.cos(player.yaw) * R * 0.5, py - dirZ * R * 0.55 + Math.sin(player.yaw) * R * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,130,255,0.9)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // north
  const nx = wx(BOUNDS.minX, t) + 10;
  const ny = wz(BOUNDS.minZ, t) + 8;
  ctx.fillStyle = 'rgba(200,220,255,0.8)';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('N', nx, ny + 8);
  ctx.strokeStyle = 'rgba(200,220,255,0.55)';
  ctx.beginPath();
  ctx.moveTo(nx + 3, ny + 14);
  ctx.lineTo(nx + 3, ny + 27);
  ctx.lineTo(nx, ny + 22);
  ctx.moveTo(nx + 3, ny + 27);
  ctx.lineTo(nx + 6, ny + 22);
  ctx.stroke();

  // scale bar (100 m) inside the bottom-right of the campus plate
  const bar = 100 * t.s;
  const bx = wx(BOUNDS.maxX, t) - 12;
  const by = wz(BOUNDS.maxZ, t) - 12;
  ctx.fillStyle = 'rgba(220,235,255,0.75)';
  ctx.fillRect(bx - bar, by, bar, 2);
  ctx.fillRect(bx - bar, by - 3, 1, 6);
  ctx.fillRect(bx, by - 3, 1, 6);
  ctx.font = '500 9px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('100 m', bx, by - 6);
}
