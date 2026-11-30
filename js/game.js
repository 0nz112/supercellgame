// Game logic: player, customers, colleague (Abu Haider), manager tutorial (Ustadh Raad),
// intake dialogue, the company-system station, scoring, progression, missions, shop.
import * as THREE from 'three';
import { Character, playerLook, colleagueLook, managerLook, randomLook } from './chars.js';
import { angDiff } from './controls.js';
import { ROOM } from './world.js';
import { h, fmt, iqd } from './ui.js';
import { sfx, saveState, wipeState, setSound } from './core.js';
import { genCustomer, FLOWS, STEPS, STEP_TITLES, asksFor, pick, shuffle } from './services.js';

const WALK = 2.5, R = 0.33;
const dampA = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
const V = (x, z) => new THREE.Vector3(x, 0, z);
const TIPS = [
  'دايماً تحقق من الاسم والرقم قبل ما تكمل، الأسماء المتشابهة هواية!',
  'الزبون الغاضب هدّيه بكلمة طيبة أول، وبعدين اشتغل.',
  'إذا الزبون ما يعرف اسم الباقة، اسأله عن استخدامه للنت.',
  'أكّد الطلب ويا الزبون قبل الفاتورة، هاي أهم خطوة.',
  'الانقطاع الكامل أو ماكو اتصال: أولويته عالية.',
  'الشاشة الثانية من المتجر تعطيك وقت إضافي بكل معاملة.',
  'لا تخلي الزبون ينتظر هواية، صبره يخلص ويطلع زعلان!',
  'من الكاونتر تگدر تنادي الزبون التالي مباشرة.',
];

export class Game {
  constructor(ctx) {
    Object.assign(this, ctx); // scene, camera, world, ui, input, rig, D, state, labelsEl, isTouch, onLook
    this.time = 0; this.customers = []; this.session = null; this.busy = false;
    this.spawnT = 6; this.autoT = 0;
    this.player = { ch: new Character(playerLook(this.outfit())), pos: this.world.anchors.playerStart.clone(), vel: new THREE.Vector3(), facing: Math.PI, speed: 0, goal: null, goalCb: null };
    this.player.ch.root.position.copy(this.player.pos); this.player.ch.root.rotation.y = this.player.facing;
    this.scene.add(this.player.ch.root);
    // colleague seated at his station
    const A = this.world.anchors;
    this.colleague = { ch: new Character(colleagueLook()), busy: null, serveT: 0 };
    this.colleague.ch.root.position.set(A.colleague.x, 0, A.colleague.z + 0.05); this.colleague.ch.seated = true;
    this.hudT = 0;
    this.scene.add(this.colleague.ch.root);
    // manager (tutorial)
    this.manager = { ch: new Character(managerLook()), pos: A.manager.clone() };
    this.manager.ch.root.position.copy(this.manager.pos); this.manager.ch.root.rotation.y = 0;
    this.manager.ch.root.visible = !this.state.tutorialDone;
    if (this.manager.ch.root.visible) this.scene.add(this.manager.ch.root);
    // seats
    this.seats = A.seats.map((s, i) => ({ ...s, i, side: i < 3 ? 'L' : i === 3 ? 'A' : 'R', taken: null }));
    // objective marker
    const mk = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 4), new THREE.MeshBasicMaterial({ color: '#f6c63d', toneMapped: false }));
    mk.rotation.x = Math.PI; mk.visible = false; this.scene.add(mk); this.marker = mk;
    this.world.setDecor(this.state.owned);
    this.rig.snap(this.player.pos, this.player.facing + Math.PI);
    this.tut = { step: this.state.tutorialDone ? 99 : 0, moved: 0 };
  }

  // ---------------- helpers ----------------
  get level() { let l = 1; for (const L of this.D.LEVELS) if (this.state.xp >= L.xp) l = L.level; return l; }
  levelInfo() {
    const L = this.D.LEVELS, lv = this.level, cur = L[lv - 1], nxt = L[lv];
    return { level: lv, title: cur.title, pct: nxt ? (this.state.xp - cur.xp) / (nxt.xp - cur.xp) : 1, next: nxt };
  }
  outfit() { const it = this.D.SHOP_ITEMS.find((i) => i.id === this.state.outfit) || this.D.SHOP_ITEMS[0]; return it.outfit; }
  effects() {
    const e = { timeBonus: 0, coinBonus: 0, patience: 0, xpBonus: 0, satBonus: 0 };
    for (const it of this.D.SHOP_ITEMS) if (it.effect && this.state.owned[it.id]) for (const k in it.effect) e[k] += it.effect[k];
    return e;
  }
  save() { saveState(this.state); }
  modalOpen() { return this.ui.modals.length > 0 || !!this.ui.dlgEl; }

  // ---------------- customers ----------------
  spawnCustomer(force) {
    const free = this.seats.filter((s) => !s.taken);
    if (!free.length) return null;
    const c = genCustomer(this.D, this.level, this.state, force || {});
    const ch = new Character(randomLook(c.gender, c.personality === 'angry'));
    const seat = force && force.seat !== undefined ? this.seats[force.seat] : pick(free);
    seat.taken = c.id;
    const A = this.world.anchors;
    const cu = { c, ch, pos: A.outside.clone(), facing: 0, path: [A.door.clone(), A.inside.clone(), A.hub.clone(), ...seat.path.map((p) => p.clone()), seat.front.clone(), seat.pos.clone()],
      state: 'enter', seat, wait: 0, assigned: null, label: null, sayT: 0, speed: 1.35 + Math.random() * 0.2 };
    cu.onArrive = () => { cu.state = 'waiting'; cu.facing = seat.face; ch.state = 'sit'; };
    ch.root.position.copy(cu.pos); this.scene.add(ch.root);
    cu.label = this._label(cu);
    this.customers.push(cu);
    sfx.door();
    return cu;
  }
  _label(cu) {
    const P = this.D.PERSONALITIES[cu.c.personality];
    const el = h('div', { class: 'clabel' });
    const say = h('div', { class: 'bub', style: { display: 'none' } });
    const bub = h('div', { class: 'bub' }, h('span', { text: P.icon }), cu.c.first);
    const pat = h('div', { class: 'pat' }, h('i', { style: { width: '100%' } }));
    el.append(say, bub, pat);
    this.labelsEl.append(el);
    return { el, say, bub, pat: pat.firstChild };
  }
  custSay(cu, text, secs = 3.6) {
    if (!cu || !cu.label) return;
    cu.label.say.textContent = text; cu.label.say.style.display = ''; cu.label.el.classList.add('say'); cu.sayT = secs;
  }
  routeToCounter(cu, spot) {
    const s = cu.seat, path = [s.front.clone()];
    if (s.side !== 'R') path.push(...[...s.path].reverse().map((p) => p.clone()));
    path.push(V(spot.pos.x, -4.2), spot.pos.clone());
    cu.path = path; cu.ch.state = 'idle';
    s.taken = null;
  }
  routeOut(cu) {
    const A = this.world.anchors, path = [];
    if (cu.state === 'waiting' || cu.state === 'enter') {
      const s = cu.seat; path.push(s.front.clone());
      if (s.side !== 'R') path.push(...[...s.path].reverse().map((p) => p.clone())); else path.push(A.mid.clone());
      s.taken = null;
    } else path.push(V(cu.pos.x, -4.2));
    path.push(A.hub.clone(), A.inside.clone(), A.door.clone(), A.outside.clone());
    cu.path = path; cu.state = 'leaving'; cu.ch.state = 'idle';
    cu.onArrive = () => this.removeCustomer(cu);
  }
  removeCustomer(cu) {
    cu.ch.dispose(); cu.label && cu.label.el.remove();
    this.customers = this.customers.filter((x) => x !== cu);
    if (cu.seat && cu.seat.taken === cu.c.id) cu.seat.taken = null;
  }
  waitingList() { return this.customers.filter((cu) => (cu.state === 'waiting' || cu.state === 'enter') && !cu.assigned); }

  moveAlong(cu, dt) {
    if (!cu.path || !cu.path.length) return 0;
    const tgt = cu.path[0];
    const dx = tgt.x - cu.pos.x, dz = tgt.z - cu.pos.z, d = Math.hypot(dx, dz);
    const step = cu.speed * dt;
    if (d <= step) { cu.pos.x = tgt.x; cu.pos.z = tgt.z; cu.path.shift(); if (!cu.path.length) { const f = cu.onArrive; cu.onArrive = null; f && f(); } return cu.speed; }
    cu.pos.x += dx / d * step; cu.pos.z += dz / d * step;
    cu.facing = dampA(cu.facing, Math.atan2(dx, dz), 10, dt);
    return cu.speed;
  }

  // ---------------- update ----------------
  update(dt) {
    this.time += dt;
    const E = this.effects();
    // spawning
    if (this.tut.step >= 99) {
      this.spawnT -= dt;
      const lv = this.level, maxWait = Math.min(6, 2 + Math.floor(lv / 2));
      if (this.spawnT <= 0) {
        if (this.waitingList().length < maxWait) this.spawnCustomer();
        this.spawnT = Math.max(12, 34 - lv * 2.2) * (0.75 + Math.random() * 0.5);
      }
    }
    this._updatePlayer(dt);
    // customers
    for (const cu of [...this.customers]) {
      const sp = this.moveAlong(cu, dt);
      if (cu.state === 'waiting' || cu.state === 'enter') {
        if (!cu.assigned) {
          cu.wait += dt;
          const frac = 1 - cu.wait / (cu.c.patienceMax * (1 + E.patience));
          cu.label.pat.style.width = Math.max(0, frac * 100) + '%';
          cu.label.pat.style.background = frac > 0.5 ? '#2fbf4f' : frac > 0.25 ? '#f39c12' : '#e3262f';
          if (frac <= 0) { this.custSay(cu, 'ماكو أحد يخدمني! آني طالع.'); this.ui.toast('زبون طلع زعلان من الانتظار 😠', 'bad'); sfx.fail(); this.routeOut(cu); }
        }
      }
      if (cu.sayT > 0) { cu.sayT -= dt; if (cu.sayT <= 0) { cu.label.say.style.display = 'none'; cu.label.el.classList.remove('say'); } }
      cu.ch.root.position.set(cu.pos.x, 0, cu.pos.z);
      cu.ch.root.rotation.y = cu.facing;
      cu.ch.update(dt, sp);
    }
    this._updateColleague(dt);
    // manager faces player during tutorial
    if (this.manager.ch.root.visible) {
      const m = this.manager;
      if (m.path && m.path.length) { const sp = this.moveAlong(m, dt); m.ch.root.position.copy(m.pos); m.ch.root.rotation.y = m.facing; m.ch.update(dt, sp); }
      else { const p = this.player.pos; m.ch.root.rotation.y = dampA(m.ch.root.rotation.y, Math.atan2(p.x - m.pos.x, p.z - m.pos.z), 4, dt); m.ch.update(dt, 0); }
    }
    this._updateLabels();
    this._updateInteract();
    this._updateMarker(dt);
    this._tutorialTick(dt);
    this.hudT -= dt; if (this.hudT <= 0) { this.hudT = 1; this.refreshHud(); }
  }

  _updatePlayer(dt) {
    const P = this.player, inp = this.input;
    const mv = inp.getMove();
    let tx = 0, tz = 0;
    const busy = this.busy;
    if (!busy && (mv.x || mv.y)) {
      const b = this.rig.basis();
      tx = (b.rx * mv.x + b.fx * mv.y) * WALK; tz = (b.rz * mv.x + b.fz * mv.y) * WALK;
      P.goal = null; P.goalCb = null;
    } else if (!busy && P.goal) {
      const dx = P.goal.x - P.pos.x, dz = P.goal.z - P.pos.z, d = Math.hypot(dx, dz);
      if (d < (P.goalR || 0.25)) { P.goal = null; const cb = P.goalCb; P.goalCb = null; cb && cb(); }
      else { const s = Math.min(1, d / 0.6) * WALK; tx = dx / d * s; tz = dz / d * s; }
    }
    const k = 1 - Math.exp(-(tx || tz ? 9 : 12) * dt);
    P.vel.x += (tx - P.vel.x) * k; P.vel.z += (tz - P.vel.z) * k;
    const before = P.pos.clone();
    P.pos.x += P.vel.x * dt; P.pos.z += P.vel.z * dt;
    this.collide(P.pos);
    // stuck on click-to-move? drop the goal
    if (P.goal && P.pos.distanceTo(before) < WALK * dt * 0.15 && Math.hypot(tx, tz) > 0.5) { P.stuck = (P.stuck || 0) + dt; if (P.stuck > 0.6) { P.goal = null; P.goalCb = null; P.stuck = 0; } } else P.stuck = 0;
    const realV = before.distanceTo(P.pos) / Math.max(dt, 1e-4);
    P.speed = Math.min(realV, Math.hypot(P.vel.x, P.vel.z));
    if (P.speed > 0.08 && !busy) P.facing = dampA(P.facing, Math.atan2(P.vel.x, P.vel.z), 12, dt);
    if (busy && P.faceTo !== undefined) P.facing = dampA(P.facing, P.faceTo, 8, dt);
    P.ch.root.position.copy(P.pos); P.ch.root.rotation.y = P.facing;
    P.ch.update(dt, P.speed);
    if (this.tut.step === 1 || this.tut.step === 2) this.tut.moved += P.speed * dt;
  }

  collide(p) {
    const m = 0.02;
    for (let it = 0; it < 2; it++) {
      for (const c of this.world.colliders) {
        if (p.x > c.minX - R && p.x < c.maxX + R && p.z > c.minZ - R && p.z < c.maxZ + R) {
          const pl = p.x - (c.minX - R), pr = (c.maxX + R) - p.x, pb = p.z - (c.minZ - R), pf = (c.maxZ + R) - p.z;
          const mn = Math.min(pl, pr, pb, pf);
          if (mn === pl) p.x = c.minX - R - m; else if (mn === pr) p.x = c.maxX + R + m; else if (mn === pb) p.z = c.minZ - R - m; else p.z = c.maxZ + R + m;
        }
      }
    }
    p.x = Math.max(ROOM.minX + R, Math.min(ROOM.maxX - R, p.x));
    p.z = Math.max(ROOM.minZ + R, Math.min(ROOM.maxZ - R, p.z));
  }

  _updateColleague(dt) {
    const C = this.colleague, A = this.world.anchors;
    C.ch.root.rotation.y = 0;
    C.ch.update(dt, 0);
    if (this.tut.step < 99) return;
    if (!C.busy) {
      this.autoT -= dt;
      if (this.autoT <= 0) {
        this.autoT = 1;
        const w = this.waitingList().filter((cu) => cu.state === 'waiting').sort((a, b) => b.wait - a.wait)[0];
        if (w && w.wait > 24) {
          C.busy = w; w.assigned = 'colleague'; w.state = 'toCounter';
          this.routeToCounter(w, A.colleagueCounter);
          w.onArrive = () => { w.state = 'serving'; w.facing = Math.PI; w.ch.state = 'talk'; C.serveT = 14 + Math.random() * 8; this.custSay(w, pick(this.D.dialogue.REQUESTS[w.c.svc])); };
          w.label.pat.parentElement.style.display = 'none';
        }
      }
    } else if (C.busy.state === 'serving') {
      C.serveT -= dt;
      C.ch.state = 'type';
      if (C.serveT <= 0) {
        const w = C.busy; C.busy = null; C.ch.state = 'idle';
        this.custSay(w, pick(this.D.dialogue.REACT_GOOD)); this.routeOut(w);
      }
    }
  }

  _updateLabels() {
    const cam = this.camera, w = innerWidth, hgt = innerHeight, v = new THREE.Vector3();
    for (const cu of this.customers) {
      const el = cu.label.el;
      v.set(cu.pos.x, cu.ch.sitAmt > 0.5 ? 1.85 : 2.15, cu.pos.z).project(cam);
      if (v.z > 1 || v.x < -1.2 || v.x > 1.2 || v.y < -1.2 || v.y > 1.2) { el.style.display = 'none'; continue; }
      el.style.display = '';
      el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * hgt}px) translate(-50%,-100%)`;
    }
  }

  // nearest talkable customer / usable spot
  _targets() {
    const P = this.player.pos;
    let talk = null, td = 2.6;
    for (const cu of this.customers) {
      if (!((cu.state === 'waiting' || cu.state === 'enter') && !cu.assigned)) continue;
      const d = Math.hypot(cu.pos.x - P.x, cu.pos.z - P.z); if (d < td) { td = d; talk = cu; }
    }
    const A = this.world.anchors;
    let use = null;
    if (Math.hypot(P.x - A.station.x, P.z - A.station.z) < 1.7) use = 'station';
    else if (Math.hypot(P.x - A.colleagueCounter.pos.x, P.z - A.colleagueCounter.pos.z) < 1.9 || Math.hypot(P.x - A.colleague.x, P.z - A.colleague.z) < 1.5) use = 'colleague';
    else if (this.manager.ch.root.visible && Math.hypot(P.x - this.manager.pos.x, P.z - this.manager.pos.z) < 2.2) use = 'manager';
    return { talk, use };
  }
  _updateInteract() {
    if (this.modalOpen() || this.busy) { this.ui.setActions({ on: false }, { on: false }, true); this.ui.setPrompt(''); this._t = { talk: null, use: null }; return; }
    const t = this._targets(); this._t = t;
    const s = this.session;
    const stationHot = t.use === 'station' && s && !s.started;
    this.ui.setActions({ on: !!t.talk, hot: !!t.talk }, { on: !!t.use, hot: stationHot || t.use === 'manager' });
    let p = '';
    if (!this.isTouch) {
      if (t.talk) p = `<kbd>F</kbd> استقبل ${t.talk.c.first}`;
      else if (t.use === 'station') p = '<kbd>E</kbd> فتح نظام الشركة';
      else if (t.use === 'colleague') p = '<kbd>E</kbd> احچي ويا أبو حيدر';
      else if (t.use === 'manager') p = '<kbd>E</kbd> احچي ويا أستاذ رعد';
    }
    this.ui.setPrompt(p);
  }
  _updateMarker(dt) {
    const m = this.marker; let tgt = null;
    const s = this.session, A = this.world.anchors;
    if (this.modalOpen()) tgt = null;
    else if (s && !s.started && s.intakeDone) tgt = V(A.station.x, A.station.z).setY(2.3);
    else if (this.tut.step === 3 && this.tut.cust && !this.tut.cust.assigned) tgt = this.tut.cust.pos.clone().setY(2.6);
    else if (this.tut.step < 99 && this.tut.step !== 3 && this.manager.ch.root.visible && this.tut.step === 0) tgt = this.manager.pos.clone().setY(2.5);
    m.visible = !!tgt;
    if (tgt) { m.position.set(tgt.x, tgt.y + Math.sin(this.time * 4) * 0.08, tgt.z); m.rotation.y += dt * 2; }
  }

  // ---------------- interactions ----------------
  onTap(x, y) {
    if (this.modalOpen() || this.busy) return;
    const ndc = new THREE.Vector2(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
    // customers first (screen-space pick)
    let best = null, bd = 60;
    const v = new THREE.Vector3();
    for (const cu of this.customers) {
      if (!((cu.state === 'waiting' || cu.state === 'enter') && !cu.assigned)) continue;
      v.set(cu.pos.x, 1.2, cu.pos.z).project(this.camera);
      const d = Math.hypot((v.x - ndc.x) * innerWidth / 2, (v.y - ndc.y) * innerHeight / 2);
      if (d < bd) { bd = d; best = cu; }
    }
    const P = this.player;
    if (best) { P.goal = V(best.pos.x, best.pos.z); P.goalR = 1.6; P.goalCb = () => this.talk(best); return; }
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, this.camera);
    const hit = rc.intersectObject(this.world.floor)[0];
    if (!hit) return;
    const A = this.world.anchors;
    // tap on/near the counter → walk to the station
    if (hit.point.x > 1.4 && hit.point.x < 5 && hit.point.z < -5.2) { this.goToStation(); return; }
    P.goal = V(hit.point.x, hit.point.z); P.goalR = 0.25; P.goalCb = null;
  }
  goToStation(cb) {
    const A = this.world.anchors, P = this.player;
    // walk around the counter's left end
    const behind = P.pos.z < -6.45;
    const via = behind ? null : V(1.05, -5.0);
    const finish = () => { P.goal = V(A.station.x, A.station.z); P.goalR = 0.3; P.goalCb = cb || (() => this.use()); };
    if (via) { P.goal = via; P.goalR = 0.35; P.goalCb = () => { P.goal = V(1.05, -7.0); P.goalR = 0.35; P.goalCb = finish; }; }
    else finish();
  }
  talkKey() { if (this.modalOpen() || this.busy) return; const t = this._targets(); if (t.talk) this.talk(t.talk); }
  use() {
    if (this.modalOpen() || this.busy) return;
    const t = this._targets();
    if (t.use === 'station') this.openStation();
    else if (t.use === 'colleague') this.colleagueTalk();
    else if (t.use === 'manager') this.managerTalk();
  }

  _face(cu) {
    const P = this.player;
    P.faceTo = Math.atan2(cu.pos.x - P.pos.x, cu.pos.z - P.pos.z);
    if (cu.state !== 'waiting') cu.facing = Math.atan2(P.pos.x - cu.pos.x, P.pos.z - cu.pos.z);
    const mid = new THREE.Vector3((P.pos.x + cu.pos.x) / 2, 1.35, (P.pos.z + cu.pos.z) / 2);
    const a = Math.atan2(cu.pos.x - P.pos.x, cu.pos.z - P.pos.z);
    const c1 = a + Math.PI / 2 + 0.6, c2 = a - Math.PI / 2 - 0.6;
    const yaw = Math.abs(angDiff(this.rig.yaw, c1)) < Math.abs(angDiff(this.rig.yaw, c2)) ? c1 : c2;
    mid.y = 1.2;
    const sep = Math.hypot(cu.pos.x - P.pos.x, cu.pos.z - P.pos.z);
    this.rig.setFocus({ target: mid, yaw, pitch: 0.26, dist: Math.max(4.2, sep * 1.15 + 2.4) });
  }

  // ---- intake dialogue ----
  talk(cu) {
    if (this.modalOpen() || !cu || cu.assigned) return;
    if (this.session) { this.ui.toast('كمّل معاملة الزبون الحالي أول.', 'bad'); return; }
    if (this.tut.step < 99 && this.tut.cust !== cu) return;
    cu.assigned = 'player'; cu.label.pat.parentElement.style.display = 'none';
    const E = this.effects();
    const S = this.session = {
      cu, c: cu.c, start: this.time, mistakes: [], sat: (cu.c.personality === 'angry' ? 62 : 84) + E.satBonus, comm: 100,
      asked: {}, known: {}, data: {}, started: false, intakeDone: false,
    };
    if (cu.wait > 70) { S.sat -= 8; S.mistakes.push('slow_wait'); }
    this.busy = true; this.input.reset(); this._face(cu);
    sfx.pop();
    this._intakeGreeting();
  }
  _say(cu, text, options, tag) {
    const P = this.D.PERSONALITIES[cu.c.personality];
    cu.ch.state = cu.state === 'waiting' ? 'sit' : 'talk';
    this.custSay(cu, text, 5);
    this.ui.dialog({ who: cu.c.name, tag: tag || `${P.icon} ${P.name}`, text, options });
  }
  _mistake(key) {
    const S = this.session; if (!S) return;
    S.mistakes.push(key);
    const M = this.D.MISTAKES[key];
    S.sat -= M.sat; if (M.cat === 'comm') S.comm -= 25;
    sfx.fail(); this.ui.toast('خطأ: ' + M.label, 'bad');
  }
  _intakeGreeting() {
    const S = this.session, cu = S.cu, D = this.D;
    const opener = pick(D.dialogue.OPENERS[cu.c.personality] || D.dialogue.OPENERS.normal);
    const goods = shuffle(D.dialogue.GREETINGS.good).slice(0, 2);
    if (cu.c.personality === 'angry') goods[0] = 'أعتذر منك على التأخير عيني، هسه آني بخدمتك شخصياً.';
    const bad = pick(D.dialogue.GREETINGS.bad);
    const opts = shuffle([...goods.map((g) => ({ label: g, good: true })), { label: bad.text, good: false }]);
    this._say(cu, opener, opts.map((o) => ({ label: o.label, onClick: () => {
      this.ui.closeDialog();
      if (!o.good) { this._mistake('rude'); this._say(cu, pick(D.dialogue.REACT_BAD), [{ label: 'تفضل، شنو طلبك؟', onClick: () => this._intakeRequest() }]); }
      else { S.sat += 6; sfx.good(); this._intakeRequest(); }
    } })));
  }
  _intakeRequest() {
    const S = this.session, cu = S.cu, D = this.D, c = cu.c;
    let line = pick(D.dialogue.REQUESTS[c.svc]);
    if (c.personality === 'angry') line = pick(D.dialogue.ANGRY_COMPLAINTS[c.svc] || D.dialogue.ANGRY_COMPLAINTS.default) + ' ' + line;
    const lv = this.level;
    const svcs = Object.values(D.SERVICES).filter((s) => D.SERVICE_UNLOCK[s.id] <= lv);
    let wrong = false;
    this._say(cu, line, svcs.map((s) => ({ icon: s.icon, label: s.name, onClick: () => {
      if (s.id !== c.svc) {
        if (!wrong) { wrong = true; this._mistake('wrong_service'); }
        this.ui.closeDialog();
        this._say(cu, 'لا عيني، مو هذا الي أريده. ' + line, [{ label: 'آسف، خليني أسمعك مرة ثانية', onClick: () => this._intakeRequest() }]);
        return;
      }
      sfx.good(); this._intakeDone();
    } })), 'شنو الخدمة المطلوبة؟');
  }
  _intakeDone() {
    const S = this.session, cu = S.cu, A = this.world.anchors;
    this.ui.closeDialog();
    S.intakeDone = true;
    this.ui.dialog({ who: this.state.employee || 'آني', me: true, text: 'تفضل ويايا للمكتب، هسه أخلصلك معاملتك.', options: [{ label: 'يلا ←', onClick: () => {
      this.ui.closeDialog(); this.rig.clearFocus(); this.busy = false; this.player.faceTo = undefined;
      if (cu.state === 'waiting' || cu.state === 'enter') {
        cu.state = 'toCounter'; this.routeToCounter(cu, A.counter);
        cu.onArrive = () => { cu.state = 'atCounter'; cu.facing = Math.PI; cu.ch.state = 'idle'; };
      }
      // already at the desk (customer was called) → straight into the system
      if (Math.hypot(this.player.pos.x - A.station.x, this.player.pos.z - A.station.z) < 1.7) { if (this.tut.step === 3) this.tut.step = 4; this.openStation(); return; }
      if (this.tut.step === 3) this._tutStep(4);
      else this.ui.toast('روح لمكتبك ورا الكاونتر واضغط 🤝', 'gold');
    } }] });
  }

  // ---- the company system ----
  openStation() {
    const A = this.world.anchors, P = this.player;
    P.pos.set(A.station.x, 0, A.station.z); P.vel.set(0, 0, 0); P.facing = 0;
    const S = this.session;
    this.busy = true; this.input.reset(); P.faceTo = 0; P.ch.state = 'type'; P.ch.seated = true;
    this.rig.setFocus({ target: new THREE.Vector3(A.station.x, 1.35, A.station.z + 1.2), yaw: Math.PI + 0.55, pitch: 0.42, dist: 2.6 });
    if (!S || !S.intakeDone) return this._stationIdle();
    this._stationSession();
  }
  _closeStation() {
    this.busy = false; this.player.faceTo = undefined; this.player.ch.state = 'idle'; this.player.ch.seated = false; this.rig.clearFocus();
    this.player.facing = 0; this.rig.tYaw = 0.35; // face back into the hall
  }
  _stationIdle() {
    const waiting = this.waitingList().filter((cu) => cu.state === 'waiting');
    const m = this.ui.modal({ title: '🖥 نظام سوبرسيل', cls: 'station', onClose: () => this._closeStation(), body: (bd) => {
      bd.style.height = '100%';
      bd.append(h('div', { class: 'idle' },
        h('img', { src: 'assets/logo.png', alt: '' }),
        h('h2', { style: { margin: 0 }, text: `هلا ${this.state.employee}، المكتب جاهز` }),
        h('div', { class: 'muted', text: waiting.length ? `اكو ${waiting.length} زبون بالانتظار.` : 'ماكو زبائن بالانتظار هسه.' }),
        h('button', { class: 'btn', disabled: !waiting.length || this.tut.step < 99, text: '📢 نادي الزبون التالي', onclick: () => { m.close(); this.callNext(); } }),
        h('div', { class: 'muted', text: 'أو روح للزبون بنفسك واستقبله من مكانه.' })));
    } });
  }
  callNext() {
    const A = this.world.anchors;
    const w = this.waitingList().filter((cu) => cu.state === 'waiting').sort((a, b) => b.wait - a.wait)[0];
    if (!w) { this.ui.toast('ماكو زبون بالانتظار'); return; }
    sfx.notify();
    w.assigned = 'player'; w.label.pat.parentElement.style.display = 'none';
    this.custSay(w, 'جاي جاي!');
    w.state = 'toCounter'; this.routeToCounter(w, A.counter);
    this.busy = true; this.player.ch.state = 'idle';
    this.rig.setFocus({ target: new THREE.Vector3(A.station.x - 1, 1.3, -3.5), yaw: 0.25, pitch: 0.32, dist: 6.5 });
    w.onArrive = () => {
      w.state = 'atCounter'; w.facing = Math.PI; w.assigned = null;
      this.busy = false;
      this.talk(w);
      // customer is already at the counter → after intake, open the system right away
      const S = this.session;
      if (S) S.atCounter = true;
    };
  }
  _stationSession() {
    const S = this.session, c = S.c, D = this.D, cu = S.cu;
    S.started = true; S.level = this.level; S.D = D; S.step = 0; S.asks = {};
    const flow = FLOWS[c.svc], svc = D.SERVICES[c.svc];
    if (this.tut.step === 4) this._tutStep(5);
    const stepsEl = h('div', { class: 'st-steps' });
    const panel = h('div', { class: 'st-panel' });
    const log = h('div', { class: 'st-log' });
    const askBar = h('div', { class: 'st-ask' });
    const timeEl = h('span'), satBar = h('i');
    const P = this.D.PERSONALITIES[c.personality];
    const top = h('div', { class: 'st-top' },
      h('div', { class: 'cust' }, h('span', { text: P.icon }), c.name, h('span', { class: 'badge', style: { background: svc.color }, text: svc.icon + ' ' + svc.name })),
      h('div', { class: 'meter' }, '⏱', timeEl), h('div', { class: 'meter' }, 'الرضا', h('div', { class: 'prog' }, satBar)));
    const add = (cls, text) => { log.append(h('div', { class: 'msg ' + cls, text })); log.scrollTop = log.scrollHeight; };
    const api = Object.assign(S, {
      say: (t) => { add('c', t); this.custSay(cu, t, 4); },
      me: (t) => add('me', t),
      sys: (t) => add('sys', t),
      mistake: (k) => { this._mistake(k); refresh(); },
      satDelta: (d) => { S.sat += d; refresh(); },
      reveal: (k, v) => { S.known[k] = v; S.onReveal && S.onReveal(); },
      next: () => { S.step++; render(); },
      finish: () => { tick && clearInterval(tick); m.close(); this._closing(); },
    });
    const refresh = () => { satBar.style.width = Math.max(0, Math.min(100, S.sat)) + '%'; satBar.style.background = S.sat > 60 ? '#2fbf4f' : S.sat > 35 ? '#f39c12' : '#e3262f'; };
    const renderSteps = () => { stepsEl.innerHTML = ''; flow.forEach((st, i) => stepsEl.append(h('div', { class: 'st-step' + (i === S.step ? ' on' : i < S.step ? ' done' : '') }, h('span', { class: 'n', text: i < S.step ? '✓' : String(i + 1) }), STEP_TITLES[st]))); };
    const render = () => { renderSteps(); panel.innerHTML = ''; S.onReveal = null; panel.scrollTop = 0; STEPS[flow[S.step]](api, panel); };
    const asks = asksFor(S);
    for (const a of asks) {
      const b = h('button', { text: a.label, onclick: () => {
        sfx.click(); S.asks[a.id] = (S.asks[a.id] || 0) + 1; S.asked[a.id] = true; b.classList.add('used');
        api.me(a.label); api.say(a.reply(S.asks[a.id]));
      } });
      askBar.append(b);
    }
    const m = this.ui.modal({ title: `🖥 نظام سوبرسيل — ${svc.name}`, cls: 'station', closable: false, body: (bd) => {
      bd.style.cssText = 'padding:0;display:flex;flex-direction:column;flex:1;min-height:0;overflow:hidden';
      bd.append(h('div', { class: 'st-body' }, stepsEl, h('div', { class: 'st-main' }, top, panel, h('div', { class: 'st-chat' }, log, askBar))));
    } });
    m.el.style.display = 'flex';
    const tick = setInterval(() => { const t = Math.floor(this.time - S.start); timeEl.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }, 500);
    add('sys', `${svc.icon} ${svc.name} — ${svc.hint}`);
    refresh(); render();
  }

  _closing() {
    const S = this.session, cu = S.cu, D = this.D;
    this.player.ch.state = 'idle'; this.player.ch.seated = false;
    this._face(cu);
    const goods = shuffle(D.dialogue.CLOSINGS.good).slice(0, 2), bad = pick(D.dialogue.CLOSINGS.bad);
    const opts = shuffle([...goods.map((g) => ({ label: g, good: true })), { label: bad, good: false }]);
    this.ui.dialog({ who: this.state.employee || 'آني', me: true, text: 'شلون تختم المعاملة؟', options: opts.map((o) => ({ label: o.label, onClick: () => {
      this.ui.closeDialog();
      if (!o.good) { this._mistake('rude'); this.custSay(cu, pick(D.dialogue.REACT_BAD)); } else { S.sat += 5; this.custSay(cu, pick(D.dialogue.REACT_GOOD)); }
      this._evaluate();
    } })) });
  }

  _evaluate() {
    const S = this.session, c = S.c, D = this.D, E = this.effects(), svc = D.SERVICES[c.svc];
    const t = this.time - S.start;
    const target = svc.targetTime * (1 + E.timeBonus) * (c.personality === 'hurried' ? 0.8 : 1);
    const speed = t <= target ? 100 : Math.max(20, 100 - (t - target) / target * 100);
    const dataM = S.mistakes.filter((k) => D.MISTAKES[k].cat !== 'comm').length;
    const acc = Math.max(0, 100 - dataM * 18);
    const comm = Math.max(0, Math.min(100, S.comm));
    const sat = Math.max(0, Math.min(100, S.sat));
    const overall = speed * 0.2 + acc * 0.35 + comm * 0.2 + sat * 0.25;
    const stars = overall >= 90 ? 5 : overall >= 76 ? 4 : overall >= 60 ? 3 : overall >= 40 ? 2 : 1;
    const perfect = S.mistakes.filter((k) => k !== 'slow_wait').length === 0;
    const mult = (0.5 + overall / 200) * (perfect ? 1.2 : 1);
    const xp = Math.round(svc.baseXP * mult * (1 + E.xpBonus));
    const coins = Math.round(svc.baseCoins * mult * (1 + E.coinBonus));
    // stats
    const st = this.state, before = this.level;
    st.xp += xp; st.coins += coins;
    st.stats.served++; st.stats.svc[c.svc]++; if (perfect) st.stats.perfect++; if (stars === 5) st.stats.fiveStars++;
    st.stats.satSum += sat; st.stats.satN++;
    this._dailyBump(c.svc, sat);
    this.save();
    // customer leaves
    const cu = S.cu; this.session = null; this.routeOut(cu);
    this.busy = false; this.rig.clearFocus(); this.player.faceTo = undefined;
    sfx.success();
    const bar = (l, v) => [h('span', { text: l }), h('div', { class: 'prog' }, h('i', { style: { width: v + '%', background: v > 70 ? '#2fbf4f' : v > 45 ? '#f39c12' : '#e3262f' } })), h('b', { text: Math.round(v) + '%' })];
    const starsEl = h('div', { class: 'stars' }, ...[1, 2, 3, 4, 5].map(() => h('span', { text: '⭐' })));
    this.ui.modal({ title: 'نتيجة المعاملة', onClose: () => this._afterResult(before), body: (bd) => {
      bd.append(h('div', { style: { textAlign: 'center', fontWeight: 800 }, text: `${svc.icon} ${svc.name} — ${c.name}` }), starsEl,
        h('div', { class: 'bars' }, ...bar('السرعة', speed), ...bar('الدقة', acc), ...bar('التواصل', comm), ...bar('رضا الزبون', sat)),
        h('div', { class: 'reward' }, h('div', { text: `+${xp} XP` }), h('div', { text: `+${coins} 🪙` })),
        S.mistakes.length ? h('ul', { class: 'mist' }, ...S.mistakes.map((k) => h('li', { text: D.MISTAKES[k].label }))) : h('div', { class: 'muted', style: { textAlign: 'center', marginTop: '10px' }, text: '✨ معاملة مثالية بدون أي خطأ!' }));
      [...starsEl.children].forEach((s, i) => setTimeout(() => { if (i < stars) { s.classList.add('on'); sfx.pop(); } }, 250 + i * 180));
    }, foot: (ft, close) => ft.append(h('button', { class: 'btn', text: 'تمام ←', onclick: close })) });
  }
  _afterResult(before) {
    this.checkMissions();
    const lv = this.level;
    if (lv > before) {
      const L = this.D.LEVELS[lv - 1];
      sfx.levelup();
      this.ui.modal({ title: '🎉 مستوى جديد!', body: (bd) => bd.append(
        h('div', { style: { textAlign: 'center', fontSize: '46px', fontWeight: 900, color: '#e3262f' }, text: 'Lv.' + lv }),
        h('div', { style: { textAlign: 'center', fontWeight: 900, fontSize: '20px' }, text: L.title }),
        h('div', { class: 'hint', style: { marginTop: '10px', textAlign: 'center' }, text: '🔓 ' + L.unlock })),
      foot: (ft, close) => ft.append(h('button', { class: 'btn', text: 'رهيب!', onclick: close })) });
    }
    if (this.tut.step === 5) this._tutStep(6);
    this.refreshHud();
  }

  // ---------------- missions ----------------
  _today() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
  _dailyReset() { const d = this.state.daily; if (d.date !== this._today()) { this.state.daily = { date: this._today(), p: {}, done: {}, satSum: 0, satN: 0 }; } }
  _dailyBump(svc, sat) {
    this._dailyReset(); const d = this.state.daily;
    const inc = (k) => (d.p[k] = (d.p[k] || 0) + 1);
    inc('served'); inc(svc); if (svc === 'subscribe' || svc === 'join') inc('newsubs');
    d.satSum += sat; d.satN++;
  }
  dailyProgress(m) {
    const d = this.state.daily;
    if (m.key === 'sat') return d.satN >= (m.min || 1) ? Math.round(d.satSum / d.satN) : 0;
    return d.p[m.key] || 0;
  }
  dailies() { this._dailyReset(); return this.D.DAILY.filter((m) => !m.level || m.level <= this.level); }
  mainCheck(m) {
    const [k, n] = m.check.split(':'), N = +n, S = this.state.stats;
    if (k === 'served') return S.served >= N; if (k === 'level') return this.level >= N; if (k === 'shop') return S.shop >= N;
    if (k === 'perfect') return S.perfect >= N; if (k === 'fiveStars') return S.fiveStars >= N;
    if (k.startsWith('svc_')) return (S.svc[k.slice(4)] || 0) >= N;
    return false;
  }
  checkMissions() {
    const st = this.state;
    for (const m of this.dailies()) {
      if (st.daily.done[m.id]) continue;
      if (this.dailyProgress(m) >= m.target) { st.daily.done[m.id] = true; this._reward(m, 'مهمة يومية'); }
    }
    let changed = true;
    while (changed) {
      changed = false;
      for (const m of this.D.MAIN) if (!st.mainDone[m.id] && this.mainCheck(m)) { st.mainDone[m.id] = true; this._reward(m, 'مهمة رئيسية'); changed = true; }
    }
    this.save(); this.refreshHud();
  }
  _reward(m, kind) {
    this.state.coins += m.reward.coins; this.state.xp += m.reward.xp;
    this.ui.toast(`✅ ${kind}: ${m.title}  (+${m.reward.coins}🪙${m.reward.xp ? ' +' + m.reward.xp + 'XP' : ''})`, 'gold'); sfx.coin();
  }
  refreshHud() {
    const li = this.levelInfo();
    const main = this.D.MAIN.find((m) => !this.state.mainDone[m.id]);
    const ms = [];
    if (this.tut.step < 99) ms.push({ text: this.tut.hint || 'تعلّم الشغل ويا أستاذ رعد' });
    else ms.push({ text: 'استقبال الزبائن وحل مشاكلهم' });
    if (main) ms.push({ text: main.title });
    const d = this.dailies().find((m) => !this.state.daily.done[m.id]);
    if (d) ms.push({ text: `${d.title} (${this.dailyProgress(d)}/${d.target})` });
    this.ui.setHud({ level: li.level, title: li.title, xpPct: li.pct, coins: this.state.coins, missions: ms, waiting: this.waitingList().length });
  }

  // ---------------- NPC talk ----------------
  colleagueTalk() {
    sfx.pop(); this.busy = true; this.input.reset();
    const A = this.world.anchors;
    this.rig.setFocus({ target: new THREE.Vector3(A.colleague.x, 1.2, A.colleague.z + 0.6), yaw: 0.4, pitch: 0.25, dist: 3.2 });
    this.colleague.ch.state = 'wave';
    const busy = this.colleague.busy;
    this.ui.dialog({ who: 'أبو حيدر', tag: 'زميلك بالفرع', text: (busy ? 'دقيقة عيني، دا أخلص هالزبون. بس نصيحة: ' : 'هلا بيك أخوي! نصيحة مني: ') + pick(TIPS), options: [
      { label: 'تسلم أبو حيدر 👍', onClick: () => { this.ui.closeDialog(); this.busy = false; this.rig.clearFocus(); this.colleague.ch.state = 'sit'; } }] });
  }
  managerTalk() {
    if (this.tut.step < 99) return this._tutStep(this.tut.step === 0 ? 1 : this.tut.step);
  }

  // ---------------- tutorial (Ustadh Raad) ----------------
  _raad(text, options) {
    this.busy = true; this.input.reset();
    const m = this.manager.pos;
    const P = this.player.pos;
    const a = Math.atan2(m.x - P.x, m.z - P.z);
    const c1 = a + Math.PI / 2 + 0.6, c2 = a - Math.PI / 2 - 0.6;
    const yaw = Math.abs(angDiff(this.rig.yaw, c1)) < Math.abs(angDiff(this.rig.yaw, c2)) ? c1 : c2;
    const sep = Math.hypot(m.x - P.x, m.z - P.z);
    this.rig.setFocus({ target: new THREE.Vector3((m.x + P.x) / 2, 1.3, (m.z + P.z) / 2), yaw, pitch: 0.24, dist: Math.max(4.2, sep * 1.15 + 2.4) });
    this.manager.ch.state = 'talk';
    this.ui.dialog({ who: 'أستاذ رعد', tag: 'مدير الفرع', text, options: options.map((o) => ({ label: o.label, onClick: () => { this.ui.closeDialog(); this.busy = false; this.rig.clearFocus(); this.manager.ch.state = 'idle'; o.onClick(); } })) });
  }
  _tutStep(n) {
    const T = this.tut; T.step = n;
    const ctl = this.isTouch ? 'بالجويستك يسار الشاشة' : 'بأزرار WASD أو الأسهم';
    const cam = this.isTouch ? 'واسحب بإصبعك على الشاشة حتى تدوّر الكاميرا' : 'واسحب بالماوس حتى تدوّر الكاميرا، والعجلة للتقريب';
    if (n === 1) {
      T.hint = 'تعرّف على الفرع وأستاذ رعد';
      this._raad(`هلا بيك ${this.state.employee}! آني أستاذ رعد، مدير فرع ${this.state.shop}. اليوم أول يوم دوامك، خليني أعلمك الشغل خطوة خطوة.`, [
        { label: 'يلا نبدي! 💪', onClick: () => this._tutStep(2) },
        { label: 'أعرف الشغل، تخطّى الشرح', onClick: () => this._tutStep(99) }]);
    } else if (n === 2) {
      T.hint = 'تمشّى بالفرع شوية'; T.moved = 0;
      this._raad(`تحرّك ${ctl}، ${cam}. تمشّى شوية وتعرف على الفرع.`, [{ label: 'تمام', onClick: () => {} }]);
    } else if (n === 3) {
      T.hint = 'استقبل أول زبون 💬';
      T.cust = this.spawnCustomer({ svc: 'renew', pers: 'normal', seat: 4 });
      T.cust.c.patienceMax = 9999;
      setTimeout(() => this._raad(`شوف! إجه أول زبون وگعد ينتظر. روح يمه واضغط 💬${this.isTouch ? '' : ' (F)'} حتى تستقبله وتفهم شنو يريد.`, [{ label: 'حاضر', onClick: () => {} }]), 2600);
    } else if (n === 4) {
      T.hint = 'روح لمكتبك وافتح النظام 🤝';
      this._raad(`زين! هسه روح ورا الكاونتر لمكانك، واضغط 🤝${this.isTouch ? '' : ' (E)'} حتى تفتح نظام الشركة وتنجز المعاملة. اسأل الزبون من الأزرار تحت الشاشة.`, [{ label: 'فهمت', onClick: () => {} }]);
    } else if (n === 5) {
      T.hint = 'أنجز التجديد على النظام';
    } else if (n === 6) {
      this._raad('عاشت إيدك! هيچ تكون المعاملة. أبو حيدر زميلك يساعدك ويستلم الزبون الي ينتظر هواية، والعملات تشتري بيها أشياء من المتجر. بالتوفيق!', [{ label: 'شكراً أستاذ 🙏', onClick: () => this._tutStep(99) }]);
    } else if (n === 99) {
      T.hint = ''; this.state.tutorialDone = true; this.save();
      const m = this.manager, A = this.world.anchors;
      m.path = [A.hub.clone(), A.inside.clone(), A.door.clone(), A.outside.clone()]; m.speed = 1.4; m.facing = m.ch.root.rotation.y;
      m.onArrive = () => { m.ch.root.visible = false; this.scene.remove(m.ch.root); };
      if (!this.customers.length) this.spawnT = 3;
    }
    this.refreshHud();
  }
  _tutorialTick() {
    const T = this.tut;
    if (T.step === 0 && !this.modalOpen() && this.time > 1.2) this._tutStep(1);
    if (T.step === 2 && T.moved > 5 && !this.modalOpen()) this._tutStep(3);
  }

  // ---------------- menus ----------------
  openShop() {
    if (this.busy && !this.ui.modals.length) return;
    const D = this.D; let cat = D.SHOP_CATEGORIES[0].id;
    const m = this.ui.modal({ title: '🛒 المتجر', body: (bd) => {
      const coins = h('div', { class: 'row', style: { marginBottom: '8px', fontWeight: 900 } });
      const tabs = h('div', { class: 'tabs' }), grid = h('div', { class: 'grid' });
      const draw = () => {
        coins.textContent = `رصيدك: ${fmt(this.state.coins)} 🪙`;
        tabs.innerHTML = ''; for (const c of D.SHOP_CATEGORIES) tabs.append(h('button', { class: 'tab' + (c.id === cat ? ' on' : ''), text: c.icon + ' ' + c.name, onclick: () => { cat = c.id; draw(); } }));
        grid.innerHTML = '';
        for (const it of D.SHOP_ITEMS.filter((i) => i.cat === cat)) {
          const own = !!this.state.owned[it.id], lock = it.level > this.level;
          const eq = it.outfit && this.state.outfit === it.id;
          let btn;
          if (lock) btn = h('button', { class: 'btn sec sm', disabled: true, text: `🔒 مستوى ${it.level}` });
          else if (own && it.outfit) btn = h('button', { class: 'btn sm ' + (eq ? 'green' : 'dark'), disabled: eq, text: eq ? 'لابسها ✓' : 'إلبس', onclick: () => { this.state.outfit = it.id; this._applyOutfit(); draw(); } });
          else if (own) btn = h('button', { class: 'btn green sm', disabled: true, text: 'مملوك ✓' });
          else btn = h('button', { class: 'btn sm', disabled: this.state.coins < it.price, text: `${fmt(it.price)} 🪙`, onclick: () => this.buy(it, draw) });
          grid.append(h('div', { class: 'item' + (eq ? ' on' : '') + (lock ? ' lock' : '') }, h('div', { class: 'ico', text: it.icon }), h('div', { class: 'nm', text: it.name }), it.desc ? h('div', { class: 'ds', text: it.desc }) : null, btn));
        }
      };
      bd.append(coins, tabs, grid); draw();
    } });
    return m;
  }
  buy(it, redraw) {
    if (this.state.coins < it.price) return;
    this.state.coins -= it.price; this.state.owned[it.id] = true; this.state.stats.shop++;
    sfx.coin(); this.ui.toast(`اشتريت ${it.name} ${it.icon}`, 'good');
    if (it.outfit) { this.state.outfit = it.id; this._applyOutfit(); }
    this.world.setDecor(this.state.owned);
    this.save(); this.checkMissions(); redraw && redraw();
  }
  _applyOutfit() { this.player.ch.setLook(playerLook(this.outfit())); this.save(); this.onLook && this.onLook(); }

  openMissions() {
    this.ui.modal({ title: '📋 المهام', body: (bd) => {
      bd.append(h('h3', { text: '☀️ المهام اليومية' }));
      for (const m of this.dailies()) {
        const p = Math.min(m.target, this.dailyProgress(m)), done = this.state.daily.done[m.id];
        bd.append(h('div', { class: 'mrow' }, h('span', { text: done ? '✅' : '⬜' }), h('div', { class: 't' }, m.title, h('div', { class: 'prog', style: { marginTop: '4px' } }, h('i', { style: { width: (p / m.target * 100) + '%' } }))), h('span', { class: 'r', text: `${p}/${m.target} · ${m.reward.coins}🪙` })));
      }
      bd.append(h('h3', { text: '⭐ المهام الرئيسية' }));
      let shown = 0;
      for (const m of this.D.MAIN) {
        const done = this.state.mainDone[m.id];
        if (!done && shown >= 4) break;
        if (!done) shown++;
        bd.append(h('div', { class: 'mrow', style: { opacity: done ? 0.55 : 1 } }, h('span', { text: done ? '✅' : '🎯' }), h('div', { class: 't', text: m.title }), h('span', { class: 'r', text: `${m.reward.coins}🪙${m.reward.xp ? ' · ' + m.reward.xp + 'XP' : ''}` })));
      }
    } });
  }
  openProfile() {
    const li = this.levelInfo(), S = this.state.stats;
    this.ui.modal({ title: '👤 الملف الشخصي', body: (bd) => {
      const img = h('div', { class: 'avatar', style: { width: '90px', height: '90px', backgroundImage: this.ui.avatar.style.backgroundImage } });
      bd.append(h('div', { class: 'row', style: { gap: '14px' } }, img, h('div', {}, h('div', { style: { fontWeight: 900, fontSize: '20px' }, text: this.state.employee }), h('div', { class: 'muted', text: `فرع ${this.state.shop}` }), h('div', { style: { fontWeight: 800, color: '#e3262f' }, text: `Lv.${li.level} — ${li.title}` }))));
      bd.append(h('div', { class: 'prog', style: { margin: '10px 0 4px' } }, h('i', { style: { width: li.pct * 100 + '%', background: '#f4c430' } })), h('div', { class: 'muted', text: li.next ? `${fmt(this.state.xp)} / ${fmt(li.next.xp)} XP للمستوى ${li.next.level}` : 'وصلت أعلى مستوى! 👑' }));
      const row = (k, v) => h('div', { class: 'set-row' }, h('span', { text: k }), h('b', { text: v }));
      bd.append(h('h3', { text: 'الإحصائيات' }), row('الزبائن المخدومين', fmt(S.served)), row('معاملات مثالية', fmt(S.perfect)), row('تقييمات ٥ نجوم', fmt(S.fiveStars)), row('متوسط رضا الزبائن', S.satN ? Math.round(S.satSum / S.satN) + '%' : '-'));
      for (const s of Object.values(this.D.SERVICES)) bd.append(row(s.icon + ' ' + s.name, fmt(S.svc[s.id] || 0)));
    } });
  }
  openServices() {
    this.ui.modal({ title: '🧾 الخدمات', body: (bd) => {
      for (const s of Object.values(this.D.SERVICES)) {
        const lv = this.D.SERVICE_UNLOCK[s.id], open = lv <= this.level;
        bd.append(h('div', { class: 'mrow', style: { opacity: open ? 1 : 0.5 } }, h('span', { style: { fontSize: '28px' }, text: s.icon }), h('div', { class: 't' }, s.name, h('div', { class: 'muted', text: s.hint }), h('div', { class: 'muted', text: 'الخطوات: ' + FLOWS[s.id].map((x) => STEP_TITLES[x]).join(' ← ') })), h('span', { class: 'r', text: open ? 'مفتوحة ✓' : `🔒 مستوى ${lv}` })));
      }
    } });
  }
  openMenu() {
    this.ui.modal({ title: '⚙️ القائمة', body: (bd, close) => {
      const b = (t, fn, cls = 'sec') => h('button', { class: 'btn ' + cls, text: t, onclick: () => { close(); fn(); } });
      bd.append(h('div', { class: 'menu-list' },
        b('📋 المهام (M)', () => this.openMissions()), b('🛒 المتجر (B)', () => this.openShop()), b('👤 الملف الشخصي (P)', () => this.openProfile()),
        b('🧾 الخدمات (L)', () => this.openServices()), b('🎛 الإعدادات', () => this.openSettings()), b('🎮 التحكم', () => this.openHelp())));
    } });
  }
  openHelp() {
    this.ui.modal({ title: '🎮 التحكم', body: (bd) => {
      const row = (k, v) => h('div', { class: 'set-row' }, h('span', { text: v }), h('b', { text: k }));
      bd.append(h('h3', { text: 'الكمبيوتر' }), row('WASD / الأسهم', 'حركة'), row('سحب بالماوس', 'تدوير الكاميرا'), row('العجلة', 'تقريب وتبعيد'), row('E', 'تفاعل / فتح النظام'), row('F', 'استقبال الزبون'), row('M / B / P / L', 'المهام / المتجر / الملف / الخدمات'), row('Esc', 'القائمة'), row('ضغطة على الأرض أو زبون', 'المشي إله'));
      bd.append(h('h3', { text: 'الجوال' }), row('الجويستك (يسار)', 'حركة (يتبع إصبعك)'), row('سحب على الشاشة', 'تدوير الكاميرا'), row('إصبعين', 'تقريب وتبعيد'), row('💬', 'استقبال الزبون'), row('🤝', 'تفاعل / فتح النظام'));
    } });
  }
  openSettings() {
    const s = this.state.settings;
    this.ui.modal({ title: '🎛 الإعدادات', body: (bd) => {
      const seg = (opts, val, fn) => { const w = h('div', { class: 'seg' }); const draw = () => { w.innerHTML = ''; for (const [v, l] of opts) w.append(h('button', { class: v === val() ? 'on' : '', text: l, onclick: () => { fn(v); draw(); this.save(); } })); }; draw(); return w; };
      const row = (l, el) => h('div', { class: 'set-row' }, h('span', { text: l }), el);
      bd.append(
        row('جودة الرسوم', seg([['auto', 'تلقائي'], ['high', 'عالية'], ['low', 'خفيفة']], () => s.quality, (v) => { s.quality = v; this.onQuality && this.onQuality(); })),
        row('واجهة التحكم', seg([['auto', 'تلقائي'], ['desktop', 'كمبيوتر'], ['touch', 'جوال']], () => s.ui, (v) => { s.ui = v; this.onUiMode && this.onUiMode(); })),
        row('الصوت', seg([[true, 'تشغيل'], [false, 'إيقاف']], () => s.sound, (v) => { s.sound = v; setSound(v); })),
        row('الكاميرا تلحگ ورا الموظف', seg([[true, 'إي'], [false, 'لا']], () => s.autoCam, (v) => { s.autoCam = v; this.rig.autoFollow = v; })),
        row('حساسية الكاميرا', (() => { const r = h('input', { type: 'range', min: '0.4', max: '2', step: '0.1', value: String(s.sens) }); r.oninput = () => { s.sens = +r.value; this.input.sens = s.sens; this.save(); }; return r; })()),
        row('اسم الموظف', (() => { const i = h('input', { value: this.state.employee, style: { border: '2px solid #e6e8ec', borderRadius: '10px', padding: '6px 10px', fontWeight: 700 } }); i.onchange = () => { if (i.value.trim()) { this.state.employee = i.value.trim(); this.save(); } }; return i; })()),
        row('اسم الشوب', (() => { const i = h('input', { value: this.state.shop, style: { border: '2px solid #e6e8ec', borderRadius: '10px', padding: '6px 10px', fontWeight: 700 } }); i.onchange = () => { if (i.value.trim()) { this.state.shop = i.value.trim(); this.world.setShop(this.state.shop); this.save(); } }; return i; })()),
        h('div', { style: { marginTop: '14px' } }, h('button', { class: 'btn sec', text: '🗑 حذف التقدم والبدء من جديد', onclick: () => { if (confirm('متأكد؟ راح ينحذف كل التقدم.')) { wipeState(); location.reload(); } } })));
    } });
  }

  onKey(code) {
    if (code === 'Escape') { if (this.ui.dlgEl) return; if (!this.ui.closeTop() && !this.busy) this.openMenu(); return; }
    if (this.modalOpen() || this.busy) return;
    if (code === 'KeyE') this.use();
    else if (code === 'KeyF') this.talkKey();
    else if (code === 'KeyM') this.openMissions();
    else if (code === 'KeyB') this.openShop();
    else if (code === 'KeyP') this.openProfile();
    else if (code === 'KeyL') this.openServices();
  }
}
