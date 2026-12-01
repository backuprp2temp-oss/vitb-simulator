import './style.css';
import * as THREE from 'three';
import { BOUNDS, SPAWN, TIMES, TIME_ORDER, PLAYER, POND } from './config.js';
import { buildWorld } from './world.js';
import { Sky } from './sky.js';
import { UI } from './ui.js';
import { createAvatar, disposeAvatar } from './avatar.js';
import { Player } from './player.js';

// ---------------------------------------------------------------------------
// Boot, main loop, interaction glue.
// ---------------------------------------------------------------------------

async function boot() {
  const ui = new UI();
  const canvas = document.querySelector('#scene');

  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) {
    ui.setBoot(1, 'This browser has no WebGL 2, which the simulator needs. Try a newer Chrome, Edge, Firefox or Safari.');
    return;
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 3200);
  camera.position.set(240, 150, 300);
  camera.lookAt(0, 8, 20);

  const sky = new Sky(scene, renderer);

  ui.setBoot(0.02, 'Surveying the site');

  let world;
  try {
    world = await buildWorld(scene, (p, note) => {
      ui.setBoot(p, note);
      ui.setStatus(note);
    });
  } catch (err) {
    console.error(err);
    ui.setBoot(1, `Could not build the campus: ${String(err?.message || err).slice(0, 160)}`);
    return;
  }

  const avatar = createAvatar(ui.look);
  avatar.group.position.set(SPAWN.x, 0, SPAWN.z);
  scene.add(avatar.group);

  const player = new Player({
    camera, canvas, colliders: world.colliders, avatar, scene,
  });

  // handy for debugging in the console
  window.__vitb = { scene, camera, renderer, world, player, sky, ui };

  const isTouch = matchMedia('(pointer: coarse)').matches;
  let playing = false;
  let paused = false;
  let timeIdx = 0;
  let nearLandmark = null;

  // --- helpers --------------------------------------------------------------

  function landmarkDistance(l) {
    if (l.w) {
      const dx = Math.max(Math.abs(player.pos.x - l.x) - l.w / 2, 0);
      const dz = Math.max(Math.abs(player.pos.z - l.z) - l.d / 2, 0);
      return Math.hypot(dx, dz);
    }
    return Math.hypot(player.pos.x - l.x, player.pos.z - l.z);
  }

  function landmarkLimit(l) {
    if (l.r) return l.r;
    return l.w ? 15 : 26;
  }

  function nearestLandmark() {
    let best = null;
    let bestD = Infinity;
    for (const l of world.landmarks) {
      const d = landmarkDistance(l);
      if (d < bestD) { bestD = d; best = l; }
    }
    return best && bestD <= landmarkLimit(best) ? best : null;
  }

  function clearOfTrees(tx, tz) {
    for (const [px, pz] of world.treePositions || []) {
      if (Math.abs(px - tx) < 2.6 && Math.abs(pz - tz) < 2.6) return false;
    }
    return true;
  }

  function freeSpot(x, z) {
    if (!player.blocked(x, z) && clearOfTrees(x, z)) return { x, z };
    for (let r = 4; r <= 90; r += 4) {
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        const nx = x + Math.cos(ang) * r;
        const nz = z + Math.sin(ang) * r;
        if (!player.blocked(nx, nz) && clearOfTrees(nx, nz)) return { x: nx, z: nz };
      }
    }
    return { x: SPAWN.x, z: SPAWN.z };
  }

  function spotFor(l) {
    if (l.id === 'pond') {
      const p = freeSpot(l.x, POND.maxZ + 26);
      return { ...p, yaw: Math.PI };
    }
    const hw = (l.w || 0) / 2;
    const hd = (l.d || 0) / 2;
    const pad = 15;
    const candidates = [
      [l.x, l.z + hd + pad],
      [l.x, l.z - hd - pad],
      [l.x + hw + pad, l.z],
      [l.x - hw - pad, l.z],
      [l.x + hw + pad, l.z + hd + pad],
      [l.x - hw - pad, l.z + hd + pad],
      [l.x + hw + pad, l.z - hd - pad],
      [l.x - hw - pad, l.z - hd - pad],
    ];
    for (const [x, z] of candidates) {
      if (!player.blocked(x, z) && clearOfTrees(x, z)) {
        return { x, z, yaw: Math.atan2(l.x - x, l.z - z) };
      }
    }
    const p = freeSpot(l.x, l.z);
    return { ...p, yaw: Math.atan2(l.x - p.x, l.z - p.z) };
  }

  function teleportToLandmark(l) {
    const spot = spotFor(l);
    player.teleport(spot.x, spot.z, spot.yaw);
    ui.toast(`Walking to ${l.name}`);
  }

  function cycleTime() {
    timeIdx = (timeIdx + 1) % TIME_ORDER.length;
    const key = TIME_ORDER[timeIdx];
    const t = TIMES[key];
    sky.setPreset(key);
    ui.setTimeLabel(t.label, key === 'day' ? '☀' : key === 'golden' ? '◐' : '☾');
    ui.setClock(key === 'day' ? '10:24' : key === 'golden' ? '17:42' : '21:06');
    const msg = key === 'day'
      ? 'Morning again. The studios are filling up.'
      : key === 'golden'
        ? 'Golden hour. The pond is the place to be.'
        : 'Night. The campus lights are on.';
    ui.toast(msg);
  }

  function startGame(landmark = null) {
    if (playing) {
      if (landmark) teleportToLandmark(landmark);
      return;
    }
    playing = true;
    player.requestLock();
    ui.flash(() => {
      ui.hideTitle();
      ui.showHUD();
      ui.showTouch(isTouch);
      ui.setFirstPerson(player.firstPerson);
      player.setEnabled(true);
      if (landmark) {
        teleportToLandmark(landmark);
      } else {
        player.teleport(SPAWN.x, SPAWN.z, SPAWN.yaw);
        ui.toast(isTouch ? 'Drag to look · use the stick to walk' : 'Click the scene to look around · WASD to walk', 3800);
      }
      ui.setLockHint(!isTouch && !player.locked);
    });
  }

  function applyLook(look) {
    const old = player.avatar;
    const next = createAvatar(look);
    if (old) {
      next.group.position.copy(old.group.position);
      next.group.rotation.copy(old.group.rotation);
    }
    player.setAvatar(next);
    disposeAvatar(old);
  }

  // --- wiring ---------------------------------------------------------------

  ui.handlers = {
    play: () => startGame(),
    teleport: (l) => {
      if (!playing) startGame(l);
      else teleportToLandmark(l);
    },
    teleportTo: (x, z) => {
      const spot = freeSpot(x, z);
      player.teleport(spot.x, spot.z, player.yaw);
      ui.toast('Walked to a new spot');
    },
    setPaused: (p) => {
      paused = p;
      player.setEnabled(playing && !paused);
      // overlays clear the floating prompt, so force the next frame to rebuild it
      nearLandmark = undefined;
      if (!paused && playing) ui.setLockHint(!player.locked && !isTouch);
    },
    time: () => cycleTime(),
    look: (dx, dy) => player.applyLook(dx, dy),
    jump: () => {
      if (!playing || paused || !player.grounded) return;
      player.vy = PLAYER.jump;
      player.grounded = false;
    },
    interact: () => {
      if (!playing || paused) return;
      const l = promptLandmark() || nearestLandmark();
      if (l) ui.showInfo(l);
    },
    joystick: (x, y) => player.setJoystick(x, y),
    onLookChange: (look) => applyLook(look),
  };

  player.onViewChange = (fp) => ui.setFirstPerson(fp);
  player.onLockChange = (locked) => {
    ui.setLockHint(playing && !locked && !paused && !isTouch);
  };
  ui.setFirstPerson(false);
  ui.setTimeLabel('Day', '☀');
  ui.setClock('10:24');

  window.addEventListener('keydown', (e) => {
    if (!playing) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    switch (e.code) {
      case 'KeyE':
        if (!paused) {
          const l = promptLandmark() || nearestLandmark();
          if (l) ui.showInfo(l);
        }
        break;
      case 'KeyM':
        ui.toggleMap();
        break;
      case 'KeyL':
        ui.toggleExplore();
        break;
      case 'KeyH':
        ui.openHelp();
        break;
      case 'KeyC':
        ui.openCustomize();
        break;
      case 'KeyT':
        cycleTime();
        break;
      default:
        break;
    }
  });

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  }
  window.addEventListener('resize', onResize);

  function inView(l) {
    const dx = l.x - player.pos.x;
    const dz = l.z - player.pos.z;
    const len = Math.hypot(dx, dz);
    if (len < 9) return true;
    const f = player.forward();
    return (dx / len) * f.x + (dz / len) * f.z > 0.1;
  }

  function promptLandmark() {
    let best = null;
    let bestD = Infinity;
    for (const l of world.landmarks) {
      const d = landmarkDistance(l);
      if (d > landmarkLimit(l) || !inView(l)) continue;
      if (d < bestD) { best = l; bestD = d; }
    }
    return best;
  }

  function updateInteraction() {
    if (!playing || paused) return;
    const next = promptLandmark();
    if (next !== nearLandmark) {
      nearLandmark = next;
      ui.setPrompt(next ? `Explore ${next.name}` : null);
    }
  }

  // --- loop -----------------------------------------------------------------

  const clock = new THREE.Clock();
  let elapsed = 0;
  let fpsAcc = 0;
  let fpsFrames = 0;

  renderer.setAnimationLoop(() => {
    const raw = clock.getDelta();
    const dt = Math.min(0.1, raw);
    elapsed += dt;

    if (playing) {
      player.update(dt);
      sky.update(dt, player.pos);
      world.setNight(sky.cur.window, sky.cur.lamp);
      world.update(dt, camera);
      updateInteraction();
      ui.update(player, dt);
    } else {
      const a = elapsed * 0.035 + 0.9;
      const r = 520;
      camera.position.set(
        Math.cos(a) * r - 40,
        235 + Math.sin(elapsed * 0.12) * 16,
        Math.sin(a) * r + 15,
      );
      camera.lookAt(-40, 8, 10);
      sky.update(dt, { x: 0, z: 0 });
      world.setNight(sky.cur.window, sky.cur.lamp);
      world.update(dt, camera);
      ui.update(player, dt);
    }

    fpsAcc += raw;
    fpsFrames += 1;
    if (fpsAcc > 0.5) {
      ui.setFps(fpsFrames / fpsAcc);
      fpsAcc = 0;
      fpsFrames = 0;
    }

    renderer.render(scene, camera);
  });

  ui.setBoot(1, 'Ready');
  ui.finishBoot();
  setTimeout(() => ui.showTitle(), 400);
}

boot().catch((err) => {
  console.error(err);
  const note = document.querySelector('#bootNote');
  if (note) note.textContent = `Could not start the simulator: ${String(err?.message || err).slice(0, 160)}`;
});
