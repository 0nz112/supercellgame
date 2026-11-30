// Stylised cartoon characters (reference: big eyes, voluminous hair, suit + red tie).
// Every body part is ONE merged vertex-coloured mesh → ~7 draw calls per character.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.55 });
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

const G = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  sphereLo: new THREE.SphereGeometry(1, 12, 9),
  circle: new THREE.CircleGeometry(1, 18),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
  cap: (r, l) => new THREE.CapsuleGeometry(r, l, 5, 14),
};

function part(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  _m.compose(_p.set(...pos), _q.setFromEuler(_e.set(...rot)), _s.set(...scl));
  g.applyMatrix4(_m);
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const merge = (parts) => { const g = mergeGeometries(parts, false); parts.forEach((p) => p.dispose()); return g; };
const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
function shapeGeo(pts) { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); return new THREE.ShapeGeometry(s); }

// ---------------- head ----------------
function buildHead(o) {
  const P = [];
  const skin = o.skin, hair = o.hair;
  P.push(part(G.sphere, skin, [0, 0, 0], [0, 0, 0], [0.2, 0.212, 0.192]));
  P.push(part(G.sphereLo, skin, [0, -0.03, 0.188], [0, 0, 0], [0.028, 0.025, 0.022]));                 // nose
  // eyes: white, iris, pupil, highlight
  for (const sx of [-1, 1]) {
    const x = 0.074 * sx, ry = 0.36 * sx;
    P.push(part(G.sphere, '#ffffff', [x, 0.02, 0.163], [0, 0, 0], [0.05, 0.058, 0.03]));
    P.push(part(G.circle, o.eye || '#5a3a20', [x * 1.0, 0.017, 0.1935], [0, ry, 0], [0.034, 0.038, 1]));
    P.push(part(G.circle, '#141010', [x * 1.0, 0.017, 0.1945], [0, ry, 0], [0.019, 0.021, 1]));
    P.push(part(G.circle, '#ffffff', [x + 0.012, 0.032, 0.1955], [0, ry, 0], [0.009, 0.009, 1]));
    // brows
    P.push(part(G.box, o.brow || shade(hair, 0.9), [x, 0.098, 0.176], [-0.2, ry * 0.8, -0.1 * sx * (o.angryBrow ? -2.5 : 1)], [0.078, 0.019, 0.022]));
  }
  // smile
  P.push(part(new THREE.TorusGeometry(0.036, 0.008, 6, 14, Math.PI), '#8e3434', [0, -0.08, 0.177], [-0.25, 0, Math.PI], [1, 0.75, 1]));
  if (o.beard) {
    P.push(part(G.sphere, hair, [0, -0.115, 0.07], [0, 0, 0], [0.17, 0.11, 0.14]));
    P.push(part(G.box, hair, [0, -0.052, 0.176], [-0.2, 0, 0], [0.09, 0.016, 0.02]));
  }
  if (o.hijab) {
    const phiS = Math.PI / 2 + 0.92, phiL = Math.PI * 2 - 1.84;
    P.push(part(new THREE.SphereGeometry(0.232, 24, 16, phiS, phiL, 0, Math.PI * 0.8), o.hijab, [0, 0.012, -0.012]));
    P.push(part(G.sphere, o.hijab, [0, -0.18, -0.01], [0, 0, 0], [0.2, 0.13, 0.18]));
    P.push(part(new THREE.TorusGeometry(0.205, 0.03, 8, 24, Math.PI * 1.15), o.hijab, [0, 0.005, 0.035], [0, 0, -Math.PI * 0.075 + Math.PI * 0.0], [1, 1.08, 1]));
  } else {
    // ears
    for (const sx of [-1, 1]) P.push(part(G.sphereLo, skin, [0.195 * sx, -0.01, 0], [0, 0, 0], [0.028, 0.05, 0.04]));
    if (o.hairStyle !== 'bald') {
      P.push(part(G.sphere, hair, [0, 0.085, -0.04], [0, 0, 0], [0.208, 0.185, 0.205]));              // cap
      P.push(part(G.sphere, hair, [0, 0.0, -0.075], [0, 0, 0], [0.19, 0.19, 0.16]));                  // back
      for (const sx of [-1, 1]) P.push(part(G.sphereLo, hair, [0.17 * sx, 0.06, -0.04], [0, 0, 0], [0.06, 0.1, 0.13])); // sides
      if (o.hairStyle === 'quiff') {   // voluminous swept-up hair (reference)
        const tufts = [[0, 0.215, 0.07, 0.1], [-0.08, 0.2, 0.04, 0.09], [0.08, 0.205, 0.05, 0.09], [0, 0.23, -0.04, 0.1],
          [-0.11, 0.17, 0.09, 0.07], [0.1, 0.18, 0.1, 0.07], [0.03, 0.19, 0.13, 0.07], [-0.13, 0.13, -0.06, 0.08], [0.13, 0.14, -0.05, 0.08]];
        for (const [x, y, z, r] of tufts) P.push(part(G.sphereLo, hair, [x, y, z], [0.3, 0, x * 2], [r * 1.1, r * 0.85, r]));
      } else {
        P.push(part(G.sphereLo, hair, [0, 0.17, 0.06], [0.4, 0, 0], [0.16, 0.07, 0.11]));
      }
    }
  }
  return merge(P);
}

// ---------------- torso ----------------
function buildTorso(o) {
  const P = [], v = o.variant;
  const top = o.top, skin = o.skin;
  P.push(part(G.cyl, skin, [0, 1.465, 0], [0, 0, 0], [0.058, 0.12, 0.058]));                      // neck
  if (v === 'abaya' || v === 'hijab' || v === 'dishdasha') {
    const lowR = v === 'dishdasha' ? 0.27 : 0.31;
    const prof = [[0.001, 0.02], [lowR, 0.02], [lowR * 0.93, 0.35], [0.22, 0.8], [0.215, 0.95]].map(([r, y]) => new THREE.Vector2(r, y));
    P.push(part(new THREE.LatheGeometry(prof, 18), o.bottom, [0, 0, 0], [0, 0, 0], [1, 1, 0.82]));
    P.push(part(G.cap(0.17, 0.3), top, [0, 1.13, 0], [0, 0, 0], [1.25, 1, 0.8]));
    if (v === 'dishdasha') {
      P.push(part(G.box, shade(top, 0.92), [0, 1.3, 0.138], [-0.12, 0, 0], [0.025, 0.2, 0.01]));
      P.push(part(G.cyl, top, [0, 1.42, 0], [0, 0, 0], [0.08, 0.06, 0.07]));
    }
    if (v === 'hijab' || v === 'abaya') P.push(part(new THREE.CylinderGeometry(0.11, 0.25, 0.22, 18, 1, true), o.scarf, [0, 1.43, -0.005], [0, 0, 0], [1, 1, 0.85]));
    if (v === 'hijab') P.push(part(G.cyl, shade(o.bottom, 0.8), [0, 0.86, 0], [0, 0, 0], [0.215, 0.05, 0.175]));
  } else {
    P.push(part(G.cap(0.17, 0.3), top, [0, 1.13, 0], [0, 0, 0], [1.25, 1, 0.78]));
    P.push(part(G.cap(0.165, 0.06), o.bottom, [0, 0.86, 0], [0, 0, 0], [1.2, 1, 0.8]));          // hips
    if (v === 'suit') {
      P.push(part(shapeGeo([[-0.075, 0.11], [0.075, 0.11], [0, -0.13]]), o.shirt, [0, 1.32, 0.134], [-0.12, 0, 0]));
      P.push(part(shapeGeo([[-0.02, 0.085], [0.02, 0.085], [0.03, -0.11], [0, -0.15], [-0.03, -0.11]]), o.tie, [0, 1.3, 0.1372], [-0.12, 0, 0]));
      P.push(part(G.sphereLo, o.tie, [0, 1.405, 0.13], [0, 0, 0], [0.025, 0.02, 0.015]));
      const lap = shade(top, 0.78);
      P.push(part(shapeGeo([[-0.075, 0.11], [-0.11, 0.06], [-0.012, -0.13]]), lap, [0, 1.32, 0.1355], [-0.12, 0, 0]));
      P.push(part(shapeGeo([[0.075, 0.11], [0.012, -0.13], [0.11, 0.06]]), lap, [0, 1.32, 0.1355], [-0.12, 0, 0]));
      P.push(part(G.cyl, o.shirt, [0, 1.43, 0], [0, 0, 0], [0.072, 0.05, 0.062]));                   // collar
      P.push(part(G.cyl, '#1a1a1a', [0, 0.9, 0], [0, 0, 0], [0.207, 0.04, 0.165]));                 // belt
      P.push(part(G.box, '#bfc3c9', [0, 0.9, 0.165], [0, 0, 0], [0.04, 0.03, 0.01]));
      P.push(part(G.sphereLo, '#222', [0, 1.08, 0.134], [0, 0, 0], [0.012, 0.012, 0.006]));
      P.push(part(G.box, lap, [-0.13, 1.02, 0.12], [0, -0.3, 0], [0.08, 0.012, 0.01]));            // pockets
      P.push(part(G.box, lap, [0.13, 1.02, 0.12], [0, 0.3, 0], [0.08, 0.012, 0.01]));
    } else if (v === 'hoodie') {
      P.push(part(new THREE.TorusGeometry(0.11, 0.055, 8, 16), top, [0, 1.43, -0.07], [Math.PI / 2.3, 0, 0], [1.1, 1, 1]));
      P.push(part(G.box, shade(top, 0.85), [0, 1.0, 0.13], [0, 0, 0], [0.2, 0.1, 0.02]));
      for (const sx of [-1, 1]) P.push(part(G.box, '#f2f2f2', [0.035 * sx, 1.3, 0.14], [0, 0, 0], [0.008, 0.12, 0.008]));
    } else {
      P.push(part(G.cyl, shade(top, 0.9), [0, 1.43, 0], [0, 0, 0], [0.075, 0.04, 0.065]));
      P.push(part(shapeGeo([[-0.05, 0.08], [0.05, 0.08], [0, -0.04]]), shade(top, 0.75), [0, 1.34, 0.134], [-0.12, 0, 0]));
    }
  }
  if (o.bag) P.push(part(G.box, o.bag, [0.27, 0.95, 0.02], [0, 0, 0.08], [0.08, 0.2, 0.26]));
  return merge(P);
}

function buildArm(o) {
  const P = [];
  P.push(part(G.cap(0.062, 0.34), o.sleeve, [0, -0.23, 0]));
  if (o.cuff) P.push(part(G.cyl, o.cuff, [0, -0.42, 0], [0, 0, 0], [0.058, 0.04, 0.058]));
  P.push(part(G.sphere, o.skin, [0, -0.5, 0.005], [0, 0, 0], [0.055, 0.068, 0.045]));
  P.push(part(G.sphereLo, o.skin, [0, -0.49, 0.04], [0.4, 0, 0], [0.02, 0.035, 0.02]));          // thumb
  return merge(P);
}
function buildThigh(o) { return merge([part(G.cap(0.083, 0.24), o.bottom, [0, -0.19, 0])]); }
function buildShin(o) {
  return merge([
    part(G.cap(0.075, 0.24), o.bottom, [0, -0.17, 0]),
    part(G.sphere, o.shoe, [0, -0.375, 0.045], [0, 0, 0], [0.078, 0.06, 0.145]),
    part(G.box, shade(o.shoe, 0.6), [0, -0.425, 0.045], [0, 0, 0], [0.14, 0.02, 0.28]),
  ]);
}

const CACHE = new Map();
function geos(o) {
  const key = JSON.stringify(o);
  if (CACHE.has(key)) return CACHE.get(key);
  const v = {
    head: buildHead(o), torso: buildTorso(o), arm: buildArm(o), thigh: buildThigh(o), shin: buildShin(o),
  };
  CACHE.set(key, v);
  return v;
}

let blobMat = null;
function blob() {
  if (!blobMat) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(40,25,15,.5)'); gr.addColorStop(1, 'rgba(40,25,15,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    blobMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), blobMat);
  m.rotation.x = -Math.PI / 2; m.position.y = 0.005; return m;
}

// ---------------- presets ----------------
export const SKINS = ['#f3cba8', '#e9b98f', '#d9a47a', '#c68b62', '#f6d4b5'];
const HAIRS = ['#3b2418', '#2a1a12', '#1d1512', '#4a2c1a', '#5a3a22'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function playerLook(outfit) {
  return { variant: 'suit', skin: '#f3cba8', hair: '#4a2a1c', hairStyle: 'quiff', top: outfit.suit, bottom: outfit.suit, shirt: outfit.shirt, tie: outfit.tie, sleeve: outfit.suit, cuff: outfit.shirt, shoe: '#2a1c17' };
}
export function colleagueLook() {
  return { variant: 'suit', skin: '#e2ae85', hair: '#231812', hairStyle: 'short', beard: true, top: '#2d3340', bottom: '#2d3340', shirt: '#ffffff', tie: '#e3262f', sleeve: '#2d3340', cuff: '#ffffff', shoe: '#1d1512' };
}
export function managerLook() {
  return { variant: 'suit', skin: '#e9b98f', hair: '#6b6b6b', hairStyle: 'short', beard: true, top: '#5d6470', bottom: '#5d6470', shirt: '#eaf1ff', tie: '#1f2f52', sleeve: '#5d6470', cuff: '#eaf1ff', shoe: '#1d1512' };
}
export function randomLook(gender, angry = false) {
  const skin = pick(SKINS);
  if (gender === 'f') {
    if (Math.random() < 0.55) {
      return { variant: 'abaya', skin, hair: '#111', hijab: '#15151a', scarf: '#15151a', top: '#15151a', bottom: '#15151a', sleeve: '#15151a', shoe: '#1a1a1a', bag: pick(['#8b5a2b', '#a0673a', '#6b3f25']), angryBrow: angry };
    }
    const hj = pick(['#7a4b6b', '#3d5a80', '#9c6b3e', '#5b6b4a', '#b04a5a', '#e7d8c9']);
    const coat = pick(['#c9b79c', '#2f3b52', '#6b4f3a', '#8a8f99', '#4a5a6a']);
    return { variant: 'hijab', skin, hair: '#111', hijab: hj, scarf: hj, top: coat, bottom: shade(coat, 0.85), sleeve: coat, shoe: '#2a2220', bag: Math.random() < 0.5 ? pick(['#8b5a2b', '#222']) : undefined, angryBrow: angry };
  }
  const r = Math.random(), hair = pick(HAIRS);
  if (r < 0.22) return { variant: 'dishdasha', skin, hair, hairStyle: 'short', beard: Math.random() < 0.6, top: '#f4f4f2', bottom: '#f1f1ee', sleeve: '#f4f4f2', shoe: '#5a3e2b', angryBrow: angry };
  if (r < 0.5) { const c = pick(['#b8282e', '#2f6db5', '#3d3d3d', '#2e8b57', '#6a4c93']); return { variant: 'hoodie', skin, hair, hairStyle: Math.random() < 0.5 ? 'quiff' : 'short', top: c, bottom: '#2b3442', sleeve: c, shoe: '#f2f2f2', angryBrow: angry }; }
  if (r < 0.62) return { variant: 'suit', skin, hair, hairStyle: 'short', beard: Math.random() < 0.5, top: '#4a4f5a', bottom: '#4a4f5a', shirt: '#e9eef5', tie: pick(['#1f2f52', '#6b3a2a', '#2d4f8a']), sleeve: '#4a4f5a', cuff: '#e9eef5', shoe: '#1d1512', angryBrow: angry };
  const c = pick(['#f0f0f0', '#9cc3e6', '#d6c9a8', '#7d8b99', '#c9d9c0', '#3a4a5a']);
  return { variant: 'casual', skin, hair, hairStyle: Math.random() < 0.4 ? 'quiff' : 'short', beard: Math.random() < 0.5, top: c, bottom: pick(['#2b3442', '#3d3a36', '#59606b']), sleeve: c, shoe: pick(['#2a2220', '#f2f2f2', '#5a3e2b']), angryBrow: angry };
}

// ---------------- rig ----------------
export class Character {
  constructor(look) {
    this.root = new THREE.Group();
    this.body = new THREE.Group(); this.root.add(this.body);
    this.shadow = blob(); this.root.add(this.shadow);
    this.state = 'idle'; this.t = Math.random() * 10; this.phase = 0; this.walkAmt = 0; this.speed = 0;
    this.sitAmt = 0; this.typeAmt = 0; this.talkAmt = 0; this.waveAmt = 0;
    this.setLook(look);
  }
  setLook(look) {
    this.look = look;
    for (const c of [...this.body.children]) this.body.remove(c);
    const g = geos(look);
    const robe = ['abaya', 'hijab', 'dishdasha'].includes(look.variant);
    this.robe = robe;
    this.torso = new THREE.Mesh(g.torso, MAT); this.body.add(this.torso);
    this.headPivot = new THREE.Group(); this.headPivot.position.set(0, 1.5, 0); this.body.add(this.headPivot);
    this.head = new THREE.Mesh(g.head, MAT); this.head.position.y = 0.17; this.headPivot.add(this.head);
    this.arms = [-1, 1].map((sx) => {
      const p = new THREE.Group(); p.position.set(0.255 * sx, 1.37, 0); p.rotation.z = 0.07 * sx;
      p.add(new THREE.Mesh(g.arm, MAT)); this.body.add(p); return p;
    });
    this.legs = [-1, 1].map((sx) => {
      const hip = new THREE.Group(); hip.position.set(0.095 * sx, 0.84, 0);
      hip.add(new THREE.Mesh(g.thigh, MAT));
      const knee = new THREE.Group(); knee.position.y = -0.4; knee.add(new THREE.Mesh(g.shin, MAT)); hip.add(knee);
      hip.knee = knee; this.body.add(hip); return hip;
    });
  }
  // dt in s; moving speed in m/s
  update(dt, speed = 0) {
    this.t += dt;
    const k = (r) => 1 - Math.exp(-r * dt);
    const sitting = this.state === 'sit' || this.seated;
    const walking = speed > 0.05 && !sitting;
    this.walkAmt += ((walking ? Math.min(1, speed / 1.6 + 0.35) : 0) - this.walkAmt) * k(10);
    this.sitAmt += ((sitting ? 1 : 0) - this.sitAmt) * k(7);
    this.typeAmt += ((this.state === 'type' ? 1 : 0) - this.typeAmt) * k(6);
    this.talkAmt += ((this.state === 'talk' ? 1 : 0) - this.talkAmt) * k(6);
    this.waveAmt += ((this.state === 'wave' ? 1 : 0) - this.waveAmt) * k(6);
    this.phase += dt * (speed * 4.6 + (walking ? 1.2 : 0));
    const w = this.walkAmt, s = Math.sin(this.phase), c = Math.cos(this.phase);
    const legAmp = this.robe ? 0.32 : 0.6;
    const [L, R] = this.legs, [AL, AR] = this.arms;
    const sit = this.sitAmt;
    // legs
    L.rotation.x = s * legAmp * w * (1 - sit) - 1.45 * sit;
    R.rotation.x = -s * legAmp * w * (1 - sit) - 1.45 * sit;
    L.knee.rotation.x = Math.max(0, -c) * 0.75 * w * (1 - sit) + 1.45 * sit;
    R.knee.rotation.x = Math.max(0, c) * 0.75 * w * (1 - sit) + 1.45 * sit;
    // arms
    const breathe = Math.sin(this.t * 1.8);
    const tA = this.typeAmt, tk = Math.sin(this.t * 18) * 0.05 * tA;
    AL.rotation.x = -s * 0.5 * w + (-1.05 + tk) * tA - 0.25 * sit + breathe * 0.02;
    AR.rotation.x = s * 0.5 * w + (-1.05 - tk) * tA - 0.25 * sit + breathe * 0.02 - this.talkAmt * (0.5 + Math.sin(this.t * 3.1) * 0.25);
    AL.rotation.z = -0.07 - 0.04 * w + 0.28 * tA;
    AR.rotation.z = 0.07 + 0.04 * w - 0.28 * tA + this.waveAmt * 2.6;
    if (this.waveAmt > 0.01) AR.rotation.x += Math.sin(this.t * 9) * 0.3 * this.waveAmt;
    // body
    this.body.position.y = Math.abs(c) * 0.035 * w - 0.29 * sit;
    this.body.position.z = -0.1 * sit;
    this.body.rotation.x = 0.04 * w - 0.05 * sit;
    this.torso.scale.y = 1 + breathe * 0.008;
    // head
    const hp = this.headPivot;
    hp.rotation.y = Math.sin(this.t * 0.45) * 0.12 * (1 - w) * (1 - tA);
    hp.rotation.x = this.talkAmt * Math.sin(this.t * 6) * 0.06 + tA * 0.12;
    hp.rotation.z = Math.sin(this.t * 0.7) * 0.03 * (1 - w);
    this.shadow.scale.setScalar(1 - sit * 0.2);
  }
  dispose() { this.root.parent && this.root.parent.remove(this.root); }
}
