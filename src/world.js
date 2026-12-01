import * as THREE from 'three';
import {
  ROADS, PATHS, BUILDINGS, ALL_LANDMARKS, POND_LOOP, GATE,
} from './config.js';
import {
  grassTexture, pavementTexture, pathTexture, asphaltTexture, labelTexture, repeatTexture,
} from './textures.js';
import {
  createBuilding, createGate,
} from './buildings.js';
import {
  buildTrees, buildLamps, buildStreetFurniture, buildPond, buildSports,
  buildAmphitheatre, buildVehicles, buildBikeRacks, buildNPCs, updateNPCs,
  buildWall, buildArrival, npcPaths, mulberry,
} from './props.js';

// ---------------------------------------------------------------------------
// Assemble the whole campus into the scene.
// ---------------------------------------------------------------------------

const tick = () => new Promise((r) => requestAnimationFrame(() => r()));

function roadMesh(r, index) {
  const dx = r.b[0] - r.a[0];
  const dz = r.b[1] - r.a[1];
  const len = Math.hypot(dx, dz);
  const tex = asphaltTexture(!!r.main);
  const mat = new THREE.MeshStandardMaterial({
    map: repeatTexture(tex, 1, Math.max(1, len / 12)),
    roughness: 0.94,
    metalness: 0.02,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.06, len), mat);
  mesh.position.set((r.a[0] + r.b[0]) / 2, 0.02 + index * 0.004, (r.a[1] + r.b[1]) / 2);
  mesh.rotation.y = Math.atan2(dx, dz);
  mesh.receiveShadow = true;
  return { mesh, len, angle: Math.atan2(dx, dz), dx: dx / len, dz: dz / len };
}

function pathMesh(p, index) {
  const dx = p.b[0] - p.a[0];
  const dz = p.b[1] - p.a[1];
  const len = Math.hypot(dx, dz);
  const mat = new THREE.MeshStandardMaterial({
    map: repeatTexture(pathTexture(), 1, Math.max(1, len / 4)),
    roughness: 0.95,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.05, len), mat);
  mesh.position.set((p.a[0] + p.b[0]) / 2, 0.055 + index * 0.0006, (p.a[1] + p.b[1]) / 2);
  mesh.rotation.y = Math.atan2(dx, dz);
  mesh.receiveShadow = true;
  return mesh;
}

export async function buildWorld(scene, onProgress = () => {}) {
  const world = {
    colliders: [],
    windowMats: [],
    labels: [],
    npcs: [],
    landmarks: ALL_LANDMARKS,
    group: new THREE.Group(),
    buildings: new THREE.Group(),
  };
  scene.add(world.group, world.buildings);

  onProgress(0.04, 'Laying the ground');
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2600, 2600),
    new THREE.MeshStandardMaterial({ map: repeatTexture(grassTexture(), 130, 130), roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  world.group.add(ground);

  // distant hills, softened by fog
  const rnd = mulberry(5);
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x36513f, roughness: 1, flatShading: true });
  const hillGeo = new THREE.SphereGeometry(1, 10, 7);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rnd() * 0.24;
    const r = 700 + rnd() * 430;
    const rad = 170 + rnd() * 250;
    const h = 32 + rnd() * 62;
    const hill = new THREE.Mesh(hillGeo, hillMat);
    hill.position.set(Math.cos(a) * r, -h * 0.42, Math.sin(a) * r);
    hill.scale.set(rad, h, rad * 0.82);
    hill.rotation.y = rnd() * 6.28;
    world.group.add(hill);
  }

  onProgress(0.12, 'Paving the roads');
  ROADS.forEach((r, i) => {
    const { mesh, dx, dz, len } = roadMesh(r, i);
    world.group.add(mesh);

    if (r.main) {
      const mat = new THREE.MeshStandardMaterial({
        map: repeatTexture(pavementTexture(), 1, Math.max(1, len / 4)),
        roughness: 0.9,
      });
      for (const side of [-1, 1]) {
        const walk = new THREE.Mesh(new THREE.BoxGeometry(2, 0.16, len), mat);
        walk.position.set(
          (r.a[0] + r.b[0]) / 2 + dz * side * (r.w / 2 + 1),
          0.06,
          (r.a[1] + r.b[1]) / 2 - dx * side * (r.w / 2 + 1),
        );
        walk.rotation.y = Math.atan2(dx, dz);
        walk.receiveShadow = true;
        world.group.add(walk);
      }
    }
  });
  await tick();

  onProgress(0.2, 'Drawing the footpaths');
  PATHS.forEach((p, i) => world.group.add(pathMesh(p, i)));
  for (let i = 0; i < POND_LOOP.length; i++) {
    world.group.add(pathMesh({
      a: POND_LOOP[i], b: POND_LOOP[(i + 1) % POND_LOOP.length], w: 3.4,
    }, 100 + i));
  }

  onProgress(0.3, 'Raising the academic blocks');
  for (const def of BUILDINGS) {
    const { group, collider } = createBuilding(def, world);
    world.buildings.add(group);
    world.colliders.push(collider);
  }
  await tick();

  onProgress(0.52, 'Hanging the main gate');
  const gate = createGate();
  gate.position.set(GATE.x, 0, GATE.z);
  gate.rotation.y = GATE.rot;
  world.group.add(gate);

  onProgress(0.6, 'Filling the ponds');
  const pond = buildPond(scene);
  world.water = pond.water;

  onProgress(0.66, 'Marking out the grounds');
  const sports = buildSports(scene);
  world.floodMat = sports.floodMat;
  buildAmphitheatre(scene);
  buildArrival(scene);
  buildVehicles(scene);
  buildBikeRacks(scene);
  buildWall(scene);
  await tick();

  onProgress(0.74, 'Planting the trees');
  const extraExclusions = [
    { minX: -300, maxX: 132, minZ: 94, maxZ: 224 },   // open central ground
    { minX: -500, maxX: -410, minZ: 100, maxZ: 172 }, // amphitheatre
    { minX: -570, maxX: -500, minZ: 40, maxZ: 120 },  // gate forecourt + parking
    { minX: -566, maxX: -544, minZ: 36, maxZ: 58 },   // security cabin
    { minX: -560, maxX: -528, minZ: 26, maxZ: 52 },   // entrance sign
    { minX: 430, maxX: 470, minZ: 226, maxZ: 256 },   // basketball
    { minX: 470, maxX: 500, minZ: 96, maxZ: 118 },    // volleyball
    { minX: 440, maxX: 464, minZ: 78, maxZ: 110 },    // practice nets
    { minX: 320, maxX: 365, minZ: 130, maxZ: 152 },   // hostel parking
  ];
  const trees = buildTrees(scene, world.colliders, extraExclusions);
  world.treePositions = trees.positions;
  await tick();

  onProgress(0.85, 'Hanging the lights');
  const lamps = buildLamps(scene);
  world.lampMat = lamps.headMat;
  buildStreetFurniture(scene);

  onProgress(0.92, 'Letting the students out');
  world.npcs = buildNPCs(scene, npcPaths());

  onProgress(0.96, 'Writing the signs');
  for (const b of BUILDINGS) {
    addLabel(world, scene, b.name, b.x, b.h + 6.2, b.z);
  }
  const extraHeights = {
    gate: 11, pond: 3, pond2: 3, cricket: 3.5, basketball: 2.6,
    volleyball: 2.4, cricketnets: 2, amphi: 6, lovers: 2.8,
    gym: 4, salon: 3, bistro: 3, abdakshin: 3, dining2: 4,
  };
  for (const l of ALL_LANDMARKS) {
    if (!l.w) addLabel(world, scene, l.name, l.x, extraHeights[l.id] || 4, l.z);
  }

  world.update = (dt, camera) => {
    if (world.water) {
      world.water.material.map.offset.x += dt * 0.004;
      world.water.material.map.offset.y += dt * 0.0025;
    }
    updateNPCs(world.npcs, dt);
    for (const l of world.labels) {
      const d = Math.hypot(l.x - camera.position.x, l.z - camera.position.z);
      const o = THREE.MathUtils.clamp((210 - d) / 70, 0, 1);
      l.sprite.material.opacity = o * 0.95;
      l.sprite.visible = o > 0.02;
      const s = l.base * (1 + Math.min(0.35, d / 700));
      l.sprite.scale.set(s, s / 4, 1);
    }
  };

  world.setNight = (windowLevel, lampLevel) => {
    for (const m of world.windowMats) m.emissiveIntensity = windowLevel;
    if (world.lampMat) world.lampMat.emissiveIntensity = lampLevel * 1.5;
    if (world.floodMat) world.floodMat.emissiveIntensity = lampLevel * 1.2;
  };

  onProgress(1, 'Ready');
  return world;
}

function addLabel(world, scene, name, x, y, z) {
  const tex = labelTexture(name);
  const mat = new THREE.SpriteMaterial({
    map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.position.set(x, y, z);
  const base = Math.min(13, 5.5 + name.length * 0.46);
  sp.scale.set(base, base / 4, 1);
  sp.renderOrder = 20;
  scene.add(sp);
  world.labels.push({ sprite: sp, x, z, base });
}
