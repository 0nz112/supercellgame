// Save system (localStorage) + tiny procedural sound effects (no audio files to download).
const KEY = 'supercell_sim_web_v1';

export function defaultState() {
  return {
    employee: '', shop: '', xp: 0, coins: 250,
    stats: { served: 0, perfect: 0, fiveStars: 0, shop: 0, satSum: 0, satN: 0, svc: { renew: 0, subscribe: 0, maintenance: 0, install: 0, join: 0 } },
    daily: { date: '', p: {}, done: {}, satSum: 0, satN: 0 },
    mainDone: {},
    owned: { suit_black: true }, outfit: 'suit_black',
    tutorialDone: false,
    serial: 674000 + Math.floor(Math.random() * 900),
    settings: { quality: 'auto', ui: 'auto', sound: true, sens: 1, autoCam: true },
  };
}
export function loadState() {
  try {
    const raw = localStorage.getItem(KEY); if (!raw) return null;
    const s = JSON.parse(raw), d = defaultState();
    return { ...d, ...s, stats: { ...d.stats, ...s.stats, svc: { ...d.stats.svc, ...(s.stats || {}).svc } }, daily: { ...d.daily, ...s.daily }, settings: { ...d.settings, ...s.settings } };
  } catch (e) { return null; }
}
export function saveState(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } }
export function wipeState() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }

// ---------- SFX ----------
let ac = null, enabled = true;
export function setSound(on) { enabled = on; }
function ctx() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function tone(freq, dur, type = 'sine', vol = 0.12, when = 0, slide = 0) {
  const a = ctx(); if (!a) return;
  const t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  click: () => enabled && tone(660, 0.06, 'triangle', 0.08),
  pop: () => enabled && tone(520, 0.09, 'sine', 0.1, 0, 1.6),
  type: () => enabled && tone(1200 + Math.random() * 300, 0.025, 'square', 0.025),
  coin: () => { if (!enabled) return; tone(988, 0.08, 'square', 0.06); tone(1319, 0.18, 'square', 0.06, 0.07); },
  good: () => { if (!enabled) return; tone(660, 0.1, 'triangle', 0.1); tone(880, 0.16, 'triangle', 0.1, 0.08); },
  fail: () => { if (!enabled) return; tone(220, 0.22, 'sawtooth', 0.07, 0, 0.7); },
  notify: () => { if (!enabled) return; tone(784, 0.1, 'sine', 0.1); tone(1046, 0.14, 'sine', 0.1, 0.1); },
  success: () => { if (!enabled) return; [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.09, i * 0.09)); },
  levelup: () => { if (!enabled) return; [523, 659, 784, 1046, 1319].forEach((f, i) => tone(f, 0.25, 'square', 0.05, i * 0.1)); },
  door: () => enabled && tone(1400, 0.35, 'sine', 0.05, 0, 0.8),
  print: () => { if (!enabled) return; for (let i = 0; i < 8; i++) tone(300 + Math.random() * 80, 0.04, 'square', 0.03, i * 0.06); },
};
