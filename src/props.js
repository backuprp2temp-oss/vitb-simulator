import * as THREE from 'three';
import {
  dryGrassTexture, waterTexture, courtTexture, fieldTexture,
  repeatTexture, billboardTexture, pavementTexture,
} from './textures.js';
import {
  PONDS, ROADS, POND_LOOP, BOUNDS, GATE, GATE_SEGMENT, CAMPUS_POLY, PITCHES,
} from './config.js';

// ---------------------------------------------------------------------------
// Trees, lamps, benches, water, grounds, vehicles, crowds — the things that
// make a flat plan feel like a campus.
// ---------------------------------------------------------------------------

export function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pointInPoly(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i];
    const [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function distToPoly(x, z, pts) {
  let best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, az] = pts[j];
    const [bx, bz] = pts[i];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / len2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d < best) best = d;
  }
  return best;
}

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  let t = ((px - ax) * dx + (pz - az) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t;
  const cz = az + dz * t;
  return Math.hypot(px - cx, pz - cz);
}

export function roadClearance(x, z, pad = 0) {
  for (const r of ROADS) {
    if (segDist(x, z, r.a[0], r.a[1], r.b[0], r.b[1]) < r.w / 2 + pad) return false;
  }
  return true;
}

export function inPond(x, z, pad = 0) {
  for (const p of PONDS) {
    if (pointInPoly(x, z, p.pts)) return true;
    if (distToPoly(x, z, p.pts) < pad) return true;
  }
  return false;
}

export function inRects(x, z, rects, pad = 0) {
  for (const r of rects) {
    if (x > r.minX - pad && x < r.maxX + pad && z > r.minZ - pad && z < r.maxZ + pad) return true;
  }
  return false;
}

// --- trees ------------------------------------------------------------------

export function buildTrees(scene, blockers, extraExclusions = []) {
  const rnd = mulberry(2027);
  const positions = [];

  const insideCampus = (x, z, pad = 0) => (
    x > BOUNDS.minX - pad && x < BOUNDS.maxX + pad
    && z > BOUNDS.minZ - pad && z < BOUNDS.maxZ + pad
  );

  const tryAdd = (x, z, minGap = 7) => {
    if (!insideCampus(x, z, 110)) return;
    if (insideCampus(x, z, 6)) {
      if (inRects(x, z, blockers, 5)) return;
      if (inPond(x, z, 9)) return;
      if (!roadClearance(x, z, 4)) return;
      if (inRects(x, z, extraExclusions, 2)) return;
    }
    for (const p of positions) {
      if (Math.abs(p[0] - x) < minGap && Math.abs(p[1] - z) < minGap) return;
    }
    positions.push([x, z]);
  };

  const W = BOUNDS.maxX - BOUNDS.minX;
  const D = BOUNDS.maxZ - BOUNDS.minZ;

  // inside campus: groves along the roads and buildings rather than a forest
  for (let i = 0; i < 900; i++) {
    tryAdd(BOUNDS.minX + rnd() * W, BOUNDS.minZ + rnd() * D, 9);
  }
  for (let i = 0; i < 200; i++) {
    tryAdd(BOUNDS.minX + rnd() * 150, BOUNDS.minZ + rnd() * D, 8);
  }
  for (let i = 0; i < 150; i++) {
    tryAdd(BOUNDS.minX + rnd() * W, BOUNDS.minZ + rnd() * 120, 8);
  }
  // roadside avenues: evenly spaced trees along the main roads
  for (const r of ROADS) {
    const ax = r.a[0]; const az = r.a[1];
    const dx = r.b[0] - ax; const dz = r.b[1] - az;
    const len = Math.hypot(dx, dz);
    if (len < 24) continue;
    const ux = dx / len; const uz = dz / len;
    const step = r.main ? 17 : 24;
    for (let t = 12; t < len - 8; t += step) {
      for (const side of [-1, 1]) {
        if (rnd() < 0.22) continue;
        const off = r.w / 2 + 6 + rnd() * 3.5;
        tryAdd(ax + ux * t - uz * side * off, az + uz * t + ux * side * off, 5.5);
      }
    }
  }

  // outside the wall, a thick screen of trees
  for (let i = 0; i < 620; i++) {
    const side = i % 4;
    let x, z;
    if (side === 0) { x = BOUNDS.minX - 80 + rnd() * (W + 160); z = BOUNDS.maxZ + 8 + rnd() * 150; }
    else if (side === 1) { x = BOUNDS.minX - 80 + rnd() * (W + 160); z = BOUNDS.minZ - 8 - rnd() * 150; }
    else if (side === 2) { x = BOUNDS.minX - 8 - rnd() * 150; z = BOUNDS.minZ + rnd() * D; }
    else { x = BOUNDS.maxX + 8 + rnd() * 150; z = BOUNDS.minZ + rnd() * D; }
    if (!inPond(x, z, 4)) positions.push([x, z]);
  }

  const count = positions.length;
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.4, 1, 6);
  trunkGeo.translate(0, 0.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4630, roughness: 1 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);

  const canopyGeo = new THREE.IcosahedronGeometry(1, 1);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, flatShading: true });
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, count);

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const greens = ['#3f7a34', '#4b8a3a', '#356b30', '#57933f', '#2f5f2b', '#6a9a45'];

  positions.forEach(([x, z], i) => {
    const th = 2.2 + rnd() * 3.2;
    const cs = 1.6 + rnd() * 1.5;
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, rnd() * 6.28, 0);
    dummy.scale.set(1, th, 1);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, th + cs * 0.55, z);
    dummy.rotation.set(rnd() * 0.4, rnd() * 6.28, rnd() * 0.4);
    dummy.scale.set(cs, cs * (0.9 + rnd() * 0.5), cs);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
    col.set(greens[(rnd() * greens.length) | 0]);
    canopies.setColorAt(i, col);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  canopies.castShadow = true;
  canopies.receiveShadow = true;
  scene.add(trunks, canopies);

  // low shrubs near buildings
  const shrubGeo = new THREE.IcosahedronGeometry(1, 1);
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x4a7d3c, roughness: 1, flatShading: true });
  const shrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, 260);
  let si = 0;
  for (let i = 0; i < 900 && si < 260; i++) {
    const b = blockers[(rnd() * blockers.length) | 0];
    if (!b) break;
    const x = b.minX + rnd() * (b.maxX - b.minX);
    const z = b.maxZ + 1.5 + rnd() * 3;
    if (!roadClearance(x, z, 2)) continue;
    dummy.position.set(x, 0.28 + rnd() * 0.16, z);
    dummy.rotation.set(0, rnd() * 6.28, 0);
    const s = 0.34 + rnd() * 0.42;
    dummy.scale.set(s, s * 0.75, s);
    dummy.updateMatrix();
    shrubs.setMatrixAt(si++, dummy.matrix);
  }
  shrubs.count = si;
  shrubs.castShadow = true;
  scene.add(shrubs);

  return { trunks, canopies, shrubs, positions };
}

// --- lamps ------------------------------------------------------------------

export function buildLamps(scene) {
  const rnd = mulberry(404);
  const spots = [];
  for (const r of ROADS) {
    const ax = r.a[0]; const az = r.a[1]; const bx = r.b[0]; const bz = r.b[1];
    const len = Math.hypot(bx - ax, bz - az);
    const dx = (bx - ax) / len;
    const dz = (bz - az) / len;
    const step = r.main ? 30 : 42;
    for (let t = 14; t < len - 8; t += step) {
      const side = (Math.floor(t / step) % 2 ? 1 : -1) * (r.w / 2 + 2.2);
      spots.push([ax + dx * t - dz * side, az + dz * t + dx * side]);
    }
  }
  const poleGeo = new THREE.CylinderGeometry(0.1, 0.15, 5.4, 6);
  poleGeo.translate(0, 2.7, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x33383f, roughness: 0.6, metalness: 0.4 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, spots.length);

  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff2d0, emissive: 0xffc46b, emissiveIntensity: 0,
    roughness: 0.4,
  });
  const headGeo = new THREE.BoxGeometry(1.15, 0.22, 0.5);
  const heads = new THREE.InstancedMesh(headGeo, headMat, spots.length);

  const dummy = new THREE.Object3D();
  spots.forEach(([x, z], i) => {
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, rnd() * 6.28, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 5.35, z);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
  });
  poles.castShadow = true;
  scene.add(poles, heads);

  return { poles, heads, headMat, spots };
}

// --- benches, bins, bollards ------------------------------------------------

export function buildStreetFurniture(scene) {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a6238, roughness: 0.9 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.6, metalness: 0.4 });

  const bench = () => {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.6), wood);
    seat.position.y = 0.5; seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.1), wood);
    back.position.set(0, 0.82, -0.26); back.castShadow = true;
    g.add(seat, back);
    for (const sx of [-0.95, 0.95]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.55), metal);
      leg.position.set(sx, 0.25, 0); g.add(leg);
    }
    return g;
  };

  const spots = [];
  for (const [x, z] of [
    [-500, 108], [-430, 108], [-330, 86], [-240, 80], [-130, 66],
    [-40, 59], [60, 61], [180, 69], [300, 70], [420, 79],
  ]) spots.push([x, z, Math.PI * 0.5]);
  for (let i = 0; i < POND_LOOP.length; i += 3) {
    const [x, z] = POND_LOOP[i];
    spots.push([x, z, Math.atan2(z - PONDS[0].z, x - PONDS[0].x) - Math.PI / 2]);
  }
  const p2 = PONDS[1];
  for (let a = 0; a < 6; a++) {
    const ang = (a / 6) * Math.PI * 2;
    spots.push([p2.x + Math.cos(ang) * 42, p2.z + Math.sin(ang) * 16, -ang + Math.PI / 2]);
  }
  spots.push([-180, 212, Math.PI], [-110, 112, 0], [380, 100, Math.PI / 2], [450, 128, Math.PI / 2], [300, 170, 0]);

  for (const [x, z, ry] of spots) {
    const b = bench();
    b.position.set(x, 0, z);
    b.rotation.y = ry;
    group.add(b);
  }

  // bins
  const binMat = new THREE.MeshStandardMaterial({ color: 0x2f4b3a, roughness: 0.8 });
  for (const [x, z] of [[-540, 84], [-480, 100], [-300, 80], [0, 55], [200, 65], [420, 80], [-490, -105], [400, 220], [460, 250]]) {
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.95, 10), binMat);
    bin.position.set(x, 0.48, z);
    bin.castShadow = true;
    group.add(bin);
  }

  // bollards inside the main gate, along the entrance
  const bolMat = new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.7 });
  const bx = Math.cos(GATE.rot);
  const bz = -Math.sin(GATE.rot);
  const px = -bz;
  const pz = bx;
  for (let i = -4; i <= 4; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.9, 8), bolMat);
    b.position.set(GATE.x + bx * i * 3.6 + px * 5, 0.45, GATE.z + bz * i * 3.6 + pz * 5);
    b.castShadow = true;
    group.add(b);
  }

  scene.add(group);
  return group;
}

// --- pond -------------------------------------------------------------------

export function buildPond(scene) {
  const g = new THREE.Group();

  const waterMat = new THREE.MeshStandardMaterial({
    map: repeatTexture(waterTexture(), 3, 2),
    color: 0x5aa8b4,
    roughness: 0.22,
    metalness: 0.08,
    transparent: true,
    opacity: 0.95,
  });
  const bankMat = new THREE.MeshStandardMaterial({
    map: repeatTexture(dryGrassTexture(), 6, 4), roughness: 1,
  });

  const shapeOf = (pts, cx, cz, scale = 1) => {
    const s = new THREE.Shape();
    pts.forEach(([x, z], i) => {
      const px = (x - cx) * scale;
      const py = -(z - cz) * scale;
      if (i === 0) s.moveTo(px, py); else s.lineTo(px, py);
    });
    s.closePath();
    return s;
  };

  const rockPts = [];
  const reedPts = [];
  let water = null;

  for (const pond of PONDS) {
    const bankGeo = new THREE.ShapeGeometry(shapeOf(pond.pts, pond.x, pond.z, 1.14));
    bankGeo.rotateX(-Math.PI / 2);
    const bank = new THREE.Mesh(bankGeo, bankMat);
    bank.position.set(pond.x, 0.02, pond.z);
    bank.receiveShadow = true;
    g.add(bank);

    const waterGeo = new THREE.ShapeGeometry(shapeOf(pond.pts, pond.x, pond.z));
    waterGeo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(waterGeo, waterMat);
    mesh.position.set(pond.x, 0.09, pond.z);
    mesh.receiveShadow = true;
    g.add(mesh);
    if (!water) water = mesh;

    // sample the shoreline for rocks and reeds
    for (let i = 0; i < pond.pts.length; i++) {
      const a = pond.pts[i];
      const b = pond.pts[(i + 1) % pond.pts.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = (b[1] - a[1]) / (len || 1);
      const nz = -(b[0] - a[0]) / (len || 1);
      const steps = Math.max(1, Math.round(len / 4));
      for (let k = 0; k < steps; k++) {
        const t = k / steps;
        const x = a[0] + (b[0] - a[0]) * t;
        const z = a[1] + (b[1] - a[1]) * t;
        if (Math.random() < 0.16) rockPts.push([x + nx * (1 + Math.random() * 4), z + nz * (1 + Math.random() * 4)]);
        if (Math.random() < 0.55) reedPts.push([x + nx * (0.5 + Math.random() * 3.5), z + nz * (0.5 + Math.random() * 3.5)]);
      }
    }
  }

  const rnd = mulberry(77);
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8d8b82, roughness: 1, flatShading: true });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, Math.max(1, rockPts.length));
  const reedGeo = new THREE.ConeGeometry(0.09, 1.5, 4);
  reedGeo.translate(0, 0.75, 0);
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x6f8a3f, roughness: 1 });
  const reeds = new THREE.InstancedMesh(reedGeo, reedMat, Math.max(1, reedPts.length));
  const dummy = new THREE.Object3D();

  rockPts.forEach(([x, z], i) => {
    dummy.position.set(x, 0.12, z);
    const s = 0.4 + rnd() * 0.55;
    dummy.scale.set(s, s * 0.7, s);
    dummy.rotation.set(rnd(), rnd() * 6.28, rnd());
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  });
  reedPts.forEach(([x, z], i) => {
    dummy.position.set(x, 0.02, z);
    dummy.rotation.set(0, rnd() * 6.28, 0);
    dummy.scale.setScalar(0.7 + rnd() * 1.1);
    dummy.updateMatrix();
    reeds.setMatrixAt(i, dummy.matrix);
  });
  rocks.count = rockPts.length;
  reeds.count = reedPts.length;
  rocks.castShadow = true;
  g.add(rocks, reeds);
  scene.add(g);

  return { group: g, water, waterMat };
}

// --- sports grounds ---------------------------------------------------------

export function buildSports(scene) {
  const g = new THREE.Group();
  const courtMat = new THREE.MeshStandardMaterial({ map: courtTexture(), roughness: 0.9 });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ec, roughness: 0.6 });

  // --- the big ground: OSM pitch polygon at the centre of campus -------------
  const pitch = PITCHES[0];
  if (pitch) {
    const xs = pitch.pts.map((p) => p[0]);
    const zs = pitch.pts.map((p) => p[1]);
    const pw = Math.max(...xs) - Math.min(...xs);
    const ph = Math.max(...zs) - Math.min(...zs);

    // the ground around the pitch is dry, open earth rather than lawn
    const apronMat = new THREE.MeshStandardMaterial({ map: repeatTexture(dryGrassTexture(), 10, 7), roughness: 1 });
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(pw + 60, ph + 40), apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.rotation.z = 0.105;
    apron.position.set(pitch.x, 0.035, pitch.z);
    apron.receiveShadow = true;
    g.add(apron);

    const fieldMat = new THREE.MeshStandardMaterial({ map: fieldTexture(), roughness: 0.95 });
    const field = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), fieldMat);
    field.rotation.x = -Math.PI / 2;
    field.rotation.z = 0.105;
    field.position.set(pitch.x, 0.045, pitch.z);
    field.receiveShadow = true;
    g.add(field);

    // a cricket strip down the middle, as on the real ground
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(21, 2.8),
      new THREE.MeshStandardMaterial({ color: 0xb99b6c, roughness: 1 }),
    );
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = 0.105;
    strip.position.set(pitch.x, 0.06, pitch.z);
    g.add(strip);
    for (const sx of [-10, 10]) {
      for (const dz of [-1.2, 1.2]) {
        const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 6), lineMat);
        stump.position.set(pitch.x + sx, 0.38, pitch.z + dz);
        g.add(stump);
      }
    }

    // floodlights at the corners of the ground
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x4b515a, roughness: 0.6, metalness: 0.4 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xf7f4e6, emissive: 0xfff0c0, emissiveIntensity: 0 });
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = pitch.x + sx * (pw / 2 + 7);
      const z = pitch.z + sz * (ph / 2 + 7);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 14, 8), poleMat);
      p.position.set(x, 7, z);
      p.castShadow = true;
      g.add(p);
      const h = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.6, 0.6), headMat);
      h.position.set(x, 14.1, z);
      g.add(h);
    }
    g.userData.floodMat = headMat;
  }

  // --- basketball court in the hostel cluster --------------------------------
  const hoopMat = new THREE.MeshStandardMaterial({ color: 0xe8e6df, roughness: 0.5 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd8542c, roughness: 0.5, metalness: 0.3 });
  {
    const cx = 449;
    const cz = 241;
    const court = new THREE.Mesh(new THREE.PlaneGeometry(30, 16), courtMat);
    court.rotation.x = -Math.PI / 2;
    court.rotation.z = 0.1;
    court.position.set(cx, 0.05, cz);
    court.receiveShadow = true;
    g.add(court);
    for (const sx of [-1, 1]) {
      const hx = cx + sx * 14;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.4, 8), hoopMat);
      pole.position.set(hx, 1.7, cz);
      g.add(pole);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 1.8), hoopMat);
      board.position.set(hx - sx * 0.45, 3.35, cz);
      g.add(board);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 6, 12), rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(hx - sx * 0.85, 3.0, cz);
      g.add(rim);
    }
  }

  // --- volleyball court ------------------------------------------------------
  {
    const court = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), courtMat);
    court.rotation.x = -Math.PI / 2;
    court.rotation.z = 0.06;
    court.position.set(484, 0.05, 107);
    court.receiveShadow = true;
    g.add(court);
    const net = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 9), lineMat);
    net.position.set(484, 1.4, 107);
    g.add(net);
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 8), hoopMat);
      post.position.set(484, 1.3, 107 + sz * 4.5);
      g.add(post);
    }
  }

  // --- cricket practice nets -------------------------------------------------
  for (let i = 0; i < 3; i++) {
    const bay = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 3.4),
      new THREE.MeshStandardMaterial({ color: 0xc7bda4, roughness: 1 }),
    );
    bay.rotation.x = -Math.PI / 2;
    bay.rotation.z = Math.PI / 2;
    bay.position.set(452, 0.05, 88 + i * 5);
    bay.receiveShadow = true;
    g.add(bay);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 14), hoopMat);
    rail.position.set(445, 1.2, 88 + i * 5);
    g.add(rail);
  }

  scene.add(g);
  return { group: g, floodMat: g.userData.floodMat };
}

// --- amphitheatre -----------------------------------------------------------

export function buildAmphitheatre(scene) {
  const g = new THREE.Group();
  g.position.set(-455, 0, 129);
  g.rotation.y = 0.454;
  g.scale.setScalar(1.45);
  const stone = new THREE.MeshStandardMaterial({ color: 0xb9b2a3, roughness: 0.95 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x8d8779, roughness: 0.95 });

  for (let i = 0; i < 6; i++) {
    const inner = 6.5 + i * 2.1;
    const geo = new THREE.RingGeometry(inner, inner + 2.1, 40, 1, 0, Math.PI);
    const step = new THREE.Mesh(geo, i % 2 ? stone : dark);
    step.rotation.x = Math.PI / 2;
    step.position.y = 0.55 * i + 0.2;
    step.receiveShadow = true;
    g.add(step);
  }

  const stage = new THREE.Mesh(new THREE.CircleGeometry(6.4, 32, 0, Math.PI), stone);
  stage.rotation.x = Math.PI / 2;
  stage.position.set(0, 0.22, 0);
  g.add(stage);

  // backdrop
  const back = new THREE.Mesh(new THREE.BoxGeometry(15, 4.4, 0.8), dark);
  back.position.set(0, 2.2, -6.6);
  back.castShadow = true;
  g.add(back);

  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffb85c, emissiveIntensity: 0.2 });
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.4, 6), dark);
    p.position.set(sx * 8.4, 1.7, -4);
    g.add(p);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), lampMat);
    l.position.set(sx * 8.4, 3.5, -4);
    g.add(l);
  }

  scene.add(g);
  return g;
}

// --- vehicles ---------------------------------------------------------------

export function createCar(color = 0x2f6fb5) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1b2a38, roughness: 0.1, metalness: 0.6 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.9 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.85, 1.9), bodyMat);
  body.position.y = 0.75; body.castShadow = true;
  g.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 1.72), glassMat);
  cabin.position.set(-0.15, 1.4, 0); cabin.castShadow = true;
  g.add(cabin);
  for (const sx of [-1.35, 1.35]) {
    for (const sz of [-0.85, 0.85]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 12), tyreMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(sx, 0.36, sz);
      g.add(wheel);
    }
  }
  return g;
}

export function buildVehicles(scene) {
  const g = new THREE.Group();
  const colors = [0x2f6fb5, 0xd8d8d4, 0x2a2d33, 0xb23b32, 0x3f7d5a, 0x9aa3ad, 0xd7b03a, 0x4a4f58];

  // visitor parking inside the main gate
  for (let i = 0; i < 6; i++) {
    const car = createCar(colors[i]);
    car.position.set(-521 + (i % 3) * 12, 0, 99 + Math.floor(i / 3) * 10);
    car.rotation.y = Math.PI / 2;
    g.add(car);
  }
  // a few cars by the hostel cluster
  for (let i = 0; i < 3; i++) {
    const car = createCar(colors[(i + 3) % colors.length]);
    car.position.set(330 + i * 10, 0, 140);
    car.rotation.y = 0.06;
    g.add(car);
  }

  // buses waiting on the approach road outside the gate
  const busWhite = new THREE.MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.5, metalness: 0.2 });
  const busBlue = new THREE.MeshStandardMaterial({ color: 0x1d4f9e, roughness: 0.5, metalness: 0.2 });
  const busGlass = new THREE.MeshStandardMaterial({ color: 0x1a2836, roughness: 0.15, metalness: 0.6 });
  for (let i = 0; i < 2; i++) {
    const bus = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(10.5, 2.7, 2.7), busWhite);
    body.position.y = 1.9; body.castShadow = true;
    bus.add(body);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(10.55, 0.55, 2.72), busBlue);
    stripe.position.y = 1.35;
    bus.add(stripe);
    const win = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.8, 2.74), busGlass);
    win.position.y = 2.45;
    bus.add(win);
    for (const sx of [-3.4, 3.4]) {
      for (const sz of [-1.25, 1.25]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 12), new THREE.MeshStandardMaterial({ color: 0x14161a }));
        w.rotation.x = Math.PI / 2;
        w.position.set(sx, 0.55, sz);
        bus.add(w);
      }
    }
    bus.position.set(-621 - i * 13, 0, -6 - i * 34);
    bus.rotation.y = -1.17;
    g.add(bus);
  }

  scene.add(g);
  return g;
}

// --- bicycles ---------------------------------------------------------------

export function createBike(color = 0xd8542c) {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.8 });
  for (const sx of [-0.52, 0.52]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 5, 14), dark);
    wheel.position.set(sx, 0.35, 0);
    g.add(wheel);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.06, 0.06), frameMat);
  bar.position.set(0, 0.62, 0);
  g.add(bar);
  const seatTube = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), frameMat);
  seatTube.position.set(-0.3, 0.52, 0);
  seatTube.rotation.z = 0.3;
  g.add(seatTube);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), frameMat);
  handle.position.set(0.42, 0.62, 0);
  handle.rotation.z = -0.25;
  g.add(handle);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.16), dark);
  seat.position.set(-0.34, 0.8, 0);
  g.add(seat);
  return g;
}

export function buildBikeRacks(scene) {
  const g = new THREE.Group();
  const rackMat = new THREE.MeshStandardMaterial({ color: 0x6a717b, roughness: 0.5, metalness: 0.5 });
  const spots = [
    [-410, 92], [-400, 92], [-390, 92], [-380, 92],
    [-190, 48], [-180, 48], [-170, 48],
    [30, 36], [40, 36], [50, 36],
  ];
  const colors = [0xd8542c, 0x2f6fb5, 0x3f7d5a, 0xd7b03a, 0x8b5cf6, 0x111318];
  spots.forEach(([x, z], i) => {
    const bike = createBike(colors[i % colors.length]);
    bike.position.set(x, 0, z);
    bike.rotation.y = Math.PI / 2 + (i % 2 ? 0.12 : -0.12);
    bike.rotation.z = 0.04;
    g.add(bike);
  });
  // rack rails
  for (const [x, z] of [[-395, 92], [-180, 48], [40, 36]]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 8), rackMat);
    rail.position.set(x, 0.28, z);
    g.add(rail);
  }
  scene.add(g);
  return g;
}

// --- NPCs -------------------------------------------------------------------

const NPC_COLORS = [
  ['#2f6fb5', '#1f2937', '#c68642', '#111827', '#f59e0b'],
  ['#d8542c', '#e5e7eb', '#8d5524', '#1f2937', '#2f6fb5'],
  ['#3f7d5a', '#374151', '#f1c27d', '#0f172a', '#e11d48'],
  ['#8b5cf6', '#111827', '#8d5524', '#1f2937', '#22c55e'],
  ['#eab308', '#1e3a8a', '#c68642', '#111827', '#111827'],
  ['#0ea5e9', '#f3f4f6', '#f1c27d', '#374151', '#f97316'],
  ['#f472b6', '#111827', '#8d5524', '#1f2937', '#0ea5e9'],
  ['#111827', '#e5e7eb', '#c68642', '#111827', '#d8542c'],
];

export function createNPC(look = NPC_COLORS[0]) {
  const g = new THREE.Group();
  const [shirt, pants, skin, hair, bag] = look;
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.85 });
  const pantMat = new THREE.MeshStandardMaterial({ color: pants, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.9 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hair, roughness: 1 });
  const bagMat = new THREE.MeshStandardMaterial({ color: bag, roughness: 0.85 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.46, 4, 8), shirtMat);
  torso.position.y = 1.24;
  torso.castShadow = true;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), skinMat);
  head.position.y = 1.74;
  head.castShadow = true;
  g.add(head);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8, 0, 6.28, 0, 1.35), hairMat);
  hairCap.position.y = 1.76;
  g.add(hairCap);

  const bagMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.18), bagMat);
  bagMesh.position.set(0, 1.26, -0.22);
  bagMesh.castShadow = true;
  g.add(bagMesh);

  const legs = [];
  for (const sx of [-0.11, 0.11]) {
    const leg = new THREE.Group();
    leg.position.set(sx, 0.95, 0);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.86, 0.18), pantMat);
    shin.position.y = -0.43;
    shin.castShadow = true;
    leg.add(shin);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.3), new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.8 }));
    shoe.position.set(0, -0.9, 0.06);
    leg.add(shoe);
    g.add(leg);
    legs.push(leg);
  }

  const arms = [];
  for (const sx of [-0.31, 0.31]) {
    const arm = new THREE.Group();
    arm.position.set(sx, 1.45, 0);
    const limb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.14), skinMat);
    limb.position.y = -0.31;
    limb.castShadow = true;
    arm.add(limb);
    g.add(arm);
    arms.push(arm);
  }

  g.scale.setScalar(0.98);
  return { group: g, legs, arms, torso };
}

export function buildNPCs(scene, paths) {
  const rnd = mulberry(909);
  const npcs = [];
  const count = 20;
  for (let i = 0; i < count; i++) {
    const path = paths[i % paths.length];
    const npc = createNPC(NPC_COLORS[(rnd() * NPC_COLORS.length) | 0]);
    npc.group.position.set(path[0][0], 0, path[0][1]);
    npc.group.rotation.y = Math.atan2(path[1][0] - path[0][0], path[1][1] - path[0][1]);
    npc.path = path;
    npc.segment = 0;
    npc.t = rnd() * 0.8;
    npc.speed = 1.05 + rnd() * 0.9;
    npc.phase = rnd() * 6.28;
    npc.scale = 0.92 + rnd() * 0.14;
    npc.group.scale.setScalar(npc.scale);
    scene.add(npc.group);
    npcs.push(npc);
  }
  return npcs;
}

export function updateNPCs(npcs, dt) {
  for (const n of npcs) {
    const a = n.path[n.segment];
    const b = n.path[(n.segment + 1) % n.path.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    n.t += (n.speed * dt) / len;
    if (n.t >= 1) {
      n.t = 0;
      n.segment = (n.segment + 1) % n.path.length;
    }
    const x = a[0] + (b[0] - a[0]) * n.t;
    const z = a[1] + (b[1] - a[1]) * n.t;
    n.group.position.set(x, 0, z);
    const target = Math.atan2(b[0] - a[0], b[1] - a[1]);
    let diff = target - n.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    n.group.rotation.y += diff * Math.min(1, dt * 5);
    n.phase += n.speed * dt * 2.6;
    const swing = Math.sin(n.phase) * 0.55;
    n.legs[0].rotation.x = swing;
    n.legs[1].rotation.x = -swing;
    n.arms[0].rotation.x = -swing * 0.7;
    n.arms[1].rotation.x = swing * 0.7;
    n.group.position.y = Math.abs(Math.sin(n.phase * 2)) * 0.035;
  }
}

// --- boundary wall ----------------------------------------------------------

export function buildWall(scene) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x8d8579, roughness: 0.95 });
  const cap = new THREE.MeshStandardMaterial({ color: 0xa9a195, roughness: 0.9 });
  const H = 1.9;
  const T = 0.7;

  const seg = (ax, az, bx, bz) => {
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.4) return;
    const m = new THREE.Mesh(new THREE.BoxGeometry(T, H, len), mat);
    m.position.set((ax + bx) / 2, H / 2, (az + bz) / 2);
    m.rotation.y = Math.atan2(dx, dz);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    const c = new THREE.Mesh(new THREE.BoxGeometry(T + 0.2, 0.18, len + 0.2), cap);
    c.position.set((ax + bx) / 2, H + 0.09, (az + bz) / 2);
    c.rotation.y = m.rotation.y;
    g.add(c);
  };

  // wall follows the campus boundary, with an opening at the main gate
  for (let i = 0; i < CAMPUS_POLY.length; i++) {
    if (i === GATE_SEGMENT) continue;
    const a = CAMPUS_POLY[i];
    const b = CAMPUS_POLY[(i + 1) % CAMPUS_POLY.length];
    seg(a[0], a[1], b[0], b[1]);
  }

  const pillar = (x, z, s = 1.1) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(s, H + 0.8, s), cap);
    p.position.set(x, (H + 0.8) / 2, z);
    p.castShadow = true;
    g.add(p);
  };
  for (const [x, z] of CAMPUS_POLY) pillar(x, z);
  // heavier piers either side of the gate
  const gs = CAMPUS_POLY[GATE_SEGMENT];
  const ge = CAMPUS_POLY[(GATE_SEGMENT + 1) % CAMPUS_POLY.length];
  pillar(gs[0], gs[1], 1.8);
  pillar(ge[0], ge[1], 1.8);

  scene.add(g);
  return g;
}

// --- gate approach ----------------------------------------------------------

export function buildArrival(scene) {
  const g = new THREE.Group();

  // forecourt inside the gate, laid along the entrance road
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 26),
    new THREE.MeshStandardMaterial({ map: repeatTexture(pavementTexture(), 4, 2), roughness: 0.95 }),
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.rotation.z = 0.1;
  plaza.position.set(-548, 0.03, 78);
  plaza.receiveShadow = true;
  g.add(plaza);
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xd8d4c4, roughness: 0.8 });
  // visitor parking bay just inside the gate, east of the collection office
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 20),
    new THREE.MeshStandardMaterial({ color: 0x33383f, roughness: 0.95 }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(-507, 0.028, 104);
  pad.receiveShadow = true;
  g.add(pad);
  for (let i = 0; i < 4; i++) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 10), lineMat);
    l.position.set(-527 + i * 12, 0.052, 104);
    g.add(l);
  }

  // the VIT Bhopal sign on the lawn beside the entrance
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 7.5),
    new THREE.MeshStandardMaterial({ map: billboardTexture(), roughness: 0.7, side: THREE.DoubleSide }),
  );
  board.position.set(-546, 8.2, 40);
  board.rotation.y = -0.35;
  board.castShadow = true;
  g.add(board);
  const bm = new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.6, metalness: 0.4 });
  for (const sx of [-5, 5]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 8.2, 8), bm);
    post.position.set(-546 + sx * Math.cos(-0.35), 4.1, 40 - sx * Math.sin(-0.35));
    g.add(post);
  }

  scene.add(g);
  return g;
}

// --- npc walking routes -----------------------------------------------------

export function npcPaths() {
  const round = (pts) => [...pts, ...pts.slice(0, -1).reverse()];
  return [
    round([[-545, 74], [-460, 90], [-380, 90], [-300, 75], [-200, 68], [-100, 54], [-20, 45], [80, 56], [180, 61], [300, 62], [420, 70], [500, 76]]),
    POND_LOOP,
    round([[302, 61], [295, 180], [289, 292]]),
    round([[289, 292], [400, 300], [552, 307]]),
    round([[-470, 95], [-470, 20], [-460, -60], [-440, -160]]),
    round([[-100, 45], [-90, -30], [-40, -70], [20, -60], [30, 40]]),
    round([[-16, 150], [40, 158], [80, 170]]),
    round([[-240, 110], [-180, 105], [-120, 110], [-100, 150], [-120, 190], [-180, 200], [-230, 190]]),
    round([[420, 80], [450, 130], [449, 200], [449, 240]]),
    [[-545, 74], [-520, 100], [-540, 120], [-560, 90]],
    round([[-300, 50], [-300, 10], [-250, 10], [-200, 30]]),
    round([[-420, 100], [-430, 40], [-440, -20], [-450, -80]]),
  ];
}
