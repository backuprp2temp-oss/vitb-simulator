import * as THREE from 'three';
import { PLAYER, BOUNDS, PONDS, SPAWN, CAMPUS_POLY } from './config.js';
import { animateAvatar } from './avatar.js';

// ---------------------------------------------------------------------------
// Third-person / first-person controller with AABB/OBB + pond collision.
// ---------------------------------------------------------------------------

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

function segAABB(x0, z0, x1, z1, b, pad = 0.25) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  let tmin = 0;
  let tmax = 1;
  const axes = [
    [x0, dx, b.minX - pad, b.maxX + pad],
    [z0, dz, b.minZ - pad, b.maxZ + pad],
  ];
  for (const [o, d, lo, hi] of axes) {
    if (Math.abs(d) < 1e-6) {
      if (o < lo || o > hi) return null;
    } else {
      let t1 = (lo - o) / d;
      let t2 = (hi - o) / d;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
  }
  return tmin;
}

export class Player {
  constructor({ camera, canvas, colliders, avatar, scene }) {
    this.camera = camera;
    this.canvas = canvas;
    this.colliders = colliders;
    this.avatar = avatar;
    this.scene = scene;

    this.pos = new THREE.Vector3(SPAWN.x, 0, SPAWN.z);
    this.yaw = SPAWN.yaw;
    this.pitch = 0.22;
    this.dist = 6.4;
    this.firstPerson = false;
    this.vy = 0;
    this.grounded = true;
    this.enabled = false;
    this.moving = false;
    this.walkPhase = 0;
    this.joystick = { x: 0, y: 0 };
    this.keys = Object.create(null);
    this.camPos = new THREE.Vector3();
    this.lookTarget = new THREE.Vector3();
    this.snapCamera = true;
    this.isTouch = matchMedia('(pointer: coarse)').matches;

    this._bind();
    this.updateAvatar(0);
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      this.keys[e.code] = true;
      if (e.code === 'Space') {
        e.preventDefault();
        if (this.grounded) {
          this.vy = PLAYER.jump;
          this.grounded = false;
        }
      }
      if (e.code === 'KeyV') this.setFirstPerson(!this.firstPerson);
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
    window.addEventListener('blur', () => {
      this.keys = Object.create(null);
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.pointerType === 'touch') return;
      if (document.pointerLockElement !== this.canvas) {
        this.requestLock();
      }
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    window.addEventListener('pointerup', () => { this.dragging = false; });
    window.addEventListener('pointermove', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement === this.canvas) {
        this.applyLook(e.movementX || 0, e.movementY || 0);
      } else if (this.dragging && e.pointerType !== 'touch') {
        this.applyLook(e.clientX - this.lastX, e.clientY - this.lastY);
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      }
    });

    this.canvas.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this.dist = THREE.MathUtils.clamp(this.dist + e.deltaY * 0.006, 2.6, 15);
    }, { passive: false });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      this.onLockChange?.(this.locked);
    });
  }

  requestLock() {
    if (this.isTouch) return;
    try {
      const p = this.canvas.requestPointerLock?.();
      if (p && typeof p.catch === 'function') p.catch(() => { /* drag-to-look still works */ });
    } catch { /* browsers can refuse; drag-to-look still works */ }
  }

  setEnabled(v) {
    this.enabled = v;
    if (!v) {
      this.keys = Object.create(null);
      this.joystick.x = 0;
      this.joystick.y = 0;
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    }
  }

  setFirstPerson(v) {
    this.firstPerson = v;
    if (this.avatar) this.avatar.group.visible = !v;
    this.snapCamera = true;
    this.onViewChange?.(v);
  }

  applyLook(dx, dy) {
    this.yaw -= dx * 0.0024;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0022, -0.42, 1.12);
  }

  setJoystick(x, y) {
    this.joystick.x = x;
    this.joystick.y = y;
  }

  setAvatar(avatar) {
    if (this.avatar) this.avatar.group.removeFromParent();
    this.avatar = avatar;
    if (avatar) {
      avatar.group.visible = !this.firstPerson;
      avatar.group.position.set(this.pos.x, this.pos.y || 0, this.pos.z);
      this.scene.add(avatar.group);
    }
    this.snapCamera = true;
  }

  blocked(x, z) {
    const r = PLAYER.radius;
    if (x < BOUNDS.minX + 2 || x > BOUNDS.maxX - 2 || z < BOUNDS.minZ + 2 || z > BOUNDS.maxZ - 2) return true;
    if (!pointInPoly(x, z, CAMPUS_POLY)) return true;
    for (const c of this.colliders) {
      if (x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) {
        if (c.poly) {
          if (pointInPoly(x, z, c.poly) || distToPoly(x, z, c.poly) < r) return true;
        } else if (c.obb) {
          const dx = x - c.obb.x;
          const dz = z - c.obb.z;
          const co = Math.cos(c.obb.rot);
          const si = Math.sin(c.obb.rot);
          const lx = dx * co - dz * si;
          const lz = dx * si + dz * co;
          if (Math.abs(lx) < c.obb.w + r && Math.abs(lz) < c.obb.d + r) return true;
        } else {
          return true;
        }
      }
    }
    for (const pond of PONDS) {
      if (pointInPoly(x, z, pond.pts) || distToPoly(x, z, pond.pts) < 1.2) return true;
    }
    return false;
  }

  update(dt) {
    if (!this.enabled) return;
    const keys = this.keys;
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + this.joystick.y;
    let s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + this.joystick.x;
    const mag = Math.hypot(f, s);
    if (mag > 1) { f /= mag; s /= mag; }
    this.moving = Math.hypot(f, s) > 0.06;

    const running = !!(keys.ShiftLeft || keys.ShiftRight);
    const speed = (running ? PLAYER.run : PLAYER.walk) * Math.min(1, Math.hypot(f, s));

    if (this.moving) {
      const fx = Math.sin(this.yaw);
      const fz = Math.cos(this.yaw);
      const rx = -Math.cos(this.yaw);
      const rz = Math.sin(this.yaw);
      let vx = fx * f + rx * s;
      let vz = fz * f + rz * s;
      const len = Math.hypot(vx, vz) || 1;
      vx = (vx / len) * speed;
      vz = (vz / len) * speed;

      const nx = this.pos.x + vx * dt;
      const nz = this.pos.z + vz * dt;
      if (!this.blocked(nx, this.pos.z)) this.pos.x = nx;
      if (!this.blocked(this.pos.x, nz)) this.pos.z = nz;

      const targetYaw = Math.atan2(vx, vz);
      // turn the body, not the camera yaw
      if (this.avatar) {
        let bd = targetYaw - this.avatar.group.rotation.y;
        bd = ((bd % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        if (bd > Math.PI) bd -= Math.PI * 2;
        this.avatar.group.rotation.y += bd * Math.min(1, dt * 12);
      }
      this.walkPhase += speed * dt * 1.45;
    } else {
      this.walkPhase += dt * 1.6;
    }

    // gravity / jump
    this.pos.y += this.vy * dt;
    this.vy -= PLAYER.gravity * dt;
    if (this.pos.y <= 0) {
      this.pos.y = 0;
      this.vy = 0;
      this.grounded = true;
    }

    this.updateAvatar(dt);
    this.updateCamera(dt);
  }

  updateAvatar(dt) {
    if (!this.avatar) return;
    this.avatar.group.position.set(this.pos.x, this.pos.y || 0, this.pos.z);
    if (!this.moving) {
      // idle breathing
    }
    animateAvatar(this.avatar, this.walkPhase, this.moving, dt, this.grounded);
  }

  updateCamera(dt) {
    const cam = this.camera;
    const headY = (this.pos.y || 0) + PLAYER.height;

    if (this.firstPerson) {
      const bob = this.moving && this.grounded ? Math.sin(this.walkPhase * 2) * 0.025 : 0;
      cam.position.set(this.pos.x, headY + bob - 0.06, this.pos.z);
      const cp = Math.cos(this.pitch);
      this.lookTarget.set(
        cam.position.x + Math.sin(this.yaw) * cp,
        cam.position.y - Math.sin(this.pitch),
        cam.position.z + Math.cos(this.yaw) * cp,
      );
      cam.lookAt(this.lookTarget);
      this.snapCamera = false;
      return;
    }

    const target = this.lookTarget.set(this.pos.x, headY - 0.1, this.pos.z);
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const dx = -Math.sin(this.yaw) * cp * this.dist;
    const dz = -Math.cos(this.yaw) * cp * this.dist;
    let dy = sp * this.dist + 0.45;
    let desired = new THREE.Vector3(target.x + dx, target.y + dy, target.z + dz);
    if (desired.y < 0.8) desired.y = 0.8;

    // pull the camera in if a building is between it and the player
    let tHit = 1;
    for (const c of this.colliders) {
      const t = segAABB(target.x, target.z, desired.x, desired.z, c, 0.3);
      if (t !== null && t > 0.02 && t < tHit) tHit = t;
    }
    if (tHit < 1) {
      desired.set(
        target.x + (desired.x - target.x) * tHit * 0.92,
        target.y + (desired.y - target.y) * tHit * 0.92,
        target.z + (desired.z - target.z) * tHit * 0.92,
      );
      if (desired.y < 0.8) desired.y = 0.8;
    }

    if (this.snapCamera) {
      this.camPos.copy(desired);
      this.snapCamera = false;
    } else {
      const k = 1 - Math.exp(-dt * 16);
      this.camPos.lerp(desired, k);
    }
    cam.position.copy(this.camPos);
    cam.lookAt(target);
  }

  teleport(x, z, yaw) {
    this.pos.set(x, 0, z);
    this.vy = 0;
    this.grounded = true;
    if (typeof yaw === 'number') this.yaw = yaw;
    this.snapCamera = true;
    this.updateAvatar(0);
    this.updateCamera(1 / 60);
  }

  forward() {
    return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) };
  }
}
