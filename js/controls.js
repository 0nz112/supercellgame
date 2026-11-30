// Input (keyboard, floating joystick, touch/mouse camera) + professional third-person camera rig.
import * as THREE from 'three';
import { ROOM } from './world.js';

const damp = (cur, tgt, k, dt) => cur + (tgt - cur) * (1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

export class Input {
  constructor(canvas, ui) {
    this.canvas = canvas; this.ui = ui;
    this.keys = new Set();
    this.joy = { x: 0, y: 0, active: false, id: null };
    this.look = { dx: 0, dy: 0, zoom: 0 };
    this.lastLookTime = -10;
    this.ptrs = new Map();
    this.onKey = () => {}; this.onTap = () => {};
    this.enabled = true; this.sens = 1;
    this._keyboard(); this._pointers(); this._buildJoystick();
  }
  _keyboard() {
    addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k)) e.preventDefault();
      if (!e.repeat) this.onKey(k);
      this.keys.add(k);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this._joyEnd(); });
  }
  _pointers() {
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => {
      try { c.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: 0 });
    });
    c.addEventListener('pointermove', (e) => {
      const p = this.ptrs.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.moved += Math.abs(dx) + Math.abs(dy);
      if (this.ptrs.size === 1 && p.moved > 6 && this.enabled) {
        const s = (e.pointerType === 'mouse' ? 0.0052 : 0.0068) * this.sens;
        this.look.dx += dx * s; this.look.dy += dy * s; this.lastLookTime = performance.now() / 1000;
      } else if (this.ptrs.size === 2) {
        const [a, b] = [...this.ptrs.values()];
        const before = Math.hypot(a.x - b.x, a.y - b.y);
        p.x = e.clientX; p.y = e.clientY;
        const after = Math.hypot(a.x - b.x, a.y - b.y);
        this.look.zoom -= (after - before) * 0.02; this.lastLookTime = performance.now() / 1000;
        return;
      }
      p.x = e.clientX; p.y = e.clientY;
    });
    const end = (e) => {
      const p = this.ptrs.get(e.pointerId); if (!p) return;
      this.ptrs.delete(e.pointerId);
      if (p.moved < 10 && performance.now() - p.t < 400 && e.type === 'pointerup' && this.enabled) this.onTap(e.clientX, e.clientY);
    };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    c.addEventListener('wheel', (e) => { e.preventDefault(); if (!this.enabled) return; this.look.zoom += Math.sign(e.deltaY) * 0.6; this.lastLookTime = performance.now() / 1000; }, { passive: false });
  }
  _buildJoystick() {
    const zone = document.createElement('div'); zone.className = 'joyzone';
    const joy = document.createElement('div'); joy.className = 'joy';
    joy.innerHTML = '<span class="ar l"></span><span class="ar r"></span><div class="k"></div>';
    zone.appendChild(joy); this.ui.appendChild(zone);
    this.zone = zone; this.joyEl = joy; this.knob = joy.querySelector('.k');
    this.R = 64;
    this._joyHome();
    addEventListener('resize', () => { if (!this.joy.active) this._joyHome(); });
    zone.addEventListener('pointerdown', (e) => {
      if (this.joy.active || !this.enabled) return;
      e.preventDefault(); try { zone.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      this.joy.active = true; this.joy.id = e.pointerId;
      const zr = zone.getBoundingClientRect();
      // floating base: re-centres under the thumb (kept fully on screen)
      this.bx = Math.max(95, Math.min(e.clientX - zr.left, zr.width - 40));
      this.by = Math.max(60, Math.min(e.clientY - zr.top, zr.height - 95));
      this._placeJoy(); this._joyMove(e);
    });
    zone.addEventListener('pointermove', (e) => { if (this.joy.active && e.pointerId === this.joy.id) this._joyMove(e); });
    const up = (e) => { if (e.pointerId === this.joy.id) this._joyEnd(); };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up); zone.addEventListener('lostpointercapture', up);
  }
  _joyHome() { const zr = this.zone.getBoundingClientRect(); this.bx = 125; this.by = Math.max(100, zr.height - 120); this._placeJoy(); this.knob.style.transform = ''; }
  _placeJoy() { this.joyEl.style.left = this.bx + 'px'; this.joyEl.style.top = this.by + 'px'; }
  _joyMove(e) {
    const zr = this.zone.getBoundingClientRect();
    let dx = e.clientX - zr.left - this.bx, dy = e.clientY - zr.top - this.by;
    const d = Math.hypot(dx, dy);
    if (d > this.R) { dx *= this.R / d; dy *= this.R / d; }
    this.knob.style.transform = `translate(${dx}px,${dy}px)`;
    let x = dx / this.R, y = -dy / this.R;
    const m = Math.hypot(x, y), dead = 0.14;
    if (m < dead) { x = 0; y = 0; } else { const s = Math.min(1, (m - dead) / (1 - dead)) / m; x *= s; y *= s; }
    this.joy.x = x; this.joy.y = y;
  }
  _joyEnd() { this.joy.active = false; this.joy.id = null; this.joy.x = 0; this.joy.y = 0; if (this.zone) this._joyHome(); }

  // movement intent in camera space: x = right, y = forward (magnitude 0..1)
  getMove() {
    if (!this.enabled) return { x: 0, y: 0 };
    let x = this.joy.x, y = this.joy.y;
    const K = this.keys;
    if (K.has('KeyW') || K.has('ArrowUp')) y += 1;
    if (K.has('KeyS') || K.has('ArrowDown')) y -= 1;
    if (K.has('KeyD') || K.has('ArrowRight')) x += 1;
    if (K.has('KeyA') || K.has('ArrowLeft')) x -= 1;
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    return { x, y };
  }
  consumeLook() { const l = { ...this.look }; this.look.dx = 0; this.look.dy = 0; this.look.zoom = 0; return l; }
  reset() { this.keys.clear(); this._joyEnd(); this.ptrs.clear(); this.consumeLook(); }
}

export class CameraRig {
  constructor(camera) {
    this.cam = camera;
    this.yaw = 0; this.pitch = 0.36; this.dist = 5.2;
    this.tYaw = 0; this.tPitch = 0.36; this.tDist = 5.2;
    this.target = new THREE.Vector3(); this.tTarget = new THREE.Vector3();
    this.focus = null; this.autoFollow = true;
    this.curDist = 5.2;
    this._tmp = new THREE.Vector3();
  }
  snap(pos, yaw) { this.target.copy(pos).y += 1.35; this.tTarget.copy(this.target); if (yaw !== undefined) { this.yaw = this.tYaw = yaw; } this.curDist = this.dist; }
  setFocus(f) { this.focus = f; }
  clearFocus() { this.focus = null; }
  // player: {pos, facing, speed}
  update(dt, input, player, now) {
    const look = input.consumeLook();
    if (!this.focus) {
      this.tYaw -= look.dx; this.tPitch = Math.min(1.15, Math.max(0.08, this.tPitch + look.dy * 0.85));
      this.tDist = Math.min(9, Math.max(2.6, this.tDist + look.zoom));
      // auto-follow: ease in behind the player while walking (after the user stops steering the camera)
      if (this.autoFollow && player.speed > 0.4 && now - input.lastLookTime > 1.4) {
        const want = player.facing + Math.PI;
        const d = angDiff(this.tYaw, want);
        if (Math.abs(d) < 2.5) this.tYaw += d * Math.min(1, dt * 1.1 * Math.min(1, player.speed / 2));
      }
      this.tTarget.set(player.pos.x, 1.35, player.pos.z);
    }
    const f = this.focus;
    const gy = f ? f.yaw : this.tYaw, gp = f ? f.pitch : this.tPitch, gd = f ? f.dist : this.tDist;
    if (f) this.tTarget.copy(f.target);
    // critically-damped follow → smooth, no jitter
    this.yaw += angDiff(this.yaw, gy) * (1 - Math.exp(-(f ? 4 : 13) * dt));
    this.pitch = damp(this.pitch, gp, f ? 4 : 13, dt);
    this.dist = damp(this.dist, gd, f ? 4 : 9, dt);
    this.target.x = damp(this.target.x, this.tTarget.x, f ? 4 : 16, dt);
    this.target.y = damp(this.target.y, this.tTarget.y, f ? 4 : 16, dt);
    this.target.z = damp(this.target.z, this.tTarget.z, f ? 4 : 16, dt);
    // collision against room bounds (shorten boom)
    const dir = this._tmp.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    const pad = 0.3;
    let tMax = this.dist;
    const lim = (o, d, lo, hi) => { if (d > 1e-4) return (hi - o) / d; if (d < -1e-4) return (lo - o) / d; return Infinity; };
    tMax = Math.min(tMax, lim(this.target.x, dir.x, ROOM.minX + pad, ROOM.maxX - pad));
    tMax = Math.min(tMax, lim(this.target.z, dir.z, ROOM.minZ + pad, ROOM.maxZ - pad));
    tMax = Math.min(tMax, lim(this.target.y, dir.y, 0.3, ROOM.H - 0.25));
    tMax = Math.max(0.8, tMax);
    this.curDist = tMax < this.curDist ? damp(this.curDist, tMax, 25, dt) : damp(this.curDist, tMax, 5, dt);
    this.cam.position.copy(this.target).addScaledVector(dir, this.curDist);
    this.cam.lookAt(this.target);
  }
  // camera-relative basis for movement
  basis() { return { fx: -Math.sin(this.yaw), fz: -Math.cos(this.yaw), rx: Math.cos(this.yaw), rz: -Math.sin(this.yaw) }; }
}
