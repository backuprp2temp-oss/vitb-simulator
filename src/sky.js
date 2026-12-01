import * as THREE from 'three';
import { TIMES } from './config.js';
import { cloudTexture } from './textures.js';

// ---------------------------------------------------------------------------
// Gradient sky, sun, stars, clouds, fog and the three time-of-day presets.
// ---------------------------------------------------------------------------

const VERT = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_Position.z = gl_Position.w;
  }
`;

const FRAG = /* glsl */`
  uniform vec3 topColor;
  uniform vec3 horizonColor;
  uniform vec3 bottomColor;
  uniform vec3 sunColor;
  uniform vec3 sunDirection;
  uniform float stars;
  varying vec3 vDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = dir.y;
    vec3 col = mix(horizonColor, topColor, smoothstep(0.0, 0.55, h));
    col = mix(bottomColor, col, smoothstep(-0.3, 0.03, h));

    float sd = max(dot(dir, normalize(sunDirection)), 0.0);
    col += sunColor * pow(sd, 1200.0) * 3.0;
    col += sunColor * pow(sd, 10.0) * 0.16;

    if (stars > 0.001 && h > 0.0) {
      vec3 p = floor(dir * 520.0);
      float n = hash(p);
      float twinkle = smoothstep(0.9955, 1.0, n);
      col += vec3(0.88, 0.93, 1.0) * twinkle * stars * 1.35 * smoothstep(0.0, 0.16, h);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

function hex(c) { return new THREE.Color(c); }

export class Sky {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;

    const day = TIMES.day;
    this.cur = {
      top: hex(day.top), horizon: hex(day.horizon), bottom: hex(day.bottom),
      sunColor: hex(day.sunColor), sunDir: new THREE.Vector3(...day.sunDir).normalize(),
      sunIntensity: day.sunIntensity, hemiSky: hex(day.hemiSky), hemiGround: hex(day.hemiGround),
      hemiIntensity: day.hemiIntensity, ambient: day.ambient, fog: hex(day.fog),
      fogDensity: day.fogDensity, exposure: day.exposure, stars: day.stars,
      window: day.window, lamp: day.lamp, cloud: hex(day.cloud),
    };
    this.target = this.cur;
    this.key = 'day';

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: this.cur.top.clone() },
        horizonColor: { value: this.cur.horizon.clone() },
        bottomColor: { value: this.cur.bottom.clone() },
        sunColor: { value: this.cur.sunColor.clone() },
        sunDirection: { value: this.cur.sunDir.clone() },
        stars: { value: this.cur.stars },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), this.material);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    scene.add(this.dome);

    scene.fog = new THREE.FogExp2(this.cur.fog.getHex(), this.cur.fogDensity);

    this.hemi = new THREE.HemisphereLight(this.cur.hemiSky.getHex(), this.cur.hemiGround.getHex(), this.cur.hemiIntensity);
    scene.add(this.hemi);

    this.ambient = new THREE.AmbientLight(0xffffff, this.cur.ambient);
    scene.add(this.ambient);

    this.sun = new THREE.DirectionalLight(this.cur.sunColor.getHex(), this.cur.sunIntensity);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 10;
    this.sun.shadow.camera.far = 620;
    this.sun.shadow.camera.left = -170;
    this.sun.shadow.camera.right = 170;
    this.sun.shadow.camera.top = 170;
    this.sun.shadow.camera.bottom = -170;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.06;
    scene.add(this.sun);
    scene.add(this.sun.target);

    // clouds
    this.clouds = [];
    const tex = cloudTexture();
    const rnd = (() => { let s = 1234; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex, transparent: true, opacity: 0.55, depthWrite: false, fog: false, color: this.cur.cloud.getHex(),
      });
      const sp = new THREE.Sprite(mat);
      const r = 380 + rnd() * 900;
      const a = rnd() * Math.PI * 2;
      sp.position.set(Math.cos(a) * r, 150 + rnd() * 190, Math.sin(a) * r);
      const s = 140 + rnd() * 220;
      sp.scale.set(s, s * 0.42, 1);
      sp.userData.speed = 1.2 + rnd() * 2.4;
      sp.renderOrder = -5;
      scene.add(sp);
      this.clouds.push(sp);
    }

    this.renderer.toneMappingExposure = this.cur.exposure;
  }

  setPreset(key, instant = false) {
    const p = TIMES[key];
    if (!p) return;
    this.key = key;
    this.target = {
      top: hex(p.top), horizon: hex(p.horizon), bottom: hex(p.bottom),
      sunColor: hex(p.sunColor), sunDir: new THREE.Vector3(...p.sunDir).normalize(),
      sunIntensity: p.sunIntensity, hemiSky: hex(p.hemiSky), hemiGround: hex(p.hemiGround),
      hemiIntensity: p.hemiIntensity, ambient: p.ambient, fog: hex(p.fog),
      fogDensity: p.fogDensity, exposure: p.exposure, stars: p.stars,
      window: p.window, lamp: p.lamp, cloud: hex(p.cloud),
    };
    if (instant) {
      for (const k of Object.keys(this.cur)) {
        if (this.cur[k]?.isColor || this.cur[k]?.isVector3) this.cur[k].copy(this.target[k]);
        else this.cur[k] = this.target[k];
      }
      this.apply();
    }
  }

  apply() {
    const u = this.material.uniforms;
    u.topColor.value.copy(this.cur.top);
    u.horizonColor.value.copy(this.cur.horizon);
    u.bottomColor.value.copy(this.cur.bottom);
    u.sunColor.value.copy(this.cur.sunColor);
    u.sunDirection.value.copy(this.cur.sunDir);
    u.stars.value = this.cur.stars;

    this.scene.fog.color.copy(this.cur.fog);
    this.scene.fog.density = this.cur.fogDensity;
    this.hemi.color.copy(this.cur.hemiSky);
    this.hemi.groundColor.copy(this.cur.hemiGround);
    this.hemi.intensity = this.cur.hemiIntensity;
    this.ambient.intensity = this.cur.ambient;
    this.sun.color.copy(this.cur.sunColor);
    this.sun.intensity = this.cur.sunIntensity;
    this.renderer.toneMappingExposure = this.cur.exposure;
    for (const c of this.clouds) c.material.color.copy(this.cur.cloud);
  }

  update(dt, focus) {
    const k = 1 - Math.exp(-dt * 2.4);
    for (const key of Object.keys(this.cur)) {
      const a = this.cur[key];
      const b = this.target[key];
      if (a?.isColor) a.lerp(b, k);
      else if (a?.isVector3) a.lerp(b, k).normalize();
      else this.cur[key] += (b - this.cur[key]) * k;
    }
    this.apply();

    if (focus) {
      this.sun.position.set(focus.x + this.cur.sunDir.x * 280, this.cur.sunDir.y * 280, focus.z + this.cur.sunDir.z * 280);
      this.sun.target.position.set(focus.x, 0, focus.z);
      this.sun.target.updateMatrixWorld();
      this.dome.position.set(focus.x, 0, focus.z);
    }

    for (const c of this.clouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 1400) c.position.x = -1400;
    }
  }
}
