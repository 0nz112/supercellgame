import * as THREE from 'three';
import { World } from './world.js';
import { Character, playerLook } from './chars.js';
import { Input, CameraRig } from './controls.js';
import { UI, h } from './ui.js';
import { Game } from './game.js';
import { loadState, saveState, defaultState, setSound, sfx } from './core.js';

const bootFill = document.getElementById('bootFill'), bootMsg = document.getElementById('bootMsg');
const progress = (p, m) => { bootFill.style.width = p + '%'; if (m) bootMsg.textContent = m; };

async function boot() {
  progress(25, 'تحميل البيانات…');
  const [raw, logo] = await Promise.all([
    fetch('data/game_data.json').then((r) => r.json()),
    new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = 'assets/logo.png'; }),
    document.fonts ? Promise.race([Promise.all([document.fonts.load('900 40px Cairo'), document.fonts.load('700 20px Cairo')]), new Promise((r) => setTimeout(r, 2500))]) : null,
  ]);
  const D = { ...raw, ...raw.dialogue };
  progress(55, 'تجهيز الفرع…');

  let state = loadState() || defaultState();
  setSound(state.settings.sound);
  const touchDevice = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const isTouch = () => state.settings.ui === 'touch' || (state.settings.ui === 'auto' && touchDevice);

  // ---------- renderer ----------
  const canvas = document.getElementById('scene');
  const q0 = state.settings.quality;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: q0 === 'high' || (q0 === 'auto' && !touchDevice), powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const maxPR = () => (state.settings.quality === 'low' ? 1 : state.settings.quality === 'high' ? Math.min(devicePixelRatio, 2) : Math.min(devicePixelRatio, touchDevice ? 1.5 : 1.75));
  let pr = maxPR();
  renderer.setPixelRatio(pr);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 60);
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? 72 : camera.aspect < 1.4 ? 62 : 55;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();

  const world = new World(scene, renderer, logo, state.shop);
  progress(85, 'تجهيز الشخصيات…');
  const ui = new UI(document.getElementById('ui'));
  const rig = new CameraRig(camera);
  let game = null, input = null;

  // ---------- main loop ----------
  let last = performance.now(), acc = 0, frames = 0, goodFor = 0, frameN = 0, throttled = false;
  const loginCam = { t: 0 };
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const rawDt = (now - last) / 1000;
    const dt = Math.min(0.05, rawDt); last = now;
    if (rawDt > 0.2) throttled = true; // background/throttled tab — don't judge performance on it
    if (game) {
      game.update(dt);
      rig.update(dt, input, game.player, now / 1000);
    } else {
      loginCam.t += dt;
      const a = loginCam.t * 0.07;
      camera.position.set(6.5 + Math.sin(a) * 2.5, 3.0 + Math.sin(a * 0.7) * 0.3, 6.5 + Math.cos(a) * 1.2);
      camera.lookAt(0.5, 1.5, -5.5);
    }
    world.update(dt);
    // when the full-screen company system covers the view, render less often (saves battery)
    frameN++;
    const covered = game && ui.modals.some((m) => m.el.classList.contains('station'));
    if (!covered || frameN % 4 === 0) renderer.render(scene, camera);
    // adaptive resolution keeps the game smooth on weak devices
    acc += dt; frames++;
    if (acc > 1.5) {
      const fps = frames / acc; acc = 0; frames = 0;
      const skip = throttled; throttled = false;
      if (state.settings.quality === 'auto' && !covered && !skip) {
        if (fps < 42 && pr > 0.75) { pr = Math.max(0.75, pr - 0.15); renderer.setPixelRatio(pr); resize(); goodFor = 0; }
        else if (fps > 57) { goodFor++; if (goodFor >= 3 && pr < maxPR()) { pr = Math.min(maxPR(), pr + 0.1); renderer.setPixelRatio(pr); resize(); goodFor = 0; } }
      }
    }
  }
  requestAnimationFrame(frame);

  // ---------- portrait for the HUD avatar ----------
  function portrait() {
    const sc = new THREE.Scene(); sc.environment = scene.environment;
    sc.background = new THREE.Color('#c9d6e6');
    const ch = new Character(playerLook(game.outfit())); ch.update(0.016, 0); ch.headPivot.rotation.set(0, 0, 0);
    sc.add(ch.root, new THREE.HemisphereLight('#ffffff', '#b9a99a', 1.3));
    const dl = new THREE.DirectionalLight('#fff3e2', 1.6); dl.position.set(1, 2, 3); sc.add(dl);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 10); cam.position.set(0, 1.6, 1.25); cam.lookAt(0, 1.6, 0);
    const S = 160, rt = new THREE.WebGLRenderTarget(S, S); rt.texture.colorSpace = THREE.SRGBColorSpace;
    renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(null);
    const px = new Uint8Array(S * S * 4); renderer.readRenderTargetPixels(rt, 0, 0, S, S, px); rt.dispose();
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); const img = g.createImageData(S, S);
    for (let y = 0; y < S; y++) img.data.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);
    g.putImageData(img, 0, 0);
    ui.setAvatar(c.toDataURL());
  }

  const applyUiMode = () => { document.body.classList.toggle('desktop', !isTouch()); if (game) game.isTouch = isTouch(); };

  function start() {
    ui.clear();
    applyUiMode();
    input = new Input(canvas, ui.root);
    input.sens = state.settings.sens;
    world.setShop(state.shop);
    game = new Game({ scene, camera, world, ui, input, rig, D, state, labelsEl: document.getElementById('labels'), isTouch: isTouch() });
    rig.autoFollow = state.settings.autoCam;
    game.onLook = portrait;
    game.onUiMode = applyUiMode;
    game.onQuality = () => { pr = maxPR(); renderer.setPixelRatio(pr); resize(); };
    ui.buildHud({ profile: () => !game.busy && game.openProfile(), missions: () => !game.busy && game.openMissions(), shop: () => !game.busy && game.openShop(), menu: () => !game.busy && game.openMenu(), talk: () => game.talkKey(), use: () => game.use() });
    input.onKey = (k) => game.onKey(k);
    input.onTap = (x, y) => game.onTap(x, y);
    portrait();
    game.refreshHud();    if (state.tutorialDone) ui.toast(`هلا بيك من جديد ${state.employee} 👋`, 'good');
    saveState(state);
  }

  function login() {
    ui.modal({ title: '', cls: 'login', closable: false, body: (bd, close) => {
      bd.parentElement.querySelector('.hd').remove();
      const name = h('input', { maxlength: '24', placeholder: 'مثلاً: أحمد', value: state.employee || '' });
      const shop = h('input', { maxlength: '28', placeholder: 'مثلاً: المنصور', value: state.shop || '' });
      const err = h('div', { class: 'muted', style: { color: '#e3262f', minHeight: '18px' } });
      const go = () => {
        const n = name.value.trim(), s = shop.value.trim();
        if (!n || !s) { err.textContent = 'اكتب اسمك واسم الشوب.'; sfx.fail(); return; }
        sfx.success();
        state.employee = n; state.shop = s; close(); start();
      };
      [name, shop].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }));
      bd.append(
        h('div', { class: 'logo' }, h('img', { src: 'assets/logo.png', alt: '' }), h('div', {}, 'محاكي موظف سوبرسيل', h('small', { text: 'تدريب خدمة العملاء — فرعك الافتراضي' }))),
        h('div', { class: 'field' }, h('label', { text: 'اسم الموظف' }), name),
        h('div', { class: 'field', style: { marginTop: '8px' } }, h('label', { text: 'اسم الشوب' }), shop),
        err,
        h('button', { class: 'btn', style: { width: '100%', fontSize: '17px', padding: '12px' }, text: 'ابدأ الدوام ←', onclick: go }));
    } });
  }

  progress(100, 'جاهز!');
  const bootEl = document.getElementById('boot');
  bootEl.style.opacity = '0'; setTimeout(() => bootEl.remove(), 500);
  if (state.employee && state.shop) start(); else login();
}

boot().catch((e) => {
  console.error(e);
  bootMsg.textContent = 'صار خطأ بالتحميل: ' + (e && e.message ? e.message : e);
  bootMsg.style.color = '#e3262f';
});
