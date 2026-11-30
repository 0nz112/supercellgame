// Branch environment — modelled after the reference renders:
// glossy light-wood floor, white walls, recessed downlights, red Supercell sign,
// white reception counter, mint sofas, glass storefront with red feather flags,
// TV with logo, glowing phone pedestals, water cooler, floor AC, plants, white pillar.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const ROOM = { minX: -11, maxX: 11, minZ: -9, maxZ: 9, H: 4.2 };

// ---------- canvas textures ----------
function canvasTex(w, h, draw, { repeat, srgb = true, aniso = 4 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function rnd(a, b) { return a + Math.random() * (b - a); }

function woodTexture() {
  return canvasTex(1024, 1024, (g, w, h) => {
    const rows = 8, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = -rnd(0, 400);
      while (x < w) {
        const len = rnd(380, 620);
        const l = rnd(60, 67), s = rnd(13, 19), hue = rnd(18, 26);
        g.fillStyle = `hsl(${hue},${s}%,${l}%)`;
        g.fillRect(x, r * rh, len, rh);
        // grain
        for (let i = 0; i < 26; i++) {
          g.strokeStyle = `hsla(${hue},${s + 6}%,${l - rnd(6, 14)}%,${rnd(0.05, 0.16)})`;
          g.lineWidth = rnd(0.6, 2.2);
          g.beginPath();
          const y0 = r * rh + rnd(4, rh - 4);
          g.moveTo(x, y0);
          g.bezierCurveTo(x + len * 0.3, y0 + rnd(-6, 6), x + len * 0.6, y0 + rnd(-6, 6), x + len, y0 + rnd(-3, 3));
          g.stroke();
        }
        g.fillStyle = 'rgba(70,50,35,.35)'; g.fillRect(x, r * rh, 2, rh);
        x += len;
      }
      g.fillStyle = 'rgba(70,50,35,.4)'; g.fillRect(0, r * rh, w, 2);
    }
  }, { repeat: [11, 9], aniso: 8 });
}

function radialTex(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', size = 128) {
  return canvasTex(size, size, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, inner); gr.addColorStop(1, outer);
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
}

function scallopTex() {
  return canvasTex(128, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, 0, 4, w / 2, h * 0.15, h * 0.85);
    gr.addColorStop(0, 'rgba(255,236,205,0.95)');
    gr.addColorStop(0.35, 'rgba(255,232,200,0.45)');
    gr.addColorStop(1, 'rgba(255,232,200,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}

function signTexture(logoImg, shop) {
  return canvasTex(2048, 420, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const red = '#e3262f';
    g.shadowColor = 'rgba(120,0,0,.35)'; g.shadowBlur = 18; g.shadowOffsetY = 8;
    g.fillStyle = red;
    // Arabic word (left), logo (middle), latin word (right) — like the reference; measured so nothing overlaps
    const arF = '900 180px Cairo, sans-serif', enF = 'italic 800 190px Cairo, Arial, sans-serif';
    g.textBaseline = 'middle';
    g.font = arF; const aw = g.measureText('سوبرسيل').width;
    g.font = enF; const ew = g.measureText('Supercell').width;
    const L = 250, gap = 60, total = aw + gap + L + gap + ew;
    const sc = Math.min(1, (w - 40) / total);
    g.save(); g.translate(w / 2, 170); g.scale(sc, sc); g.translate(-total / 2, 0);
    g.textAlign = 'left';
    g.font = arF; g.direction = 'rtl'; g.textAlign = 'right'; g.fillText('سوبرسيل', aw, 10);
    if (logoImg) g.drawImage(logoImg, aw + gap, -L / 2, L, L);
    g.font = enF; g.direction = 'ltr'; g.textAlign = 'left'; g.fillText('Supercell', aw + gap + L + gap, 0);
    g.restore();
    g.textAlign = 'center';
    if (shop) {
      g.shadowBlur = 0; g.shadowOffsetY = 0;
      g.fillStyle = '#5b6170'; g.font = '700 62px Cairo, sans-serif'; g.direction = 'rtl';
      g.fillText('فرع ' + shop, 1024, 370);
    }
  }, { aniso: 8 });
}

function screenTexture(logoImg) {
  return canvasTex(512, 300, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#dfe9f5');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (logoImg) g.drawImage(logoImg, w / 2 - 80, h / 2 - 80, 160, 160);
  });
}

function phoneScreenTex() {
  return canvasTex(64, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#5aa9ff'); gr.addColorStop(0.5, '#7c5cff'); gr.addColorStop(1, '#3cd1ff');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.7)';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) g.fillRect(8 + i * 13, 14 + j * 20, 9, 9);
  });
}

function flagTexture() {
  return canvasTex(160, 640, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#e3262f';
    g.beginPath();
    g.moveTo(10, 30); g.quadraticCurveTo(w * 1.1, 0, w - 8, h * 0.35);
    g.lineTo(w - 14, h - 10); g.lineTo(10, h - 10); g.closePath(); g.fill();
    g.save(); g.translate(w * 0.52, h * 0.58); g.rotate(Math.PI / 2);
    g.fillStyle = '#fff'; g.font = '800 54px Cairo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Supercell', 0, 0); g.restore();
  });
}

function outsideTexture() {
  return canvasTex(1024, 512, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#dfe7ec'); sky.addColorStop(0.45, '#eef1f2'); sky.addColorStop(1, '#c7c2bb');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // mall ceiling lights
    g.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 14; i++) for (let j = 0; j < 2; j++) { g.beginPath(); g.ellipse(30 + i * 75, 40 + j * 40, 14, 5, 0, 0, Math.PI * 2); g.fill(); }
    // building glass
    g.fillStyle = 'rgba(140,170,190,.5)';
    for (let i = 0; i < 9; i++) g.fillRect(i * 120 + 10, 110, 100, 150);
    // greenery
    for (let i = 0; i < 260; i++) {
      const x = rnd(0, w), y = rnd(250, 380);
      g.fillStyle = `hsl(${rnd(95, 130)},${rnd(35, 55)}%,${rnd(28, 45)}%)`;
      g.beginPath(); g.arc(x, y, rnd(10, 26), 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#b9b3ab'; g.fillRect(0, 380, w, h - 380);
  });
}

function paintingTexture() {
  return canvasTex(512, 340, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#f6b26b'); sky.addColorStop(0.6, '#fbe3b4'); sky.addColorStop(1, '#3d6e8c');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2b3b4d';
    g.beginPath(); g.moveTo(0, 230);
    for (let x = 0; x <= w; x += 32) g.lineTo(x, 230 - rnd(20, 90));
    g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#2d6b8a'; g.fillRect(0, 260, w, 80);
    g.fillStyle = '#c9a227'; g.beginPath(); g.arc(250, 150, 34, Math.PI, 0); g.fill(); g.fillRect(244, 110, 12, 20);
  });
}

function clockTexture() {
  return canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#2d3340'; g.lineWidth = 12; g.stroke();
    g.fillStyle = '#2d3340';
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fillRect(128 + Math.cos(a) * 96 - 4, 128 + Math.sin(a) * 96 - 4, 8, 8); }
    g.fillStyle = '#e3262f'; g.beginPath(); g.arc(128, 128, 8, 0, Math.PI * 2); g.fill();
  });
}

// ---------- world ----------
export class World {
  constructor(scene, renderer, logoImg, shop) {
    this.scene = scene; this.logoImg = logoImg;
    this.colliders = [];
    this.decor = {};      // shop-driven toggleables
    this.static = new THREE.Group(); scene.add(this.static);
    this.dynamic = new THREE.Group(); scene.add(this.dynamic);
    this.mats = {};
    this._env(renderer);
    this._materials();
    this._shell();
    this._storefront();
    this._signage(shop);
    this._reception();
    this._waiting();
    this._props();
    this._decorItems();
    this._lights();
    this._merge();
    this.anchors = this._anchors();
  }

  _env(renderer) {
    const pm = new THREE.PMREMGenerator(renderer);
    const env = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture;
    this.scene.environment = env;
    pm.dispose();
    this.scene.background = new THREE.Color('#efe9e4');
  }

  _materials() {
    const S = (o) => new THREE.MeshStandardMaterial(o);
    this.mats = {
      wall: S({ color: '#efebe7', roughness: 0.92, envMapIntensity: 0.4 }),
      ceiling: S({ color: '#f7f5f2', roughness: 0.95, envMapIntensity: 0.3 }),
      trim: S({ color: '#d9c4a5', roughness: 0.6, envMapIntensity: 0.4 }),
      white: S({ color: '#fbfbfa', roughness: 0.28, envMapIntensity: 0.7 }),
      whiteMatte: S({ color: '#f3f2f0', roughness: 0.7, envMapIntensity: 0.5 }),
      mint: S({ color: '#8fd1b4', roughness: 0.75, envMapIntensity: 0.45 }),
      mintDark: S({ color: '#76b99b', roughness: 0.8, envMapIntensity: 0.4 }),
      metal: S({ color: '#8a8f96', roughness: 0.3, metalness: 0.8, envMapIntensity: 0.9 }),
      dark: S({ color: '#22252b', roughness: 0.35, metalness: 0.2, envMapIntensity: 0.7 }),
      frame: S({ color: '#8b7356', roughness: 0.4, metalness: 0.6, envMapIntensity: 0.8 }),
      glass: new THREE.MeshStandardMaterial({ color: '#d6ecf2', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, envMapIntensity: 1.2 }),
      tableGlass: new THREE.MeshStandardMaterial({ color: '#bfe9e2', roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.55, depthWrite: false, envMapIntensity: 1.1 }),
      pot: S({ color: '#c5683d', roughness: 0.7 }),
      leaf: S({ color: '#3f9a3a', roughness: 0.6, side: THREE.DoubleSide }),
      leaf2: S({ color: '#5bb847', roughness: 0.6, side: THREE.DoubleSide }),
      soil: S({ color: '#4a3324', roughness: 1 }),
      waterBlue: new THREE.MeshStandardMaterial({ color: '#3f9be6', roughness: 0.1, transparent: true, opacity: 0.85, envMapIntensity: 1 }),
      glow: new THREE.MeshStandardMaterial({ color: '#fff6e8', emissive: '#ffe9c4', emissiveIntensity: 1.35, roughness: 0.4 }),
      gold: S({ color: '#d4a630', roughness: 0.25, metalness: 0.9, envMapIntensity: 1.1 }),
      red: S({ color: '#e3262f', roughness: 0.5 }),
    };
  }

  // helper: add mesh to static group (merged later when possible)
  add(geo, mat, x, y, z, ry = 0, parent = null, opts = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.y = ry;
    if (opts.rx) m.rotation.x = opts.rx;
    if (opts.rz) m.rotation.z = opts.rz;
    if (opts.scale) m.scale.set(...opts.scale);
    m.matrixAutoUpdate = false; m.updateMatrix();
    (parent || this.static).add(m);
    return m;
  }
  box(w, h, d, mat, x, y, z, ry = 0, parent = null) { return this.add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, ry, parent); }
  rbox(w, h, d, r, mat, x, y, z, ry = 0, parent = null) { return this.add(new RoundedBoxGeometry(w, h, d, 3, r), mat, x, y, z, ry, parent); }
  collide(minX, maxX, minZ, maxZ) { this.colliders.push({ minX, maxX, minZ, maxZ }); }

  _shell() {
    const { minX, maxX, minZ, maxZ, H } = ROOM;
    const W = maxX - minX, D = maxZ - minZ;
    // floor
    const floorMat = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.34, metalness: 0, envMapIntensity: 0.55 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.name = 'floor';
    this.scene.add(floor); this.floor = floor;
    // ceiling
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), this.mats.ceiling);
    ceil.rotation.x = Math.PI / 2; ceil.position.y = H; this.scene.add(ceil);
    // walls (back wall split around storefront: glass spans x -9.5..-3.5)
    const wall = this.mats.wall, t = 0.2;
    this.box(t, H, D, wall, minX - t / 2, H / 2, 0);              // left
    this.box(t, H, D, wall, maxX + t / 2, H / 2, 0);              // right
    this.box(W, H, t, wall, 0, H / 2, maxZ + t / 2);              // front
    this.box(1.5, H, t, wall, -10.25, H / 2, minZ - t / 2);       // back: left of glass
    this.box(14.5, H, t, wall, 3.75, H / 2, minZ - t / 2);         // back: right of glass
    this.box(6.0, 0.5, t, wall, -6.5, H - 0.25, minZ - t / 2);     // header above glass
    // pilasters framing storefront (like the reference's white column next to the glass)
    this.box(0.7, H, 0.6, this.mats.whiteMatte, -3.15, H / 2, minZ + 0.2);
    this.collide(-3.5, -2.8, minZ, minZ + 0.5);
    // baseboards
    const bb = this.mats.trim, bh = 0.1;
    this.box(W, bh, 0.03, bb, 0, bh / 2, maxZ - 0.015);
    this.box(0.03, bh, D, bb, minX + 0.015, bh / 2, 0);
    this.box(0.03, bh, D, bb, maxX - 0.015, bh / 2, 0);
    this.box(13.5, bh, 0.03, bb, 4.25, bh / 2, minZ + 0.015);
    // central pillar
    this.box(0.9, H, 0.9, this.mats.whiteMatte, -2.6, H / 2, -0.8);
    this.box(0.96, 0.12, 0.96, bb, -2.6, 0.06, -0.8);
    this.collide(-3.1, -2.1, -1.3, -0.3);
  }

  _storefront() {
    const z = ROOM.minZ, x0 = -9.5, x1 = -3.5, H = ROOM.H - 0.5;
    const fm = this.mats.frame;
    // glass panes
    const g1 = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, H), this.mats.glass);
    g1.position.set((x0 + x1) / 2, H / 2, z - 0.05); this.scene.add(g1);
    // mullions & frame
    for (const x of [x0, -7.5, -5.6, -4.6, -3.6, x1]) this.box(0.07, H, 0.1, fm, x, H / 2, z - 0.05);
    this.box(x1 - x0, 0.08, 0.12, fm, (x0 + x1) / 2, H, z - 0.05);
    this.box(x1 - x0, 0.06, 0.12, fm, (x0 + x1) / 2, 0.03, z - 0.05);
    this.box(2.0, 0.05, 0.1, fm, -4.6, 2.55, z - 0.05);
    // door handles (long vertical bars)
    this.box(0.04, 1.0, 0.06, this.mats.dark, -4.75, 1.1, z + 0.03);
    this.box(0.04, 1.0, 0.06, this.mats.dark, -4.45, 1.1, z + 0.03);
    // outside: pavement and backdrop
    const pave = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.MeshStandardMaterial({ color: '#cfc8bf', roughness: 0.8 }));
    pave.rotation.x = -Math.PI / 2; pave.position.set(-6.5, -0.01, z - 4); this.scene.add(pave);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(18, 7), new THREE.MeshBasicMaterial({ map: outsideTexture(), toneMapped: false }));
    back.position.set(-6.5, 3.0, z - 7.5); this.scene.add(back);
    // feather flags just outside the glass
    const ft = flagTexture();
    const fmat = new THREE.MeshBasicMaterial({ map: ft, transparent: true, side: THREE.DoubleSide, toneMapped: false, alphaTest: 0.05 });
    for (const fx of [-8.8, -4.0 + 0.2]) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 2.5), fmat);
      f.position.set(fx, 1.45, z - 0.9); f.rotation.y = fx < -6 ? 0.35 : -0.35; this.scene.add(f);
      this.add(new THREE.CylinderGeometry(0.02, 0.02, 2.8, 6), this.mats.metal, fx - 0.3 * Math.cos(f.rotation.y), 1.4, z - 0.9, 0);
    }
    this.flags = [];
    // mall-like interior lights reflected beyond the glass handled by backdrop texture
  }

  _signage(shop) {
    this.signMat = new THREE.MeshBasicMaterial({ map: signTexture(this.logoImg, shop), transparent: true, toneMapped: false });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 1.72), this.signMat);
    sign.position.set(4.9, 2.95, ROOM.minZ + 0.02); this.scene.add(sign);
    this.sign = sign;
    // TV on the left wall with logo screen
    const tvG = new THREE.Group();
    this.rbox(2.7, 1.6, 0.08, 0.03, this.mats.dark, 0, 0, 0, 0, tvG);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 1.46), new THREE.MeshBasicMaterial({ map: screenTexture(this.logoImg), toneMapped: false }));
    scr.position.z = 0.045; tvG.add(scr);
    tvG.position.set(ROOM.minX + 0.06, 2.45, -3.2); tvG.rotation.y = Math.PI / 2;
    this.scene.add(tvG);
    // security camera dome (small detail like the reference)
    this.add(new THREE.SphereGeometry(0.08, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.mats.dark, -2.9, ROOM.H - 0.02, ROOM.minZ + 0.35, 0, null, { rx: Math.PI });
  }

  _reception() {
    const z = -6.0, x0 = 1.6, x1 = 8.2, cx = (x0 + x1) / 2, w = x1 - x0;
    const wm = this.mats.white;
    // counter body + top
    this.rbox(w, 1.05, 0.8, 0.05, wm, cx, 0.525, z);
    this.rbox(w + 0.1, 0.06, 0.9, 0.02, wm, cx, 1.08, z - 0.02);
    this.box(w - 0.1, 0.06, 0.02, this.mats.trim, cx, 0.06, z + 0.41);
    this.collide(x0 - 0.05, x1 + 0.05, z - 0.45, z + 0.45);
    // monitors (player station = x 3.2, colleague = x 6.6)
    this.stationX = 3.2; this.colleagueX = 6.6;
    for (const mx of [this.stationX, this.colleagueX]) {
      const mz = z - 0.15;
      this.rbox(0.62, 0.4, 0.04, 0.015, this.mats.dark, mx, 1.48, mz, Math.PI);
      this.box(0.05, 0.25, 0.05, this.mats.dark, mx, 1.22, mz - 0.04);
      this.box(0.25, 0.02, 0.18, this.mats.dark, mx, 1.12, mz - 0.04);
      this.box(0.45, 0.02, 0.15, this.mats.dark, mx, 1.12, mz - 0.38); // keyboard
      // screen glow (faces employee)
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.34), new THREE.MeshBasicMaterial({ color: '#cfe6ff', toneMapped: false }));
      s.position.set(mx, 1.48, mz - 0.025); s.rotation.y = Math.PI; this.scene.add(s);
      // office chair
      const cz = z - 1.05;
      this.rbox(0.55, 0.1, 0.5, 0.04, this.mats.dark, mx, 0.5, cz);
      this.rbox(0.5, 0.6, 0.08, 0.04, this.mats.dark, mx, 0.88, cz - 0.27);
      this.add(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 8), this.mats.metal, mx, 0.25, cz);
      this.add(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 10), this.mats.dark, mx, 0.04, cz);
    }
    // plant on the counter (right)
    this._plant(7.7, 1.11, z - 0.1, 0.55);
    this.screenPos = new THREE.Vector3(this.stationX, 1.48, z - 0.15);
  }

  _sofa(x, z, ry, seats = 3, armchair = false) {
    const grp = new THREE.Group();
    const sw = 0.78, w = seats * sw + 0.36, d = 0.95;
    const m = this.mats.mint, md = this.mats.mintDark;
    this.rbox(w, 0.32, d, 0.08, md, 0, 0.24, 0, 0, grp);                  // base
    for (let i = 0; i < seats; i++) this.rbox(sw - 0.03, 0.17, d - 0.25, 0.07, m, -((seats - 1) * sw) / 2 + i * sw, 0.47, 0.08, 0, grp); // cushions
    this.rbox(w, 0.55, 0.26, 0.1, m, 0, 0.62, -d / 2 + 0.13, 0, grp);     // back
    this.rbox(0.2, 0.52, d, 0.08, m, -w / 2 + 0.1, 0.42, 0, 0, grp);       // arms
    this.rbox(0.2, 0.52, d, 0.08, m, w / 2 - 0.1, 0.42, 0, 0, grp);
    for (const sx of [-w / 2 + 0.12, w / 2 - 0.12]) for (const sz of [-d / 2 + 0.1, d / 2 - 0.1]) this.box(0.06, 0.08, 0.06, this.mats.metal, sx, 0.04, sz, 0, grp);
    grp.position.set(x, 0, z); grp.rotation.y = ry; this.static.add(grp);
    grp.updateMatrixWorld(true);
    // collider (axis aligned in world)
    const hw = (ry % Math.PI === 0) ? w / 2 : d / 2, hd = (ry % Math.PI === 0) ? d / 2 : w / 2;
    this.collide(x - hw, x + hw, z - hd, z + hd);
    // seat anchors
    const seatsOut = [];
    for (let i = 0; i < seats; i++) {
      const lx = -((seats - 1) * sw) / 2 + i * sw, lz = 0.12;
      const p = new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(new THREE.Vector3(x, 0, z));
      const front = new THREE.Vector3(lx, 0, lz + 0.85).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(new THREE.Vector3(x, 0, z));
      seatsOut.push({ pos: p, front, face: ry });
    }
    return seatsOut;
  }

  _plant(x, y, z, s = 1, big = false, parent = null) {
    const grp = new THREE.Group();
    this.add(new THREE.CylinderGeometry(0.17, 0.12, 0.3, 14), this.mats.pot, 0, 0.15, 0, 0, grp);
    this.add(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 14), this.mats.soil, 0, 0.29, 0, 0, grp);
    const leafG = new THREE.SphereGeometry(0.12, 8, 6);
    const n = big ? 16 : 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.2, 0.2), r = rnd(0.05, 0.18), h = rnd(0.42, big ? 1.05 : 0.7);
      this.add(leafG, i % 2 ? this.mats.leaf : this.mats.leaf2, Math.cos(a) * r, h, Math.sin(a) * r, a, grp,
        { rx: rnd(-0.6, 0.6), rz: rnd(-0.6, 0.6), scale: [0.55, 1.6, 0.25] });
    }
    grp.scale.setScalar(s); grp.position.set(x, y, z);
    (parent || this.static).add(grp);
    return grp;
  }

  _waiting() {
    // left lounge (in front of the glass) — 3-seat sofa, armchair, glass coffee table
    this.leftSeats = this._sofa(-7.8, -5.45, 0, 3);
    this.armSeat = this._sofa(-9.95, -3.4, Math.PI / 2, 1);
    // glass coffee table
    const tx = -7.6, tz = -3.6;
    this.add(new RoundedBoxGeometry(1.45, 0.05, 0.85, 2, 0.02), this.mats.tableGlass, tx, 0.42, tz);
    for (const sx of [-0.62, 0.62]) this.add(new THREE.BoxGeometry(0.05, 0.4, 0.75), this.mats.tableGlass, tx + sx, 0.2, tz);
    this.collide(tx - 0.75, tx + 0.75, tz - 0.45, tz + 0.45);
    this._plant(tx + 0.05, 0.445, tz, 0.55);
    // right lounge along right wall
    this.rightSeats = this._sofa(10.0, 2.2, -Math.PI / 2, 3);
  }

  _props() {
    const z = ROOM.minZ;
    // water cooler
    const wx = 0.6, wz = z + 0.45;
    this.rbox(0.42, 1.0, 0.42, 0.03, this.mats.whiteMatte, wx, 0.5, wz);
    this.add(new THREE.CylinderGeometry(0.17, 0.17, 0.45, 16), this.mats.waterBlue, wx, 1.25, wz);
    this.add(new THREE.SphereGeometry(0.17, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.mats.waterBlue, wx, 1.47, wz);
    this.box(0.12, 0.06, 0.05, this.mats.dark, wx, 0.85, wz + 0.22);
    this.collide(wx - 0.26, wx + 0.26, wz - 0.26, wz + 0.26);
    // floor-standing AC
    const ax = 9.75, az = z + 0.45;
    this.rbox(0.62, 1.95, 0.42, 0.04, this.mats.whiteMatte, ax, 0.975, az);
    for (let i = 0; i < 6; i++) this.box(0.5, 0.025, 0.02, this.mats.metal, ax, 1.55 + i * 0.05, az + 0.21);
    for (let i = 0; i < 8; i++) this.box(0.5, 0.02, 0.02, this.mats.metal, ax, 0.35 + i * 0.07, az + 0.21);
    this.collide(ax - 0.34, ax + 0.34, az - 0.25, az + 0.25);
    // small stool beside AC
    this.rbox(0.5, 0.06, 0.4, 0.02, this.mats.trim, 9.0, 0.5, z + 0.5);
    for (const sx of [-0.2, 0.2]) this.box(0.04, 0.5, 0.04, this.mats.dark, 9.0 + sx, 0.25, z + 0.5);
    // phone display pedestals with phones (left wall)
    const scr = new THREE.MeshBasicMaterial({ map: phoneScreenTex(), toneMapped: false });
    const pedG = new RoundedBoxGeometry(0.72, 1.08, 0.72, 2, 0.03);
    for (const pz of [0.6, 2.6, 4.6, 6.6]) {
      const px = ROOM.minX + 0.55;
      this.add(pedG, this.mats.glow, px, 0.54, pz);
      this.box(0.76, 0.03, 0.76, this.mats.white, px, 1.095, pz);
      const ph = new THREE.Group();
      this.rbox(0.2, 0.36, 0.025, 0.012, this.mats.dark, 0, 0, 0, 0, ph);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.32), scr); s.position.z = 0.014; ph.add(s);
      this.box(0.08, 0.12, 0.06, this.mats.dark, 0, -0.18, -0.04, 0, ph);
      ph.position.set(px + 0.05, 1.3, pz); ph.rotation.set(-0.35, Math.PI / 2, 0, 'YXZ');
      this.scene.add(ph);
      this.collide(px - 0.4, px + 0.4, pz - 0.4, pz + 0.4);
    }
    // corner plants
    this._plant(ROOM.minX + 0.45, 0, ROOM.minZ + 0.5, 1.1);
    this.collide(ROOM.minX, ROOM.minX + 0.75, ROOM.minZ, ROOM.minZ + 0.8);
    // plant on white plinth next to the right sofa (like the reference)
    this.rbox(0.5, 0.5, 0.5, 0.03, this.mats.whiteMatte, 10.4, 0.25, 4.25);
    this._plant(10.4, 0.5, 4.25, 1.15);
    this.collide(10.1, 11, 3.95, 4.55);
    this._plant(10.4, 0, 0.2, 1.0);
    this.collide(10.1, 11, -0.1, 0.5);
  }

  _decorItems() {
    const D = (id) => { const g = new THREE.Group(); g.visible = false; this.scene.add(g); this.decor[id] = g; return g; };
    // big plants
    const pb = D('plant_big');
    this._plant(-1.9, 0, 0.2, 1.5, true, pb);
    this._plant(8.9, 0, -4.9, 1.5, true, pb);
    // red carpet in waiting area
    const cp = D('carpet');
    const rug = canvasTex(256, 256, (g, w) => {
      g.fillStyle = '#b5232b'; g.fillRect(0, 0, w, w);
      g.strokeStyle = '#f3d8b6'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, w - 28);
      g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3; g.strokeRect(30, 30, w - 60, w - 60);
    });
    const rm = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.8), new THREE.MeshStandardMaterial({ map: rug, roughness: 1 }));
    rm.rotation.x = -Math.PI / 2; rm.position.set(-7.7, 0.006, -3.7); cp.add(rm);
    // painting on right wall
    const pt = D('painting');
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 1.8), this.mats.gold); fr.position.set(ROOM.maxX - 0.04, 2.3, -2.4); pt.add(fr);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 1.1), new THREE.MeshStandardMaterial({ map: paintingTexture(), roughness: 0.6 }));
    pic.position.set(ROOM.maxX - 0.075, 2.3, -2.4); pic.rotation.y = -Math.PI / 2; pt.add(pic);
    // wall clock above the pedestals
    const ck = D('clock');
    const cm = new THREE.Mesh(new THREE.CircleGeometry(0.36, 32), new THREE.MeshStandardMaterial({ map: clockTexture(), roughness: 0.5 }));
    cm.position.set(ROOM.minX + 0.03, 2.9, 3.6); cm.rotation.y = Math.PI / 2; ck.add(cm);
    this.clockHands = [];
    for (const [len, w] of [[0.22, 0.025], [0.3, 0.015]]) {
      const hgeo = new THREE.PlaneGeometry(w, len); hgeo.translate(0, len / 2, 0);
      const hnd = new THREE.Mesh(hgeo, new THREE.MeshBasicMaterial({ color: '#2d3340' }));
      hnd.position.set(ROOM.minX + 0.04, 2.9, 3.6); hnd.rotation.y = Math.PI / 2; ck.add(hnd); this.clockHands.push(hnd);
    }
    // neon glow behind the sign
    const ne = D('neon');
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 2.4), new THREE.MeshBasicMaterial({ map: radialTex('rgba(255,60,60,.55)', 'rgba(255,60,60,0)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    glow.position.set(4.9, 2.95, ROOM.minZ + 0.01); ne.add(glow);
    // golden desk trim
    const gd = D('gold_desk');
    const gt = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.05, 0.92), this.mats.gold); gt.position.set(4.9, 1.115, -6.02); gd.add(gt);
    const gf = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.12, 0.02), this.mats.gold); gf.position.set(4.9, 0.55, -5.59); gd.add(gf);
    // second monitor
    const dm = D('dual_monitor');
    const mon = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.36, 0.04, 2, 0.015), this.mats.dark); mon.position.set(this.stationX + 0.62, 1.46, -6.1); mon.rotation.y = Math.PI - 0.35; dm.add(mon);
    const ms = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), new THREE.MeshBasicMaterial({ color: '#d7f0ff', toneMapped: false })); ms.position.set(this.stationX + 0.61, 1.46, -6.13); ms.rotation.y = Math.PI - 0.35; dm.add(ms);
    // receipt printer
    const pr = D('printer');
    const p1 = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.16, 0.3, 2, 0.03), this.mats.dark); p1.position.set(this.stationX - 0.7, 1.19, -6.15); pr.add(p1);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.14), new THREE.MeshBasicMaterial({ color: '#fff' })); p2.position.set(this.stationX - 0.7, 1.3, -6.05); p2.rotation.x = -0.4; pr.add(p2);
    // POS terminal
    const po = D('pos');
    const t1 = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.04, 0.2, 2, 0.015), this.mats.dark); t1.position.set(this.stationX + 0.5, 1.13, -5.78); t1.rotation.x = -0.2; po.add(t1);
    // coffee machine on a cabinet (near the pillar)
    const cf = D('coffee');
    const cab = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.85, 0.5, 2, 0.03), this.mats.white); cab.position.set(10.6, 0.425, -2.0); cab.rotation.y = -Math.PI / 2; cf.add(cab);
    const mach = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.42, 0.3, 2, 0.04), this.mats.red); mach.position.set(10.62, 1.06, -2.0); cf.add(mach);
    for (const cz of [-2.3, -1.7]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.08, 10), this.mats.white); cup.position.set(10.6, 0.89, cz); cf.add(cup); }
    // wall split AC unit
    const ac = D('new_ac');
    const sp = new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.32, 0.24, 2, 0.06), this.mats.white); sp.position.set(ROOM.maxX - 0.13, 3.55, 2.2); sp.rotation.y = -Math.PI / 2; ac.add(sp);
    const led = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.05), new THREE.MeshBasicMaterial({ color: '#5ad1ff', toneMapped: false })); led.position.set(ROOM.maxX - 0.255, 3.58, 2.2); led.rotation.y = -Math.PI / 2; ac.add(led);
    // candy bowl
    const cd = D('candy');
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), this.mats.tableGlass); bowl.position.set(5.0, 1.25, -5.8); cd.add(bowl);
    const cols = ['#e3262f', '#f6c63d', '#2fbf4f', '#3fa7d6'];
    for (let i = 0; i < 10; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: cols[i % 4], roughness: 0.3 })); s.position.set(5.0 + rnd(-0.07, 0.07), 1.18 + rnd(0, 0.04), -5.8 + rnd(-0.07, 0.07)); cd.add(s); }
  }

  _lights() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight('#ffffff', '#cdbba9', 0.75));
    const d = new THREE.DirectionalLight('#fff3e2', 1.25); d.position.set(4, 10, 7); s.add(d);
    const d2 = new THREE.DirectionalLight('#e8f0ff', 0.35); d2.position.set(-6, 6, -4); s.add(d2);
    // recessed downlights (instanced) + fake floor reflections + wall scallops
    const pts = [];
    for (let x = -9; x <= 9.01; x += 3) for (let z = -7; z <= 7.01; z += 2.8) pts.push([x, z]);
    const disc = new THREE.InstancedMesh(new THREE.CircleGeometry(0.13, 20), new THREE.MeshBasicMaterial({ color: '#fffaf0', toneMapped: false }), pts.length);
    const refl = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: radialTex('rgba(255,246,230,0.22)', 'rgba(255,246,230,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), pts.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    pts.forEach(([x, z], i) => {
      q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)); m.compose(new THREE.Vector3(x, ROOM.H - 0.005, z), q, new THREE.Vector3(1, 1, 1)); disc.setMatrixAt(i, m);
      q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)); m.compose(new THREE.Vector3(x, 0.004, z), q, new THREE.Vector3(1, 1, 1)); refl.setMatrixAt(i, m);
    });
    s.add(disc, refl);
    // wall scallops
    const sc = scallopTex();
    const scm = new THREE.MeshBasicMaterial({ map: sc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.3, toneMapped: false });
    const sg = new THREE.PlaneGeometry(1.5, 2.6);
    const wallLights = [];
    for (let z = -7; z <= 7.01; z += 2.8) { wallLights.push([ROOM.minX + 0.02, z, Math.PI / 2]); wallLights.push([ROOM.maxX - 0.02, z, -Math.PI / 2]); }
    for (let x = 0.5; x <= 9.6; x += 2.3) wallLights.push([x, ROOM.minZ + 0.02, 0, true]);
    const scI = new THREE.InstancedMesh(sg, scm, wallLights.length);
    wallLights.forEach(([a, b, ry, back], i) => {
      const p = back ? new THREE.Vector3(a, ROOM.H - 1.3, b) : new THREE.Vector3(a, ROOM.H - 1.3, b);
      q.setFromEuler(new THREE.Euler(0, ry, 0)); m.compose(p, q, new THREE.Vector3(1, 1, 1)); scI.setMatrixAt(i, m);
    });
    s.add(scI);
    // soft contact shadow under counter and sofas (cheap blobs)
    const blob = radialTex('rgba(60,40,30,.45)', 'rgba(60,40,30,0)');
    const bm = new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false });
    const addBlob = (x, z, w, d) => { const b = new THREE.Mesh(new THREE.PlaneGeometry(w, d), bm); b.rotation.x = -Math.PI / 2; b.position.set(x, 0.003, z); s.add(b); };
    addBlob(4.9, -6.0, 7.8, 1.8); addBlob(-7.8, -5.45, 3.4, 1.7); addBlob(10.0, 2.2, 1.7, 3.4); addBlob(-9.95, -3.4, 1.6, 1.6);
    addBlob(-7.6, -3.6, 1.9, 1.3); addBlob(-2.6, -0.8, 1.6, 1.6);
    this.blobTex = blob;
  }

  // merge static meshes by material to cut draw calls dramatically
  _merge() {
    this.static.updateMatrixWorld(true);
    const byMat = new Map();
    this.static.traverse((o) => {
      if (!o.isMesh) return;
      if (!byMat.has(o.material)) byMat.set(o.material, []);
      byMat.get(o.material).push(o);
    });
    const merged = new THREE.Group();
    for (const [mat, meshes] of byMat) {
      const geos = meshes.map((me) => {
        let g = me.geometry.index ? me.geometry.toNonIndexed() : me.geometry.clone();
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        g.applyMatrix4(me.matrixWorld);
        return g;
      });
      const mg = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!mg) continue;
      const mesh = new THREE.Mesh(mg, mat);
      mesh.matrixAutoUpdate = false;
      merged.add(mesh);
    }
    this.scene.remove(this.static);
    this.static.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    this.static = merged; this.scene.add(merged);
  }

  _anchors() {
    const V = (x, z) => new THREE.Vector3(x, 0, z);
    return {
      outside: V(-4.6, -13), door: V(-4.6, -8.6), inside: V(-4.6, -7.2), hub: V(-3.8, -4.4), mid: V(0.4, -3.2),
      seats: [
        ...this.leftSeats.map((s) => ({ ...s, path: [V(s.front.x, -4.45)] })),
        ...this.armSeat.map((s) => ({ ...s, path: [V(-8.95, -4.45), V(-8.95, -3.4)] })),
        ...this.rightSeats.map((s) => ({ ...s, path: [V(0.4, -3.2), V(8.9, s.pos.z)] })),
      ],
      counter: { pos: V(this.stationX, -5.2), face: Math.PI },
      colleagueCounter: { pos: V(this.colleagueX, -5.2), face: Math.PI },
      station: V(this.stationX, -7.05),
      colleague: V(this.colleagueX, -7.05),
      playerStart: V(0.6, 3.2),
      manager: V(-0.3, 0.9),
    };
  }

  update(dt, t) {
    if (this.clockHands && this.decor.clock.visible) {
      const d = new Date();
      this.clockHands[0].rotation.x = -((d.getHours() % 12) + d.getMinutes() / 60) / 12 * Math.PI * 2;
      this.clockHands[1].rotation.x = -(d.getMinutes() / 60) * Math.PI * 2;
    }
  }

  setShop(shop) {
    const old = this.signMat.map; this.signMat.map = signTexture(this.logoImg, shop); this.signMat.needsUpdate = true; old.dispose();
  }

  setDecor(owned) {
    for (const id in this.decor) this.decor[id].visible = !!owned[id];
  }
}
