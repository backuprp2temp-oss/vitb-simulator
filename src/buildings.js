import * as THREE from 'three';
import {
  facadeTextures, roofTexture, containerTexture, signTexture, repeatTexture,
} from './textures.js';

// ---------------------------------------------------------------------------
// Building factory. Buildings are axis-aligned boxes (plus details) so their
// footprints can double as simple collision rectangles.
// ---------------------------------------------------------------------------

const shared = {};
function sharedMats() {
  if (shared.roof) return shared;
  shared.roof = new THREE.MeshStandardMaterial({ map: repeatTexture(roofTexture(), 4, 4), roughness: 0.95 });
  shared.concrete = new THREE.MeshStandardMaterial({ color: 0xb8b3a8, roughness: 0.95 });
  shared.white = new THREE.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.7 });
  shared.dark = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.8 });
  shared.metal = new THREE.MeshStandardMaterial({ color: 0xa9b0b8, roughness: 0.55, metalness: 0.5 });
  shared.glass = new THREE.MeshStandardMaterial({
    color: 0x2f5d80, roughness: 0.12, metalness: 0.55, transparent: true, opacity: 0.72,
  });
  shared.solar = new THREE.MeshStandardMaterial({ color: 0x1a2b4a, roughness: 0.35, metalness: 0.55 });
  shared.wood = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.9 });
  shared.asphalt = new THREE.MeshStandardMaterial({ color: 0x3a3f47, roughness: 0.95 });
  shared.lamp = new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.6, metalness: 0.4 });
  return shared;
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cyl(rt, rb, h, seg, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/**
 * Build one campus building.
 * @param {object} def building definition from config
 * @param {object} ctx { windowMats: [] }
 */
export function createBuilding(def, ctx) {
  if (def.poly && def.poly.length >= 3) return createPolyBuilding(def, ctx);
  const { roof, concrete, white, dark, metal, glass, solar } = sharedMats();
  const g = new THREE.Group();
  g.position.set(def.x, 0, def.z);
  g.rotation.y = def.rot || 0;
  const { w, d, h, floors } = def;
  const seed = [...def.id].reduce((a, c) => a + c.charCodeAt(0), 0);

  // facade textures, repeated across each face
  const { map, emissive } = facadeTextures({
    style: def.style, accent: def.accent, floors, seed,
  });

  const mkSide = (rx) => {
    const mat = new THREE.MeshStandardMaterial({
      map: repeatTexture(map, Math.max(1, Math.round(rx / 26)), 1),
      emissiveMap: repeatTexture(emissive, Math.max(1, Math.round(rx / 26)), 1),
      emissive: new THREE.Color(def.style === 'glass' ? 0xcfe8ff : 0xffd9a0),
      emissiveIntensity: 0,
      roughness: def.style === 'glass' ? 0.35 : 0.86,
      metalness: def.style === 'glass' ? 0.25 : 0.04,
    });
    ctx.windowMats.push(mat);
    return mat;
  };

  const sideX = mkSide(d);
  const sideZ = mkSide(w);
  const roofMat = new THREE.MeshStandardMaterial({ map: repeatTexture(roofTexture(), w / 12, d / 12), roughness: 0.95 });
  const mats = [sideX, sideX, roofMat, roofMat, sideZ, sideZ];

  if (def.style !== 'hangar') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // roof lip
    g.add(box(w + 0.9, 0.8, d + 0.9, concrete, 0, h + 0.4, 0));
  }

  // entrance, always on the south face (+Z)
  const canopyW = Math.min(18, w * 0.3);
  if (def.style !== 'hangar') {
    g.add(box(canopyW, 0.5, 4.4, white, 0, 4.1, d / 2 + 2.2));
    const colX = canopyW / 2 - 1;
    g.add(cyl(0.18, 0.18, 3.9, 8, metal, -colX, 1.95, d / 2 + 4));
    g.add(cyl(0.18, 0.18, 3.9, 8, metal, colX, 1.95, d / 2 + 4));
    g.add(box(w * 0.16, 2.8, 0.25, glass, 0, 1.4, d / 2 + 0.16));
    g.add(box(canopyW + 2, 0.3, 2.2, concrete, 0, 0.15, d / 2 + 2.6));
  }

  const accentMat = new THREE.MeshStandardMaterial({ color: def.accent, roughness: 0.6 });

  if (def.style === 'academic' || def.style === 'library' || def.style === 'auditorium') {
    // glazed atrium / entrance tower
    const aw = Math.min(22, w * 0.26);
    const ah = Math.min(h * 0.72, 17);
    g.add(box(aw, ah, 3.2, glass, 0, ah / 2, d / 2 + 1.5));
    g.add(box(aw + 1, 0.6, 3.8, white, 0, ah + 0.3, d / 2 + 1.5));
    // vertical mullions
    for (let i = -2; i <= 2; i++) {
      g.add(box(0.16, ah, 0.16, metal, (i * aw) / 5, ah / 2, d / 2 + 3.15));
    }
  }

  if (def.style === 'library') {
    for (let i = 0; i < 14; i++) {
      const fx = -w / 2 + 3 + (i * (w - 6)) / 13;
      g.add(box(0.55, h - 3.5, 1.3, white, fx, (h - 3.5) / 2 + 1.5, d / 2 + 0.65));
    }
  }

  if (def.style === 'glass') {
    for (let f = 1; f < floors; f++) {
      const y = (h / floors) * f;
      g.add(box(w + 0.5, 0.3, 0.4, white, 0, y, d / 2 + 0.2));
    }
    g.add(box(w + 0.6, 0.5, 0.6, white, 0, h - 0.4, d / 2 + 0.3));
  }

  if (def.style === 'hostel') {
    const floorH = h / floors;
    for (let f = 2; f < floors; f++) {
      const y = floorH * f + 1.2;
      const side = f % 2 ? 1 : -1;
      g.add(box(w * 0.4, 0.16, 1.15, concrete, side * w * 0.17, y, d / 2 + 0.6));
      g.add(box(w * 0.4, 0.85, 0.08, metal, side * w * 0.17, y + 0.45, d / 2 + 1.14));
    }
    // colour stripe
    g.add(box(1.6, h * 0.86, 0.25, accentMat, -w / 2 + 1.4, h * 0.47, d / 2 + 0.2));
    // water tank + solar
    g.add(cyl(1.7, 1.7, 2.4, 12, white, w * 0.22, h + 1.9, -d * 0.18));
    for (let i = 0; i < 3; i++) {
      g.add(box(3.6, 0.14, 2.1, solar, -w * 0.28 + i * 4.1, h + 1.2, d * 0.16));
    }
  }

  if (def.style === 'sports') {
    g.add(box(w * 0.72, h * 0.5, 3.4, glass, 0, h * 0.25, d / 2 + 1.4));
    g.add(box(w * 0.78, 0.6, 4.2, white, 0, h * 0.52, d / 2 + 1.4));
    // skylights
    for (let i = 0; i < 4; i++) {
      g.add(box(4, 0.5, 3, glass, -w / 2 + 7 + i * ((w - 14) / 3), h + 0.7, -d * 0.1));
    }
  }

  if (def.style === 'shop') {
    const awn = new THREE.MeshStandardMaterial({ color: def.accent, roughness: 0.7 });
    g.add(box(w * 0.86, 0.3, 2.4, awn, 0, 3.2, d / 2 + 1.1));
    g.add(box(w * 0.7, 2.2, 0.2, glass, 0, 1.2, d / 2 + 0.14));
  }

  if (def.style === 'workshop') {
    g.add(box(w * 0.36, 6, 0.5, dark, 0, 3, d / 2 + 0.2));
    for (let i = 0; i < 3; i++) {
      g.add(cyl(1.3, 1.3, 1.6, 12, metal, -w * 0.3 + i * w * 0.3, h + 1.2, -d * 0.2));
    }
  }

  if (def.style === 'hangar') {
    buildHangar(g, def, ctx);
  } else if (def.style !== 'container') {
    // roof clutter
    const r = (i) => ((seed * (i + 3)) % 17) / 17;
    const count = w > 70 ? 4 : 2;
    for (let i = 0; i < count; i++) {
      const bw = 2 + r(i) * 3;
      g.add(box(bw, 1.1 + r(i + 1), bw * 0.8, metal,
        -w * 0.3 + r(i + 2) * w * 0.6, h + 1.3, -d * 0.25 + r(i + 3) * d * 0.5));
    }
    if (def.style === 'academic' || def.style === 'library') {
      for (let i = 0; i < 4; i++) {
        g.add(box(5.2, 0.16, 2.6, solar, -w * 0.32 + i * (w * 0.21), h + 1.1, -d * 0.18));
      }
    }
  }

  if (def.style === 'container') {
    buildContainerCourt(g, def, ctx);
  }

  return { group: g, collider: colliderFor(def) };
}

function createPolyBuilding(def, ctx) {
  const { concrete, metal, solar, white, glass } = sharedMats();
  const { poly, h, floors } = def;
  const g = new THREE.Group();
  g.position.set(def.x, 0, def.z);
  const seed = [...def.id].reduce((a, c) => a + c.charCodeAt(0), 0);

  const shapeOf = (scale = 1) => {
    const s = new THREE.Shape();
    poly.forEach(([x, z], i) => {
      const px = (x - def.x) * scale;
      const py = -(z - def.z) * scale;
      if (i === 0) s.moveTo(px, py); else s.lineTo(px, py);
    });
    s.closePath();
    return s;
  };

  const { map, emissive } = facadeTextures({
    style: def.style, accent: def.accent, floors, seed,
  });
  const vy = 1 / Math.max(6, h);
  const sideMat = new THREE.MeshStandardMaterial({
    map: repeatTexture(map, 1 / 26, vy),
    emissiveMap: repeatTexture(emissive, 1 / 26, vy),
    emissive: new THREE.Color(def.style === 'glass' ? 0xcfe8ff : 0xffd9a0),
    emissiveIntensity: 0,
    roughness: def.style === 'glass' ? 0.35 : 0.86,
    metalness: def.style === 'glass' ? 0.25 : 0.04,
  });
  ctx.windowMats.push(sideMat);

  const roofMat = new THREE.MeshStandardMaterial({
    map: repeatTexture(roofTexture(), 1 / 12, 1 / 12), roughness: 0.95,
  });

  const geo = new THREE.ExtrudeGeometry(shapeOf(), { depth: h, bevelEnabled: false, steps: 1 });
  geo.rotateX(-Math.PI / 2);
  const body = new THREE.Mesh(geo, [roofMat, sideMat]);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // parapet slab
  const pGeo = new THREE.ExtrudeGeometry(shapeOf(1.006), { depth: 0.7, bevelEnabled: false });
  pGeo.rotateX(-Math.PI / 2);
  const parapet = new THREE.Mesh(pGeo, concrete);
  parapet.position.y = h;
  parapet.castShadow = true;
  g.add(parapet);

  // entrance canopy on the southern face
  let south = poly[0];
  for (const p of poly) if (p[1] > south[1]) south = p;
  const ex = south[0] - def.x;
  const ez = south[1] - def.z;
  const doorW = Math.min(14, def.w * 0.22);
  g.add(box(doorW, 0.5, 4.2, white, ex, 4.1, ez + 2.1));
  g.add(box(doorW * 0.7, 2.8, 0.25, glass, ex, 1.4, ez + 0.16));
  g.add(box(doorW + 2, 0.3, 2.0, concrete, ex, 0.15, ez + 2.4));

  // roof clutter
  const r = (i) => ((seed * (i + 3)) % 17) / 17;
  const count = def.w > 70 ? 4 : 2;
  for (let i = 0; i < count; i++) {
    const bw = 2 + r(i) * 3;
    g.add(box(bw, 1.1 + r(i + 1), bw * 0.8, metal,
      -def.w * 0.28 + r(i + 2) * def.w * 0.56, h + 1.0, -def.d * 0.22 + r(i + 3) * def.d * 0.44));
  }
  if (def.style === 'academic' || def.style === 'library') {
    for (let i = 0; i < 3; i++) {
      g.add(box(5.2, 0.16, 2.6, solar, -def.w * 0.28 + i * (def.w * 0.2), h + 0.9, -def.d * 0.16));
    }
  }

  return { group: g, collider: colliderFor(def) };
}

function buildHangar(g, def, ctx) {
  const { white, metal, dark } = sharedMats();
  const { w, d, h } = def;
  const baseH = 6.5;
  const base = box(w, baseH, d, metal, 0, baseH / 2, 0);
  g.add(base);

  // arched roof: a half cylinder laid along X
  const radius = d / 2;
  const roofGeo = new THREE.CylinderGeometry(radius, radius, w, 28, 1, true, 0, Math.PI);
  const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({
    color: 0xb9c1c9, roughness: 0.5, metalness: 0.55, side: THREE.DoubleSide,
  }));
  roof.rotation.z = Math.PI / 2;
  roof.position.y = baseH;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // end walls (half discs)
  const capGeo = new THREE.CircleGeometry(radius, 28, 0, Math.PI);
  const capMat = new THREE.MeshStandardMaterial({ color: 0xaeb6bf, roughness: 0.7, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) {
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.rotation.y = Math.PI / 2;
    cap.position.set((sx * w) / 2, baseH, 0);
    cap.castShadow = true;
    g.add(cap);
  }

  // hangar door
  g.add(box(w * 0.62, baseH - 0.6, 0.4, dark, 0, (baseH - 0.6) / 2, d / 2 + 0.1));
  g.add(box(w * 0.62, 0.5, 0.6, white, 0, baseH - 0.3, d / 2 + 0.2));
  // ridge vents
  for (let i = 0; i < 3; i++) {
    g.add(box(1.6, 1.4, 1.6, metal, -w * 0.25 + i * w * 0.25, h + 0.4, 0));
  }
}

function buildContainerCourt(g, def, ctx) {
  const { w, d, h } = def;
  const colors = ['#e0702a', '#2f6fb5', '#d8b02a', '#3f8f5f', '#b94a3a'];
  const positions = [
    [-w / 2 - 4, 0, -d / 2 + 4, 0], [-w / 2 - 4, 0, d / 2 - 6, 0],
    [w / 2 + 4, 0, -d / 2 + 5, 0], [w / 2 + 4, 0, d / 2 - 5, 0],
    [-w / 2 + 6, 2.6, -d / 2 - 4, 0], [w / 2 - 8, 2.6, -d / 2 - 4, 0],
  ];
  positions.forEach((p, i) => {
    const mat = new THREE.MeshStandardMaterial({ map: repeatTexture(containerTexture(colors[i % colors.length]), 2, 1), roughness: 0.8, metalness: 0.25 });
    const c = box(12, 2.6, 2.6, mat, p[0], 1.3 + p[1], p[2]);
    c.rotation.y = (i % 2 ? Math.PI / 2 : 0);
    g.add(c);
  });

  // string lights
  const bulb = new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0xffc46b, emissiveIntensity: 0.6 });
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), bulb);
    b.position.set(-w / 2 + 4 + i * ((w - 8) / 8), 4.6 + Math.sin(i * 0.8) * 0.3, d / 2 + 2.4);
    g.add(b);
  }
}

export function colliderFor(def) {
  if (def.poly && def.poly.length >= 3) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of def.poly) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    return {
      minX: minX - 0.35, maxX: maxX + 0.35,
      minZ: minZ - 0.35, maxZ: maxZ + 0.35,
      poly: def.poly, name: def.name,
    };
  }
  const rot = def.rot || 0;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const hw = def.w / 2;
  const hd = def.d / 2;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [lx, lz] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) {
    const x = def.x + lx * c + lz * s;
    const z = def.z - lx * s + lz * c;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  return {
    minX: minX - 0.35, maxX: maxX + 0.35,
    minZ: minZ - 0.35, maxZ: maxZ + 0.35,
    name: def.name,
    obb: { x: def.x, z: def.z, w: def.w / 2, d: def.d / 2, rot },
  };
}

// --- landmarks that are not standard buildings ------------------------------

export function createGate() {
  const { white, metal, dark } = sharedMats();
  const g = new THREE.Group();
  const navy = new THREE.MeshStandardMaterial({ color: 0x0b2a5c, roughness: 0.6 });
  const sign = signTexture('VIT BHOPAL', 'UNIVERSITY · KOTHRI KALAN');

  for (const sx of [-1, 1]) {
    g.add(box(4.2, 9.4, 4.2, navy, sx * 18, 4.7, 0));
    g.add(box(4.8, 0.6, 4.8, white, sx * 18, 9.7, 0));
  }

  const beamMat = [
    navy, navy, navy, navy,
    new THREE.MeshStandardMaterial({ map: sign, roughness: 0.55 }),
    new THREE.MeshStandardMaterial({ map: sign, roughness: 0.55 }),
  ];
  const beam = new THREE.Mesh(new THREE.BoxGeometry(40.4, 3.2, 2.2), beamMat);
  beam.position.y = 8.1;
  beam.castShadow = true;
  g.add(beam);

  // boom barrier on the inbound lane
  const boomMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  g.add(box(0.5, 1.4, 0.5, dark, -8, 0.7, 3.4));
  const boom = box(12, 0.28, 0.28, boomMat, -2, 1.35, 3.4);
  g.add(boom);
  for (let i = 0; i < 4; i++) {
    g.add(box(1.1, 0.3, 0.3, new THREE.MeshStandardMaterial({ color: 0xd93a2b, roughness: 0.6 }), -7 + i * 2.6, 1.35, 3.4));
  }

  // flag pole + tricolour
  g.add(cyl(0.12, 0.16, 12, 8, metal, -30, 6, 2));
  const flag = new THREE.Group();
  flag.position.set(-30, 11.2, 2);
  const cols = [0xff9933, 0xffffff, 0x138808];
  cols.forEach((c, i) => {
    const f = new THREE.Mesh(
      new THREE.PlaneGeometry(4, 0.9),
      new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.9 }),
    );
    f.position.set(2, 1.35 - i * 0.9, 0);
    flag.add(f);
  });
  g.add(flag);

  return g;
}

export function createContainer(color, w = 12, h = 2.6, d = 2.6) {
  const mat = new THREE.MeshStandardMaterial({
    map: repeatTexture(containerTexture(color), Math.max(1, w / 8), 1),
    roughness: 0.8, metalness: 0.25,
  });
  return box(w, h, d, mat);
}
