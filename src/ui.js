import { drawMap, mapToWorld } from './minimap.js';
import { drawAvatarPreview, SWATCHES, LOOK_DEFAULT } from './avatar.js';
import { ALL_LANDMARKS, BOUNDS } from './config.js';

// ---------------------------------------------------------------------------
// All DOM behaviour: boot, title, HUD, directory, info cards, map, character.
// ---------------------------------------------------------------------------

const CAT = {
  academic: { label: 'Academic', color: '#4f8ef7' },
  residential: { label: 'Residences', color: '#e0a458' },
  sports: { label: 'Sport', color: '#3ecf9a' },
  food: { label: 'Food & services', color: '#ff9f43' },
  amenity: { label: 'Campus', color: '#b07cff' },
  nature: { label: 'Outdoors', color: '#3f9e6a' },
  gate: { label: 'Arrival', color: '#66d9ff' },
};

const CAT_ORDER = ['academic', 'residential', 'sports', 'food', 'amenity', 'nature', 'gate'];

const RANDOM_NAMES = ['Aarav', 'Ishita', 'Kabir', 'Meera', 'Rohan', 'Sana', 'Vihaan', 'Ananya', 'Dev', 'Nisha', 'Arjun', 'Tara'];

function fmtDist(m) {
  if (m < 10) return 'here';
  if (m < 1000) return `${Math.round(m / 5) * 5} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

function landmarkDistance(l, pos) {
  if (!pos) return 0;
  if (l.w) {
    const dx = Math.max(Math.abs(pos.x - l.x) - l.w / 2, 0);
    const dz = Math.max(Math.abs(pos.z - l.z) - l.d / 2, 0);
    return Math.hypot(dx, dz);
  }
  return Math.hypot(pos.x - l.x, pos.z - l.z);
}

export class UI {
  constructor() {
    const $ = (s) => document.querySelector(s);
    this.el = {
      boot: $('#boot'), bootBar: $('#bootBar'), bootNote: $('#bootNote'),
      title: $('#title'), titleStatus: $('#titleStatus'),
      hud: $('#hud'), timeLabel: $('#timeLabel'), timeIcon: $('#timeIcon'),
      minimap: $('#minimap'), bigmap: $('#bigmap'),
      prompt: $('#prompt'), promptText: $('#promptText'),
      clock: $('#clock'), fps: $('#fps'), viewLabel: $('#viewLabel'),
      explore: $('#explore'), exploreList: $('#exploreList'), exploreSearch: $('#exploreSearch'),
      infoCard: $('#infoCard'), infoCat: $('#infoCat'), infoTitle: $('#infoTitle'),
      infoTags: $('#infoTags'), infoDesc: $('#infoDesc'), infoGo: $('#infoGo'),
      modal: $('#modal'), modalBody: $('#modalBody'),
      customize: $('#customize'), avatarPreview: $('#avatarPreview'),
      previewName: $('#previewName'), charName: $('#charName'), charCap: $('#charCap'),
      mapModal: $('#mapModal'), touch: $('#touch'), lockHint: $('#lockHint'),
      toast: $('#toast'), reticle: $('#reticle'), flash: $('#flash'), scene: $('#scene'),
    };

    this.look = this.loadLook();
    this.handlers = {};
    this.overlayKeys = new Set();
    this.playerPos = null;
    this.currentLandmark = null;
    this.mapAcc = 0;
    this._paused = false;
    this.toastTimer = 0;

    this._bind();
    this._buildSwatches();
    this._syncCustomize();
  }

  // --- boot / title ---------------------------------------------------------

  setBoot(p, note) {
    this.el.bootBar.style.transform = `scaleX(${Math.max(0.02, p)})`;
    if (note) this.el.bootNote.textContent = note;
  }

  finishBoot() {
    this.el.bootBar.style.transform = 'scaleX(1)';
    this.el.boot.classList.add('done');
    setTimeout(() => this.el.boot.remove(), 1100);
  }

  showTitle() {
    this.el.title.classList.remove('gone');
    this.el.titleStatus.textContent = 'Ready · click to enter';
  }

  hideTitle() {
    this.el.title.classList.add('gone');
  }

  showHUD() { this.el.hud.classList.remove('hidden'); }
  hideHUD() { this.el.hud.classList.add('hidden'); }

  setStatus(text) { this.el.titleStatus.textContent = text; }

  // --- hud bits -------------------------------------------------------------

  setTimeLabel(label, icon) {
    this.el.timeLabel.textContent = label;
    this.el.timeIcon.textContent = icon;
  }

  setClock(text) { this.el.clock.textContent = text; }
  setFps(n) { this.el.fps.textContent = `${Math.round(n)} fps`; }

  setViewLabel(firstPerson) {
    this.el.viewLabel.textContent = firstPerson ? 'third person' : 'first person';
  }

  setFirstPerson(v) {
    this.el.reticle.classList.toggle('hidden', !v);
    this.setViewLabel(v);
  }

  setPrompt(text) {
    if (text) {
      this.el.promptText.textContent = text;
      this.el.prompt.classList.remove('hidden');
    } else {
      this.el.prompt.classList.add('hidden');
    }
  }

  setLockHint(show) {
    this.el.lockHint.classList.toggle('hidden', !show);
  }

  showTouch(show) {
    this.el.touch.classList.toggle('hidden', !show);
  }

  toast(message, ms = 2600) {
    clearTimeout(this.toastTimer);
    this.el.toast.textContent = message;
    this.el.toast.classList.add('on');
    this.toastTimer = setTimeout(() => this.el.toast.classList.remove('on'), ms);
  }

  flash(cb) {
    this.el.flash.classList.add('on');
    setTimeout(() => {
      cb?.();
      setTimeout(() => this.el.flash.classList.remove('on'), 60);
    }, 200);
  }

  // --- overlays -------------------------------------------------------------

  _elementFor(key) {
    return {
      info: this.el.infoCard,
      explore: this.el.explore,
      modal: this.el.modal,
      customize: this.el.customize,
      map: this.el.mapModal,
    }[key];
  }

  _hide(key) {
    const el = this._elementFor(key);
    if (el) el.classList.add('hidden');
    this.overlayKeys.delete(key);
    if (key === 'info') this.currentLandmark = null;
  }

  openOverlay(key) {
    for (const k of [...this.overlayKeys]) {
      if (k !== key) this._hide(k);
    }
    const el = this._elementFor(key);
    if (!el) return;
    // an overlay deserves the full attention: drop any floating toast
    clearTimeout(this.toastTimer);
    this.el.toast.classList.remove('on');
    el.classList.remove('hidden');
    this.overlayKeys.add(key);
    this.refreshPause();
  }

  closeOverlay(key) {
    this._hide(key);
    this.refreshPause();
  }

  refreshPause() {
    const paused = this.overlayKeys.size > 0;
    if (paused) {
      this.setPrompt(null);
      this.setLockHint(false);
    }
    if (paused !== this._paused) {
      this._paused = paused;
      this.handlers.setPaused?.(paused);
    }
  }

  isPaused() { return this.overlayKeys.size > 0; }
  isOpen(key) { return this.overlayKeys.has(key); }

  closeTop() {
    const order = ['info', 'explore', 'customize', 'map', 'modal'];
    for (const key of order) {
      if (this.overlayKeys.has(key)) {
        this.closeOverlay(key);
        return true;
      }
    }
    return false;
  }

  toggleExplore() {
    if (this.overlayKeys.has('explore')) this.closeOverlay('explore');
    else this.openExplore();
  }

  toggleMap() {
    if (this.overlayKeys.has('map')) this.closeOverlay('map');
    else this.openMap();
  }

  // --- info -----------------------------------------------------------------

  showInfo(l) {
    if (!l) return;
    this.currentLandmark = l;
    const cat = CAT[l.category] || CAT.amenity;
    this.el.infoCat.textContent = cat.label;
    this.el.infoTitle.textContent = l.name;
    this.el.infoTags.innerHTML = '';
    for (const t of l.tags || []) {
      const span = document.createElement('span');
      span.className = 'tag';
      span.textContent = t;
      this.el.infoTags.appendChild(span);
    }
    this.el.infoDesc.textContent = l.desc || '';
    this.openOverlay('info');
  }

  // --- explore --------------------------------------------------------------

  openExplore() {
    this.renderExplore();
    this.openOverlay('explore');
    setTimeout(() => this.el.exploreSearch.focus(), 120);
  }

  renderExplore() {
    const q = (this.el.exploreSearch.value || '').trim().toLowerCase();
    const items = ALL_LANDMARKS.filter((l) => {
      if (!q) return true;
      return `${l.name} ${l.short} ${(l.tags || []).join(' ')} ${l.desc}`.toLowerCase().includes(q);
    });

    const groups = new Map();
    for (const l of items) {
      if (!groups.has(l.category)) groups.set(l.category, []);
      groups.get(l.category).push(l);
    }

    const frag = document.createDocumentFragment();
    for (const cat of CAT_ORDER) {
      const list = groups.get(cat);
      if (!list) continue;
      list.sort((a, b) => a.name.localeCompare(b.name));
      const head = document.createElement('p');
      head.className = 'group-head';
      head.textContent = CAT[cat]?.label || cat;
      frag.appendChild(head);
      for (const l of list) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'explore-row';
        const d = fmtDist(landmarkDistance(l, this.playerPos));
        btn.innerHTML = `
          <span class="cat-dot" style="--c:${CAT[cat]?.color || '#7c8ba1'}"></span>
          <span class="row-main"><b></b><small></small></span>
          <span class="row-dist"></span>`;
        btn.querySelector('b').textContent = l.name;
        btn.querySelector('small').textContent = (l.tags || []).join(' · ');
        btn.querySelector('.row-dist').textContent = d;
        btn.addEventListener('click', () => {
          this.closeOverlay('explore');
          this.handlers.teleport?.(l);
        });
        frag.appendChild(btn);
      }
    }

    if (!items.length) {
      const empty = document.createElement('p');
      empty.className = 'drawer-note';
      empty.textContent = 'Nothing on campus matches that. Try “library”, “food”, “hostel” or “sport”.';
      frag.appendChild(empty);
    }
    this.el.exploreList.replaceChildren(frag);
  }

  // --- map ------------------------------------------------------------------

  openMap() {
    this.openOverlay('map');
    this.drawMaps();
  }

  drawMaps() {
    if (!this.el.hud.classList.contains('hidden')) {
      drawMap(this.el.minimap, this._playerForMap(), { labels: false });
    }
    if (this.overlayKeys.has('map')) {
      drawMap(this.el.bigmap, this._playerForMap(), { labels: true, dark: true });
    }
  }

  _playerForMap() {
    return {
      x: this.playerPos?.x ?? 0,
      z: this.playerPos?.z ?? 398,
      yaw: this.playerPos?.yaw ?? Math.PI,
    };
  }

  // --- modal content --------------------------------------------------------

  openModal(html) {
    this.el.modalBody.innerHTML = html;
    this.openOverlay('modal');
  }

  openHelp() {
    const row = (label, keys) => `
      <div class="help-row"><span>${label}</span><span class="help-keys">${keys.map((k) => `<kbd>${k}</kbd>`).join('')}</span></div>`;
    this.openModal(`
      <p class="eyebrow">Controls</p>
      <h2>Getting around</h2>
      <div class="help-grid">
        <div>
          ${row('Walk', ['W', 'A', 'S', 'D'])}
          ${row('Run', ['Shift'])}
          ${row('Jump', ['Space'])}
          ${row('Look around', ['Mouse'])}
          ${row('Zoom (third person)', ['Wheel'])}
        </div>
        <div>
          ${row('Explore nearby', ['E'])}
          ${row('First / third person', ['V'])}
          ${row('Landmarks', ['L'])}
          ${row('Campus map', ['M'])}
          ${row('Time of day', ['T'])}
        </div>
      </div>
      <h3>Good to know</h3>
      <p>Click the scene to capture the mouse. <kbd>Esc</kbd> releases it, and also closes whatever panel is open. On a phone, use the stick to walk, drag the scene to look, and the buttons to jump or interact.</p>
      <p>Walk up to a building and the prompt at the bottom tells you what it is. Press <kbd>E</kbd> to read more, or open <b>Landmarks</b> to jump straight to a place.</p>
    `);
  }

  openAbout() {
    this.openModal(`
      <p class="eyebrow">About</p>
      <h2>VIT Bhopal Simulator</h2>
      <p>A small, walkable version of the VIT Bhopal campus, built for the browser. The academic blocks, lab complex, library, Underbelly, ponds, hostels, dining halls and grounds are all here as a stylized model you can wander around.</p>
      <ul class="about-list">
        <li>Building footprints, roads and ponds are projected from OpenStreetMap data (© OpenStreetMap contributors, ODbL), so the layout follows the real campus geography.</li>
        <li>Built with Three.js and Vite; every texture and model is generated in code.</li>
        <li>Third-person and first-person views, a minimap, a full campus map and a landmark directory.</li>
        <li>Character customisation, day / golden hour / night, and a campus full of students.</li>
        <li>No external assets, no tracking, no server.</li>
      </ul>
      <p class="about-note"><b>Unofficial fan project.</b> Not affiliated with VIT Bhopal University. The campus is simplified to boxes for the game, a few campus amenities that are not mapped are placed approximately, and the boundary is schematic — it is not survey data. Campus details change; check the university's own pages for anything official.</p>
      <h3>Controls</h3>
      <p>WASD to walk, Shift to run, Space to jump, mouse to look, <kbd>E</kbd> to explore what is nearby, <kbd>V</kbd> to change view, <kbd>M</kbd> for the map and <kbd>T</kbd> for the time of day.</p>
    `);
  }

  // --- character ------------------------------------------------------------

  _buildSwatches() {
    for (const [group, colors] of Object.entries(SWATCHES)) {
      const wrap = this.el.customize.querySelector(`.swatches[data-group="${group}"]`);
      if (!wrap) continue;
      wrap.replaceChildren();
      for (const color of colors) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'swatch';
        b.style.setProperty('--c', color);
        b.dataset.color = color;
        b.setAttribute('aria-label', `${group} ${color}`);
        b.addEventListener('click', () => {
          this.look[group] = color;
          this.saveLook();
          this._markActive(group);
          this._refreshPreview();
          this.handlers.onLookChange?.(this.look);
        });
        wrap.appendChild(b);
      }
      this._markActive(group);
    }
  }

  _markActive(group) {
    const wrap = this.el.customize.querySelector(`.swatches[data-group="${group}"]`);
    if (!wrap) return;
    for (const b of wrap.children) {
      b.classList.toggle('active', b.dataset.color === this.look[group]);
    }
  }

  _syncCustomize() {
    this.el.charName.value = this.look.name === 'Student' ? '' : this.look.name;
    this.el.charCap.checked = !!this.look.cap;
    this.el.previewName.textContent = this.look.name || 'Student';
    for (const group of Object.keys(SWATCHES)) this._markActive(group);
    this._refreshPreview();
  }

  _refreshPreview() {
    if (this.el.customize.classList.contains('hidden')) return;
    requestAnimationFrame(() => drawAvatarPreview(this.el.avatarPreview, this.look));
  }

  openCustomize() {
    this._syncCustomize();
    this.openOverlay('customize');
    requestAnimationFrame(() => this._refreshPreview());
  }

  saveLook() {
    try {
      localStorage.setItem('vitb-look', JSON.stringify(this.look));
    } catch { /* private mode */ }
  }

  loadLook() {
    try {
      const raw = localStorage.getItem('vitb-look');
      if (raw) return { ...LOOK_DEFAULT, ...JSON.parse(raw) };
    } catch { /* ignore */ }
    return { ...LOOK_DEFAULT };
  }

  // --- update ---------------------------------------------------------------

  update(player, dt) {
    this.playerPos = { x: player.pos.x, z: player.pos.z, yaw: player.yaw };
    this.mapAcc += dt;
    if (this.mapAcc > 0.08) {
      this.mapAcc = 0;
      this.drawMaps();
    }
  }

  // --- bindings -------------------------------------------------------------

  _bind() {
    document.querySelectorAll('[data-act]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        this.act(el.dataset.act);
      });
    });

    document.querySelectorAll('[data-close]').forEach((el) => {
      el.addEventListener('click', () => this.closeOverlay(el.dataset.close));
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        if (this.closeTop()) e.preventDefault();
      }
    });

    this.el.exploreSearch.addEventListener('input', () => this.renderExplore());

    this.el.charName.addEventListener('input', () => {
      this.look.name = this.el.charName.value.trim().slice(0, 18) || 'Student';
      this.el.previewName.textContent = this.look.name;
      this.saveLook();
    });

    this.el.charCap.addEventListener('change', () => {
      this.look.cap = this.el.charCap.checked;
      this.saveLook();
      this._refreshPreview();
      this.handlers.onLookChange?.(this.look);
    });

    document.getElementById('charRandom')?.addEventListener('click', () => {
      for (const [group, colors] of Object.entries(SWATCHES)) {
        this.look[group] = colors[(Math.random() * colors.length) | 0];
      }
      this.look.cap = Math.random() > 0.7;
      this.look.name = RANDOM_NAMES[(Math.random() * RANDOM_NAMES.length) | 0];
      this.saveLook();
      this._syncCustomize();
      this.handlers.onLookChange?.(this.look);
    });

    document.getElementById('charDone')?.addEventListener('click', () => {
      this.saveLook();
      this.handlers.onLookChange?.(this.look);
      this.closeOverlay('customize');
      this.toast(`Looking sharp, ${this.look.name}.`);
    });

    this.el.infoGo.addEventListener('click', () => {
      if (this.currentLandmark) {
        const l = this.currentLandmark;
        this.closeOverlay('info');
        this.handlers.teleport?.(l);
      }
    });

    this.el.bigmap.addEventListener('click', (e) => {
      const p = mapToWorld(this.el.bigmap, e.clientX, e.clientY);
      const x = Math.max(BOUNDS.minX + 8, Math.min(BOUNDS.maxX - 8, p.x));
      const z = Math.max(BOUNDS.minZ + 8, Math.min(BOUNDS.maxZ - 8, p.z));
      this.closeOverlay('map');
      this.handlers.teleportTo?.(x, z);
    });

    window.addEventListener('resize', () => {
      if (this.overlayKeys.has('customize')) this._refreshPreview();
    });

    this._bindTouch();
  }

  act(name) {
    switch (name) {
      case 'play': this.handlers.play?.(); break;
      case 'customize': this.openCustomize(); break;
      case 'explore': this.openExplore(); break;
      case 'help': this.openHelp(); break;
      case 'about': this.openAbout(); break;
      case 'time': this.handlers.time?.(); break;
      case 'map': this.openMap(); break;
      default: break;
    }
  }

  _bindTouch() {
    const stick = document.getElementById('stick');
    const knob = stick?.querySelector('i');
    if (!stick || !knob) return;
    let active = null;
    let cx = 0;
    let cy = 0;

    const move = (e) => {
      if (e.pointerId !== active) return;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const R = 42;
      const len = Math.hypot(dx, dy) || 1;
      const cl = Math.min(len, R);
      const nx = (dx / len) * cl;
      const ny = (dy / len) * cl;
      knob.style.transform = `translate(calc(-50% + ${nx}px), calc(-50% + ${ny}px))`;
      this.handlers.joystick?.(nx / R, -ny / R);
    };

    stick.addEventListener('pointerdown', (e) => {
      active = e.pointerId;
      const r = stick.getBoundingClientRect();
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
      stick.setPointerCapture(e.pointerId);
      move(e);
    });
    stick.addEventListener('pointermove', move);
    const end = (e) => {
      if (e.pointerId !== active) return;
      active = null;
      knob.style.transform = 'translate(-50%, -50%)';
      this.handlers.joystick?.(0, 0);
    };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);

    document.querySelectorAll('[data-touch]').forEach((b) => {
      b.addEventListener('click', () => {
        if (b.dataset.touch === 'jump') this.handlers.jump?.();
        if (b.dataset.touch === 'interact') this.handlers.interact?.();
      });
    });

    // drag anywhere on the scene to look, on touch devices
    let lookId = null;
    let lx = 0;
    let ly = 0;
    this.el.scene.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      lookId = e.pointerId;
      lx = e.clientX;
      ly = e.clientY;
    });
    this.el.scene.addEventListener('pointermove', (e) => {
      if (e.pointerId !== lookId) return;
      this.handlers.look?.(e.clientX - lx, e.clientY - ly);
      lx = e.clientX;
      ly = e.clientY;
    });
    const stop = (e) => { if (e.pointerId === lookId) lookId = null; };
    this.el.scene.addEventListener('pointerup', stop);
    this.el.scene.addEventListener('pointercancel', stop);
  }
}
