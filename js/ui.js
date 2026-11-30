// DOM UI: HUD (reference layout), toasts, modals, visual-novel dialogue, action buttons.
import { sfx } from './core.js';

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
export const fmt = (n) => Math.round(n).toLocaleString('en-US');
export const iqd = (n) => fmt(n) + ' د.ع';

const ICON = {
  gear: '<svg viewBox="0 0 24 24"><path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.7 7.7 0 0 0-1.7-1L15 3.2h-4l-.4 2.7a7.7 7.7 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.7 7.7 0 0 0 1.7 1l.4 2.7h4l.4-2.7a7.7 7.7 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.6 3.4 6L4.5 21l4.3-2.3c1 .2 2.1.3 3.2.3 5.5 0 10-3.6 10-8s-4.5-8-10-8zm-4.5 9.3a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6zm4.5 0a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6zm4.5 0a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6z"/></svg>',
  hand: '<svg viewBox="0 0 64 64" style="width:64%;height:64%"><g fill="#fff"><rect x="1" y="21" width="13" height="21" rx="3" transform="rotate(-22 7 31)"/><rect x="50" y="21" width="13" height="21" rx="3" transform="rotate(22 57 31)"/><path d="M15 25l14-6c3-1 6-1 9 0l13 7v13l-9 8c-2 2-5 2-7 0L16 39z"/></g><g fill="none" stroke="#4a4e56" stroke-width="2.6" stroke-linecap="round"><path d="M24 36l7-7M29 41l7-7M34 45l6-6M30 22l-8 7c-1 1 0 3 2 3l7-4"/></g></svg>',
};

export class UI {
  constructor(root) {
    this.root = root;
    this.dlgEl = null; this.modals = [];
  }
  clear() { this.root.innerHTML = ''; this.modals = []; this.dlgEl = null; }

  buildHud(cb) {
    this.cb = cb;
    const R = this.root;
    // top-left: avatar + level + missions
    this.avatar = h('div', { class: 'avatar' });
    this.lvText = h('b', { text: 'Lv.1' });
    this.lvTitle = h('small', { text: '' });
    this.xpFill = h('i');
    const tl = h('div', { class: 'hud-tl' },
      h('div', { class: 'profile-card', onclick: () => cb.profile() }, this.avatar, h('div', { class: 'lvbox' }, this.lvText, this.lvTitle, h('div', { class: 'xpbar' }, this.xpFill))),
      this.missionCard = h('div', { class: 'mission-card', onclick: () => cb.missions() },
        h('div', { class: 'mh' }, h('span', { class: 'ic', text: '!' }), 'المهام الحالية'),
        this.missionList = h('ul')));
    // top-right: coins + gear
    this.coinText = h('b', { text: '0' });
    const tr = h('div', { class: 'hud-tr' },
      h('div', { class: 'coins' }, h('div', { class: 'coin', text: '$' }), this.coinText, h('button', { class: 'plus', text: '+', onclick: () => cb.shop(), title: 'المتجر (B)' })),
      h('button', { class: 'gear', html: ICON.gear, onclick: () => cb.menu(), title: 'القائمة (Esc)' }));
    this.tc = h('div', { class: 'hud-tc' }, this.waitChip = h('div', { class: 'chip', text: '👥 0 بالانتظار' }));
    // action buttons (no run button)
    this.talkBtn = h('button', { class: 'abtn talk off', html: ICON.chat + '<span class="key">F</span>' });
    this.useBtn = h('button', { class: 'abtn use off', html: ICON.hand + '<span class="key">E</span>' });
    const press = (el, fn) => el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
    press(this.talkBtn, () => cb.talk()); press(this.useBtn, () => cb.use());
    const actions = this.actionsEl = h('div', { class: 'actions' }, this.talkBtn, this.useBtn);
    this.promptEl = h('div', { class: 'prompt' });
    this.toasts = h('div', { class: 'toasts' });
    R.append(tl, tr, this.tc, actions, this.promptEl, this.toasts);
    this.hudEls = [tl, tr, this.tc, actions, this.promptEl];
  }
  hudVisible(v) { for (const e of this.hudEls || []) e.style.visibility = v ? '' : 'hidden'; }

  setActions(talk, use, hidden = false) {
    this.actionsEl.classList.toggle('hide', hidden);
    this.talkBtn.classList.toggle('off', !talk.on); this.talkBtn.classList.toggle('hot', !!talk.hot);
    this.useBtn.classList.toggle('off', !use.on); this.useBtn.classList.toggle('hot', !!use.hot);
  }
  setPrompt(text) {
    if (this._p === text) return; this._p = text;
    this.promptEl.innerHTML = text || ''; this.promptEl.classList.toggle('show', !!text);
  }
  setHud({ level, title, xpPct, coins, missions, waiting }) {
    this.lvText.textContent = 'Lv.' + level; this.lvTitle.textContent = title;
    this.xpFill.style.width = Math.round(xpPct * 100) + '%';
    this.coinText.textContent = fmt(coins);
    this.missionList.innerHTML = '';
    for (const m of missions) this.missionList.append(h('li', { class: m.done ? 'done' : '', text: m.text }));
    this.waitChip.textContent = `👥 ${waiting} بالانتظار`;
  }
  setAvatar(url) { this.avatar.style.backgroundImage = `url(${url})`; }

  toast(text, kind = '') {
    if (!this.toasts) return;
    const t = h('div', { class: 'toast ' + kind, text });
    this.toasts.append(t);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
    setTimeout(() => { t.style.transition = 'opacity .4s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 400); }, 2600);
  }

  modal({ title, cls = '', body, foot, onClose, closable = true, veil = '' }) {
    const card = h('div', { class: 'card ' + cls });
    const hd = h('div', { class: 'hd' }, h('h2', { text: title || '' }));
    const close = () => { v.remove(); this.modals = this.modals.filter((m) => m !== api); onClose && onClose(); };
    if (closable) hd.append(h('button', { class: 'x', text: '×', onclick: () => { sfx.click(); close(); } }));
    const bd = h('div', { class: 'bd' });
    card.append(hd, bd);
    if (foot) { const ft = h('div', { class: 'ft' }); card.append(ft); foot(ft, close); }
    const v = h('div', { class: 'veil ' + veil }, card);
    v.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.root.append(v);
    const api = { el: card, bd, hd, close, closable };
    this.modals.push(api);
    if (body) body(bd, close);
    return api;
  }
  topModal() { return this.modals[this.modals.length - 1]; }
  closeTop() { const m = this.topModal(); if (m && m.closable) { m.close(); return true; } return false; }

  // dialogue box: who/text + option buttons
  dialog({ who, me = false, tag = '', text, options = [] }) {
    this.closeDialog();
    const txt = h('div', { class: 'txt' });
    const box = h('div', { class: 'box' }, h('div', { class: 'who' + (me ? ' me' : ''), text: who }), tag ? h('div', { class: 'tag', text: tag }) : null, txt);
    const opts = h('div', { class: 'opts' });
    const el = h('div', { class: 'dlg' }, box, opts);
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.root.append(el); this.dlgEl = el;
    // typewriter
    let i = 0; const full = text || '';
    const tick = () => {
      if (this.dlgEl !== el) return;
      i = Math.min(full.length, i + 2); txt.textContent = full.slice(0, i);
      if (i % 6 === 0) sfx.type();
      if (i < full.length) this._tw = setTimeout(tick, 16); else showOpts();
    };
    const showOpts = () => {
      txt.textContent = full;
      if (opts.childElementCount || !options.length) return;
      for (const o of options) {
        const b = h('button', { class: 'opt' + (o.icon ? ' svc' : '') }, o.icon ? h('span', { class: 'e', text: o.icon }) : null, o.label);
        b.addEventListener('click', () => { sfx.click(); o.onClick(); });
        opts.append(b);
      }
    };
    box.addEventListener('click', () => { clearTimeout(this._tw); i = full.length; showOpts(); });
    tick();
    return el;
  }
  closeDialog() { clearTimeout(this._tw); if (this.dlgEl) { this.dlgEl.remove(); this.dlgEl = null; } }
}
