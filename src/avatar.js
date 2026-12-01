import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Low-poly student avatar. Rebuilt whenever the character is customised.
// ---------------------------------------------------------------------------

export const LOOK_DEFAULT = {
  skin: '#c68642',
  hair: '#16181d',
  shirt: '#123a7a',
  pants: '#1f2937',
  shoes: '#f3f4f6',
  bag: '#f59e0b',
  cap: false,
  name: 'Student',
};

export const SWATCHES = {
  skin: ['#f1c27d', '#e0ac69', '#c68642', '#a86b3c', '#8d5524', '#5c3a21'],
  hair: ['#16181d', '#2b1b12', '#4a2c1a', '#7c4a24', '#b06a3b', '#d1d5db', '#6b21a8'],
  shirt: ['#123a7a', '#f3f4f6', '#d93a2b', '#0f766e', '#eab308', '#111827', '#7c3aed', '#f97316'],
  pants: ['#1f2937', '#111827', '#374151', '#1e3a8a', '#78716c', '#3f3f46'],
  shoes: ['#f3f4f6', '#111827', '#dc2626', '#2563eb', '#ca8a04'],
  bag: ['#f59e0b', '#111827', '#123a7a', '#16a34a', '#db2777', '#e5e7eb'],
};

export function createAvatar(look = LOOK_DEFAULT) {
  const g = new THREE.Group();
  const mats = {
    skin: new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.85 }),
    hair: new THREE.MeshStandardMaterial({ color: look.hair, roughness: 1 }),
    shirt: new THREE.MeshStandardMaterial({ color: look.shirt, roughness: 0.85 }),
    pants: new THREE.MeshStandardMaterial({ color: look.pants, roughness: 0.9 }),
    shoes: new THREE.MeshStandardMaterial({ color: look.shoes, roughness: 0.7 }),
    bag: new THREE.MeshStandardMaterial({ color: look.bag, roughness: 0.85 }),
    cap: new THREE.MeshStandardMaterial({ color: look.shirt, roughness: 0.8 }),
  };

  const legs = [];
  for (const sx of [-0.11, 0.11]) {
    const leg = new THREE.Group();
    leg.position.set(sx, 0.92, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.48, 0.19), mats.pants);
    thigh.position.y = -0.24;
    leg.add(thigh);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.17), mats.pants);
    shin.position.y = -0.63;
    leg.add(shin);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.3), mats.shoes);
    shoe.position.set(0, -0.86, 0.06);
    leg.add(shoe);
    leg.traverse((o) => { o.castShadow = true; });
    g.add(leg);
    legs.push(leg);
  }

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.3), mats.shirt);
  torso.position.y = 1.27;
  torso.castShadow = true;
  g.add(torso);

  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.29), mats.pants);
  hips.position.y = 0.94;
  g.add(hips);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.1, 8), mats.skin);
  neck.position.y = 1.61;
  g.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), mats.skin);
  head.position.y = 1.79;
  head.scale.set(1, 1.08, 0.95);
  head.castShadow = true;
  g.add(head);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    mats.hair,
  );
  hair.position.y = 1.81;
  hair.scale.set(1, 1.05, 1);
  g.add(hair);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.4 });
  for (const sx of [-0.07, 0.07]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeMat);
    eye.position.set(sx, 1.81, 0.178);
    g.add(eye);
  }

  if (look.cap) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.cap);
    dome.position.y = 1.84;
    g.add(dome);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.2), mats.cap);
    brim.position.set(0, 1.83, 0.2);
    g.add(brim);
  }

  const arms = [];
  for (const sx of [-0.34, 0.34]) {
    const arm = new THREE.Group();
    arm.position.set(sx, 1.48, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 0.19), mats.shirt);
    sleeve.position.y = -0.1;
    arm.add(sleeve);
    const limb = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.42, 0.14), mats.skin);
    limb.position.y = -0.42;
    arm.add(limb);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), mats.skin);
    hand.position.y = -0.64;
    arm.add(hand);
    arm.traverse((o) => { o.castShadow = true; });
    g.add(arm);
    arms.push(arm);
  }

  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.2), mats.bag);
  bag.position.set(0, 1.28, -0.24);
  bag.castShadow = true;
  g.add(bag);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.04), mats.bag);
  strap.position.set(-0.16, 1.36, -0.03);
  strap.rotation.z = 0.35;
  g.add(strap);

  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return { group: g, legs, arms, torso, head, mats };
}

export function animateAvatar(av, phase, moving, dt, grounded = true) {
  const swing = moving ? Math.sin(phase) * 0.62 : Math.sin(phase * 0.3) * 0.02;
  av.legs[0].rotation.x = swing;
  av.legs[1].rotation.x = -swing;
  av.arms[0].rotation.x = -swing * 0.75;
  av.arms[1].rotation.x = swing * 0.75;
  if (!grounded) {
    av.legs[0].rotation.x = -0.35;
    av.legs[1].rotation.x = 0.25;
    av.arms[0].rotation.x = -1.6;
    av.arms[1].rotation.x = -1.6;
  }
  const bob = moving && grounded ? Math.abs(Math.sin(phase)) * 0.035 : 0;
  av.torso.position.y = 1.27 + bob;
  av.head.position.y = 1.79 + bob;
}

export function disposeAvatar(av) {
  if (!av) return;
  av.group.traverse((o) => {
    if (o.isMesh) {
      o.geometry?.dispose?.();
    }
  });
  Object.values(av.mats).forEach((m) => m.dispose?.());
  av.group.removeFromParent();
}

// --- 2D preview -------------------------------------------------------------

function roundRect(x, rx, ry, w, h, r) {
  x.beginPath();
  x.moveTo(rx + r, ry);
  x.arcTo(rx + w, ry, rx + w, ry + h, r);
  x.arcTo(rx + w, ry + h, rx, ry + h, r);
  x.arcTo(rx, ry + h, rx, ry, r);
  x.arcTo(rx, ry, rx + w, ry, r);
  x.closePath();
}

export function drawAvatarPreview(canvas, look) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || 260;
  const h = canvas.clientHeight || 340;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const x = canvas.getContext('2d');
  x.scale(dpr, dpr);
  x.clearRect(0, 0, w, h);

  const cx = w / 2;
  const scale = Math.min(w / 240, h / 340);
  const top = h * 0.06;

  // shadow
  x.fillStyle = 'rgba(0,0,0,0.28)';
  x.beginPath();
  x.ellipse(cx, top + 322 * scale, 62 * scale, 12 * scale, 0, 0, 6.29);
  x.fill();

  // legs
  x.fillStyle = look.pants;
  roundRect(x, cx - 34 * scale, top + 214 * scale, 28 * scale, 92 * scale, 8 * scale); x.fill();
  roundRect(x, cx + 6 * scale, top + 214 * scale, 28 * scale, 92 * scale, 8 * scale); x.fill();
  // shoes
  x.fillStyle = look.shoes;
  roundRect(x, cx - 38 * scale, top + 296 * scale, 34 * scale, 18 * scale, 7 * scale); x.fill();
  roundRect(x, cx + 4 * scale, top + 296 * scale, 34 * scale, 18 * scale, 7 * scale); x.fill();

  // arms
  x.fillStyle = look.skin;
  roundRect(x, cx - 68 * scale, top + 128 * scale, 18 * scale, 84 * scale, 9 * scale); x.fill();
  roundRect(x, cx + 50 * scale, top + 128 * scale, 18 * scale, 84 * scale, 9 * scale); x.fill();
  // sleeves
  x.fillStyle = look.shirt;
  roundRect(x, cx - 70 * scale, top + 118 * scale, 22 * scale, 42 * scale, 10 * scale); x.fill();
  roundRect(x, cx + 48 * scale, top + 118 * scale, 22 * scale, 42 * scale, 10 * scale); x.fill();

  // torso
  x.fillStyle = look.shirt;
  roundRect(x, cx - 48 * scale, top + 118 * scale, 96 * scale, 108 * scale, 16 * scale); x.fill();
  // bag strap
  x.strokeStyle = look.bag;
  x.lineWidth = 9 * scale;
  x.beginPath();
  x.moveTo(cx - 30 * scale, top + 122 * scale);
  x.lineTo(cx + 20 * scale, top + 222 * scale);
  x.stroke();

  // neck
  x.fillStyle = look.skin;
  roundRect(x, cx - 11 * scale, top + 100 * scale, 22 * scale, 24 * scale, 8 * scale); x.fill();

  // head
  x.fillStyle = look.skin;
  x.beginPath();
  x.ellipse(cx, top + 76 * scale, 40 * scale, 46 * scale, 0, 0, 6.29);
  x.fill();

  // hair
  x.fillStyle = look.hair;
  x.beginPath();
  x.ellipse(cx, top + 58 * scale, 42 * scale, 34 * scale, 0, Math.PI, 0);
  x.fill();
  x.beginPath();
  x.ellipse(cx - 34 * scale, top + 76 * scale, 9 * scale, 24 * scale, 0, 0, 6.29);
  x.fill();
  x.beginPath();
  x.ellipse(cx + 34 * scale, top + 76 * scale, 9 * scale, 24 * scale, 0, 0, 6.29);
  x.fill();

  if (look.cap) {
    x.fillStyle = look.shirt;
    x.beginPath();
    x.ellipse(cx, top + 52 * scale, 44 * scale, 26 * scale, 0, Math.PI, 0);
    x.fill();
    roundRect(x, cx - 30 * scale, top + 50 * scale, 64 * scale, 10 * scale, 5 * scale);
    x.fill();
  }

  // face
  x.fillStyle = '#14161a';
  x.beginPath(); x.arc(cx - 14 * scale, top + 80 * scale, 3.4 * scale, 0, 6.29); x.fill();
  x.beginPath(); x.arc(cx + 14 * scale, top + 80 * scale, 3.4 * scale, 0, 6.29); x.fill();
  x.strokeStyle = 'rgba(40,20,10,0.45)';
  x.lineWidth = 2 * scale;
  x.beginPath();
  x.arc(cx, top + 88 * scale, 10 * scale, 0.25, Math.PI - 0.25);
  x.stroke();
}
