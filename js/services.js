// Customers, subscriber database, and the five service flows on the company system.
import { h, iqd } from './ui.js';
import { sfx } from './core.js';

export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const NEED_PKG = { basic: 'hero60', family: 'hero150', gaming: 'hero300', heavy: 'hero1000', business: 'hero1000' };
const LETTERS = 'ABCDEFGHKLMNRSTZ';
const fmtDate = (d) => `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
const addMonths = (base, m) => { const d = new Date(base); d.setMonth(d.getMonth() + m); return d; };
const digits = (s) => s.replace(/\D/g, '');
const spacedPhone = (p) => `${p.slice(0, 4)} ${p.slice(4, 7)} ${p.slice(7)}`;
function genPhone() { return '07' + pick(['7', '8', '5', '9']) + String(Math.floor(Math.random() * 1e8)).padStart(8, '0'); }
function mutatePhone(p) {
  const a = p.split(''); const i = 4 + Math.floor(Math.random() * 7);
  if (Math.random() < 0.5 && i < 10) { [a[i], a[i + 1]] = [a[i + 1], a[i]]; if (a.join('') === p) a[i] = String((+a[i] + 3) % 10); }
  else a[i] = String((+a[i] + 1 + Math.floor(Math.random() * 8)) % 10);
  return a.join('');
}
export function makeUsername(serial) { return LETTERS[Math.floor(Math.random() * LETTERS.length)] + LETTERS[Math.floor(Math.random() * LETTERS.length)] + serial + '@SUPERCELL'; }

export function genCustomer(D, level, state, force = {}) {
  const svcs = Object.keys(D.SERVICE_UNLOCK).filter((s) => D.SERVICE_UNLOCK[s] <= level);
  const pers = Object.keys(D.PERSONALITY_UNLOCK).filter((p) => D.PERSONALITY_UNLOCK[p] <= level);
  const svc = force.svc || pick(svcs);
  const personality = force.pers || pick(pers);
  const gender = Math.random() < 0.32 ? 'f' : 'm';
  const first = pick(gender === 'f' ? D.FEMALE : D.MALE);
  const father = pick(D.MALE.filter((n) => n !== first));
  const pk = D.ALL_PACKAGES.filter((p) => p.available);
  const need = pick(['basic', 'family', 'gaming', 'heavy', 'business']);
  const area = pick(D.AREAS);
  const c = {
    id: Math.random().toString(36).slice(2), svc, personality, gender, first, father,
    name: first + ' ' + father, phone: genPhone(), need,
    months: Math.random() < 0.6 ? 1 : 3,
    area: area.name, mahalla: pick(area.mahallas), landmark: pick(D.LANDMARKS),
    timePref: pick(['morning', 'noon', 'evening']),
    fault: pick(D.FAULTS),
    curPkg: pick(pk).id,
    knowsUser: Math.random() < 0.3,
    patienceMax: 150 / (D.PERSONALITIES[personality].patience || 1),
  };
  c.wantsSame = svc === 'renew' && personality !== 'unknownPkg' && Math.random() < 0.6;
  c.want = c.wantsSame ? c.curPkg : NEED_PKG[need];
  if (personality === 'changer') c.changeNeed = pick(Object.keys(NEED_PKG).filter((n) => NEED_PKG[n] !== c.want));
  state.serial += 1 + Math.floor(Math.random() * 7);
  c.username = makeUsername(state.serial);
  c.accounts = buildAccounts(D, c, level);
  return c;
}

function buildAccounts(D, c, level) {
  const status = { renew: Math.random() < 0.7 ? 'منتهي' : 'ينتهي قريباً', subscribe: 'متوقف', maintenance: 'فعال', install: 'فعال', join: null }[c.svc];
  const exp = { renew: addDays(status === 'منتهي' ? -1 - Math.floor(Math.random() * 4) : 1 + Math.floor(Math.random() * 3)), subscribe: addDays(-40 - Math.floor(Math.random() * 90)), maintenance: addDays(5 + Math.floor(Math.random() * 25)), install: addDays(5 + Math.floor(Math.random() * 25)) }[c.svc];
  const acc = [];
  const mk = (name, phone, st, pkg, expd) => ({ username: makeUsername(100000 + Math.floor(Math.random() * 899999)), name, phone, status: st, pkg, expiry: fmtDate(expd), area: pick(D.AREAS).name });
  if (c.svc !== 'join') {
    const me = { username: c.username, name: c.name, phone: c.phone, status, pkg: c.curPkg, expiry: fmtDate(exp), area: c.area, target: true };
    acc.push(me);
    const pk = D.ALL_PACKAGES.filter((p) => p.available).map((p) => p.id);
    // decoys: same first name with other father names, and (level 4+) similar-sounding names with the same father
    for (let i = 0; i < 2; i++) acc.push(mk(c.first + ' ' + pick(D.MALE), genPhone(), pick(['فعال', 'منتهي', 'متوقف']), pick(pk), addDays(Math.floor(Math.random() * 60) - 30)));
    if (level >= 4 && D.SIMILAR[c.first]) for (const s of D.SIMILAR[c.first].slice(0, 2)) acc.push(mk(s + ' ' + c.father, mutatePhone(c.phone), pick(['فعال', 'منتهي']), pick(pk), addDays(Math.floor(Math.random() * 60) - 30)));
    for (let i = 0; i < 4; i++) acc.push(mk(pick(D.MALE.concat(D.FEMALE)) + ' ' + pick(D.MALE), genPhone(), pick(['فعال', 'منتهي', 'متوقف']), pick(pk), addDays(Math.floor(Math.random() * 60) - 30)));
  }
  return shuffle(acc);
}

const pkgById = (D, id) => D.ALL_PACKAGES.find((p) => p.id === id);
const price = (p, m) => (m === 3 ? p.price3 : p.price);
const statusColor = (s) => ({ 'فعال': '#2fbf4f', 'منتهي': '#e3262f', 'متوقف': '#8a909b', 'ينتهي قريباً': '#f39c12' }[s] || '#8a909b');

// ---------- the flows (step order mirrors the company system) ----------
export const FLOWS = {
  renew: ['search', 'card', 'package', 'invoice', 'payment'],
  subscribe: ['search', 'card', 'package', 'invoice', 'payment'],
  maintenance: ['search', 'card', 'fault', 'priority', 'ticket'],
  install: ['search', 'card', 'address', 'schedule', 'ticket'],
  join: ['newcust', 'address', 'package', 'account', 'payment'],
};
export const STEP_TITLES = {
  search: 'البحث عن المشترك', card: 'كارت الزبون والتحقق', package: 'اختيار الباقة والمدة', invoice: 'إنشاء الفاتورة', payment: 'الدفع والإيصال',
  fault: 'تحديد نوع العطل', priority: 'الأولوية والزيارة', ticket: 'تأكيد وتسجيل الطلب', address: 'العنوان', schedule: 'موعد التنصيب',
  newcust: 'بيانات الزبون الجديد', account: 'إنشاء الحساب',
};

// Ask-the-customer buttons available during a session
export function asksFor(S) {
  const c = S.c, D = S.D, L = S.level;
  const A = [];
  const TIME = { morning: 'الصبح', noon: 'الظهر', evening: 'العصر' };
  A.push({ id: 'name', label: 'شنو اسمك الكامل؟', reply: () => { S.reveal('name', c.name); return `اسمي ${c.name}.`; } });
  A.push({ id: 'phone', label: 'شنو رقم هاتفك؟', reply: (n) => { if (n > 1 && L >= 3) { S.satDelta(-5); return 'گلتلك قبل شوية! ' + spacedPhone(c.phone); } S.reveal('phone', c.phone); return `رقمي ${spacedPhone(c.phone)}.`; } });
  if (c.svc !== 'join') A.push({ id: 'user', label: 'تعرف اسم المستخدم مالتك؟', reply: () => { if (c.knowsUser) { S.reveal('user', c.username); return `إي، ${c.username}`; } return 'لا والله ما أعرفه، دوّر باسمي أو برقمي.'; } });
  if (c.svc === 'renew') {
    A.push({ id: 'pkg', label: 'شنو الباقة الي تريدها؟', reply: () => {
      if (S.changed && c.changeNeed) return D.CHANGE_MIND[c.changeNeed];
      if (c.wantsSame) return 'نفس باقتي القديمة، شوفها بالنظام.';
      return pick(D.dialogue.NEEDS[c.need]) + ' شنو تنصحني؟';
    } });
  }
  if (c.svc === 'subscribe' || c.svc === 'join') {
    A.push({ id: 'use', label: 'شنو استخدامك للنت؟', reply: (n) => {
      if (S.changed && c.changeNeed) return D.CHANGE_MIND[c.changeNeed];
      if (c.personality === 'hesitant' && n === 1) return 'والله محتار... خليني أفكر شوية، اسألني مرة لخ.';
      return pick(D.dialogue.NEEDS[c.need]);
    } });
  }
  if (['renew', 'subscribe', 'join'].includes(c.svc)) A.push({ id: 'dur', label: 'شكد مدة تريد؟', reply: () => (c.months === 3 ? 'خليها ثلاث أشهر، أريح.' : 'شهر واحد يكفي.') });
  if (c.svc === 'maintenance') {
    A.push({ id: 'fault', label: 'شنو المشكلة بالضبط؟', reply: () => pick(D.dialogue.FAULT_LINES[c.fault.id]) });
    A.push({ id: 'since', label: 'من يمته المشكلة؟', reply: () => pick(D.dialogue.FAULT_DETAILS) });
  }
  if (c.svc === 'install' || c.svc === 'join') A.push({ id: 'addr', label: 'وين العنوان بالضبط؟', reply: () => `بـ${c.area}، محلة ${c.mahalla}، ${c.landmark}.` });
  if (c.svc === 'install' || c.svc === 'maintenance') A.push({ id: 'time', label: 'يا وقت يناسبك؟', reply: () => pick(D.dialogue.TIME_PREFS[c.timePref]) + ` (${TIME[c.timePref]})` });
  if (c.personality === 'help' || c.personality === 'hesitant' || c.personality === 'unknownPkg') A.push({ id: 'explain', label: 'أشرحلك الباقات؟', reply: (n) => { if (n === 1) S.satDelta(6); return 'إي الله يخليك، هسه فهمت الفرق بيناتهن. ممنون!'; } });
  return A;
}

// Renderers. Each gets (S, panel) where S = station session API.
export const STEPS = {
  search(S, P) {
    const c = S.c;
    P.append(h('div', { class: 'hint', text: 'دوّر على المشترك بالاسم أو رقم الهاتف أو اسم المستخدم. اسأل الزبون عن معلوماته من الأزرار تحت.' }));
    const inp = h('input', { placeholder: 'اسم، رقم هاتف، أو اسم مستخدم…', enterkeyhint: 'search' });
    const res = h('div', { class: 'results' });
    const chips = h('div', { class: 'chips' });
    const renderChips = () => { chips.innerHTML = ''; for (const [k, v] of Object.entries(S.known)) chips.append(h('button', { text: k === 'phone' ? spacedPhone(v) : v, onclick: () => { inp.value = v; go(); } })); };
    S.onReveal = renderChips; renderChips();
    const go = () => {
      sfx.click();
      const q = inp.value.trim(); res.innerHTML = '';
      if (q.length < 2) { res.append(h('div', { class: 'muted', text: 'اكتب حرفين على الأقل.' })); return; }
      const qd = digits(q), ql = q.toLowerCase();
      const found = c.accounts.filter((a) => a.name.includes(q) || (qd.length >= 4 && a.phone.includes(qd)) || a.username.toLowerCase().includes(ql));
      if (!found.length) { res.append(h('div', { class: 'muted', text: 'ماكو نتائج.' })); return; }
      for (const a of found) {
        const row = h('button', { class: 'res' }, h('span', { class: 'n', text: a.name }), h('span', { class: 'p', text: spacedPhone(a.phone) }), h('span', { class: 'u', text: a.username }), h('span', { class: 'badge', style: { background: statusColor(a.status) }, text: a.status }));
        row.onclick = () => {
          if (!a.target) { S.mistake('wrong_account'); S.say('لا لا، هذا مو حسابي!'); row.style.borderColor = '#e3262f'; return; }
          S.data.acc = a; sfx.good(); S.next();
        };
        res.append(row);
      }
    };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    P.append(h('div', { class: 'searchbar' }, inp, h('button', { class: 'btn sm', text: 'بحث', onclick: go })), chips, res);
  },

  card(S, P) {
    const a = S.data.acc, D = S.D, pk = pkgById(D, a.pkg);
    P.append(h('div', { class: 'hint', text: 'تأكد من هوية الزبون (الاسم والرقم) قبل ما تكمل.' }));
    P.append(h('div', { class: 'ccard' },
      h('span', { class: 'k', text: 'اسم المستخدم' }), h('span', { class: 'v', text: a.username }),
      h('span', { class: 'k', text: 'الاسم' }), h('span', { class: 'v ar', text: a.name }),
      h('span', { class: 'k', text: 'الهاتف' }), h('span', { class: 'v', text: spacedPhone(a.phone) }),
      h('span', { class: 'k', text: 'الحالة' }), h('span', { class: 'v ar' }, h('span', { class: 'badge', style: { background: statusColor(a.status) }, text: a.status })),
      h('span', { class: 'k', text: 'الباقة الحالية' }), h('span', { class: 'v', text: pk ? pk.name : '-' }),
      h('span', { class: 'k', text: 'تاريخ الانتهاء' }), h('span', { class: 'v', text: a.expiry }),
      h('span', { class: 'k', text: 'المنطقة' }), h('span', { class: 'v ar', text: a.area })));
    let verified = false;
    const vb = h('button', { class: 'btn dark', text: '✔ تحقق من الاسم والرقم ويا الزبون', onclick: () => {
      if (verified) return; verified = true; vb.disabled = true;
      S.me('ممكن تأكدلي اسمك الكامل ورقم هاتفك؟'); S.say(`إي نعم، ${S.c.name}، ورقمي ${spacedPhone(S.c.phone)}.`); S.satDelta(2);
    } });
    P.append(h('div', { class: 'st-foot' }, vb, h('button', { class: 'btn', text: 'التالي ←', onclick: () => { if (!verified) S.mistake('skip_check'); S.next(); } })));
  },

  package(S, P) {
    const c = S.c, D = S.D;
    const isJoin = c.svc === 'join';
    P.append(h('div', { class: 'hint', text: c.svc === 'renew' ? 'اختار الباقة والمدة الي يريدها الزبون. إذا يريد نفس باقته، شوف كارت الزبون.' : 'اسأل الزبون عن استخدامه واختار الباقة المناسبة إله، وبعدها المدة.' }));
    let sel = S.data.pkg || null, months = S.data.months || 1;
    // price-asker question
    if (c.personality === 'priceAsker' && !S.data.priceAsked) {
      S.data.priceAsked = true;
      const ask = pkgById(D, c.want), m = c.months, right = price(ask, m);
      const others = D.ALL_PACKAGES.filter((p) => p.available && p.id !== ask.id).map((p) => price(p, m));
      const q = h('div', { class: 'hint', style: { background: '#eef3ff', borderColor: '#7aa2ff', color: '#1d3a8a' } });
      q.append(h('div', { text: `الزبون يسأل: بيش ${ask.short} لمدة ${m === 3 ? '٣ أشهر' : 'شهر'}؟` }));
      const row = h('div', { class: 'row', style: { marginTop: '6px' } });
      for (const v of shuffle([right, ...shuffle(others).slice(0, 2)])) row.append(h('button', { class: 'btn sec sm', text: iqd(v), onclick: () => { S.me(`سعرها ${iqd(v)}.`); if (v !== right) { S.mistake('wrong_price'); S.say('متأكد؟ آني سامع غير سعر...'); } else { S.say('زين، تمام.'); S.satDelta(3); } q.remove(); } }));
      q.append(row); P.append(q);
      S.say(`بيش ${ask.short} لمدة ${m === 3 ? 'ثلاث أشهر' : 'شهر'}؟`);
    }
    const grid = h('div', { class: 'pkgs' });
    const priceEl = h('div', { style: { fontWeight: 900, fontSize: '17px' } });
    const draw = () => {
      grid.innerHTML = '';
      for (const p of D.ALL_PACKAGES) {
        const el = h('button', { class: 'pkg' + (p.available ? '' : ' na') + (sel === p.id ? ' on' : '') },
          h('div', { class: 'pn', text: p.short }), h('span', { class: 'pt', style: { background: p.color }, text: p.tier }),
          h('div', { class: 'pp', text: p.available ? `${iqd(p.price)} / شهر` : p.desc }), p.available ? h('div', { class: 'pp', text: `${iqd(p.price3)} / ٣ أشهر` }) : null);
        el.onclick = () => { if (!p.available) { S.sys('هاي الباقة ماكو إلها مدد متاحة حالياً.'); return; } sfx.click(); sel = p.id; draw(); };
        grid.append(el);
      }
      const p = sel && pkgById(D, sel);
      priceEl.textContent = p ? `المبلغ: ${iqd(price(p, months))}` : 'اختار باقة';
      segBtns.forEach((b) => b.classList.toggle('on', +b.dataset.m === months));
    };
    const segBtns = D.DURATIONS.map((d) => h('button', { 'data-m': d.months, text: d.label, onclick: () => { sfx.click(); months = d.months; draw(); } }));
    P.append(grid, h('div', { class: 'row', style: { marginTop: '12px', justifyContent: 'space-between' } }, h('div', { class: 'seg' }, ...segBtns), priceEl));
    let wrongOnce = false;
    P.append(h('div', { class: 'st-foot' }, h('button', { class: 'btn', text: 'تأكيد الاختيار', onclick: () => {
      if (!sel) { S.sys('اختار باقة أول.'); return; }
      if (c.personality === 'changer' && !S.changed && c.changeNeed) {
        S.changed = true; c.want = NEED_PKG[c.changeNeed]; c.need = c.changeNeed;
        S.say(D.CHANGE_MIND[c.changeNeed]); S.sys('الزبون غيّر رأيه! راجع اختيارك.'); return;
      }
      if (sel !== c.want || months !== c.months) {
        if (!wrongOnce) { wrongOnce = true; S.mistake('wrong_package'); }
        S.say(sel !== c.want ? (c.svc === 'renew' && c.wantsSame ? 'مو هاي باقتي، آني أريد نفس باقتي القديمة.' : 'لا، هاي ما تناسب استخدامي...') : (c.months === 3 ? 'لا، گلتلك ثلاث أشهر.' : 'لا، أريد شهر بس.'));
        return;
      }
      S.data.pkg = sel; S.data.months = months; S.say('إي هاي الي أريدها.'); sfx.good(); S.next();
    } })));
    draw();
  },

  invoice(S, P) {
    const D = S.D, p = pkgById(D, S.data.pkg), m = S.data.months, a = S.data.acc;
    const total = price(p, m);
    P.append(h('div', { class: 'hint', text: 'أكد الطلب ويا الزبون، وبعدها أنشئ الفاتورة.' }));
    P.append(h('div', { class: 'invoice' },
      h('div', { class: 'l' }, h('span', { text: 'المشترك' }), h('b', { text: a.name })),
      h('div', { class: 'l' }, h('span', { text: 'اسم المستخدم' }), h('b', { style: { direction: 'ltr' }, text: a.username })),
      h('div', { class: 'l' }, h('span', { text: 'الباقة' }), h('b', { text: p.name })),
      h('div', { class: 'l' }, h('span', { text: 'المدة' }), h('b', { text: m === 3 ? '3 أشهر' : '1 شهر' })),
      h('div', { class: 'l tot' }, h('span', { text: 'المجموع' }), h('span', { text: iqd(total) }))));
    let ok = false;
    const cb = h('button', { class: 'btn dark', text: '✔ تأكيد الطلب ويا الزبون', onclick: () => {
      if (ok) return; ok = true; cb.disabled = true;
      S.me(`راح أسويلك ${p.short} لمدة ${m === 3 ? 'ثلاث أشهر' : 'شهر'} والمبلغ ${iqd(total)}. موافق؟`); S.say('إي موافق، توكل على الله.');
    } });
    P.append(h('div', { class: 'st-foot' }, cb, h('button', { class: 'btn', text: '🧾 إنشاء الفاتورة', onclick: () => {
      if (!ok) S.mistake(S.c.svc === 'renew' ? 'no_confirm' : 'no_consent');
      S.data.total = total; sfx.print(); S.next();
    } })));
  },

  payment(S, P) {
    const D = S.D, p = pkgById(D, S.data.pkg), m = S.data.months;
    const total = S.data.total || price(p, m);
    const acc = S.data.acc || { username: S.data.username, name: S.data.name };
    let paid = false;
    P.append(h('div', { class: 'hint', text: 'استلم المبلغ من الزبون واطبع الإيصال.' }));
    const area = h('div');
    const pay = h('button', { class: 'btn green', text: `💵 استلام ${iqd(total)}`, onclick: () => {
      if (paid) return; paid = true; pay.disabled = true; sfx.coin();
      S.say('تفضل المبلغ.'); S.me('تسلم، وصل المبلغ.'); prn.disabled = false;
    } });
    const prn = h('button', { class: 'btn', text: '🖨 طباعة الإيصال', disabled: true, onclick: () => {
      prn.disabled = true; sfx.print();
      const base = new Date(); const exp = addMonths(base, m);
      area.append(h('div', { class: 'invoice receipt', style: { marginTop: '10px' } },
        h('div', { style: { textAlign: 'center', fontWeight: 900, color: '#e3262f' }, text: 'سوبرسيل — إيصال دفع' }),
        h('div', { class: 'l' }, h('span', { text: 'رقم الإيصال' }), h('b', { text: '#' + (100000 + Math.floor(Math.random() * 899999)) })),
        h('div', { class: 'l' }, h('span', { text: 'المشترك' }), h('b', { text: acc.name })),
        h('div', { class: 'l' }, h('span', { text: 'اسم المستخدم' }), h('b', { style: { direction: 'ltr' }, text: acc.username })),
        h('div', { class: 'l' }, h('span', { text: 'الباقة' }), h('b', { text: `${p.short} — ${m === 3 ? '3 أشهر' : '1 شهر'}` })),
        h('div', { class: 'l' }, h('span', { text: 'فعال لغاية' }), h('b', { text: fmtDate(exp) })),
        h('div', { class: 'l tot' }, h('span', { text: 'المدفوع' }), h('span', { text: iqd(total) }))));
      fin.disabled = false;
    } });
    const fin = h('button', { class: 'btn dark', text: 'إنهاء المعاملة ✓', disabled: true, onclick: () => S.finish() });
    P.append(h('div', { class: 'st-foot' }, pay, prn, fin), area);
  },

  fault(S, P) {
    const D = S.D, c = S.c;
    P.append(h('div', { class: 'hint', text: 'اسأل الزبون عن المشكلة، وبعدها اختار نوع العطل الصحيح.' }));
    const g = h('div', { class: 'opts2' });
    for (const f of D.FAULTS) {
      g.append(h('button', { class: 'opt2', onclick: (e) => {
        if (!S.asked.fault) { S.sys('اسأل الزبون شنو المشكلة أول!'); return; }
        if (f.id !== c.fault.id) { S.mistake('wrong_data'); S.say('لا، مشكلتي مو هيچ...'); e.currentTarget.style.borderColor = '#e3262f'; return; }
        S.data.fault = f; sfx.good(); S.next();
      } }, h('span', { class: 'e', text: f.icon }), f.name));
    }
    P.append(g);
  },

  priority(S, P) {
    const D = S.D, c = S.c, f = S.data.fault;
    let pr = null, visit = null, time = null;
    P.append(h('div', { class: 'hint', text: `حدد أولوية البلاغ، وهل يحتاج زيارة فني؟ العطل: ${f.name}` }));
    const rules = h('div', { class: 'muted', style: { marginBottom: '8px' } }, ...D.PRIORITIES.map((p) => h('div', {}, h('b', { style: { color: p.color }, text: p.name + ': ' }), p.rule)));
    const prG = h('div', { class: 'opts2' }), vG = h('div', { class: 'seg' }), tG = h('div', { class: 'opts2' });
    const tWrap = h('div', { style: { display: 'none', marginTop: '8px' } }, h('h3', { text: 'وقت الزيارة' }), tG);
    const draw = () => {
      prG.innerHTML = ''; for (const p of D.PRIORITIES) prG.append(h('button', { class: 'opt2' + (pr === p.id ? ' on' : ''), style: { color: p.color }, text: p.name, onclick: () => { sfx.click(); pr = p.id; draw(); } }));
      vG.innerHTML = ''; for (const [v, l] of [[true, 'يحتاج زيارة'], [false, 'بدون زيارة (حل عن بعد)']]) vG.append(h('button', { class: visit === v ? 'on' : '', text: l, onclick: () => { sfx.click(); visit = v; draw(); } }));
      tG.innerHTML = ''; for (const [k, l] of [['morning', '🌅 الصبح'], ['noon', '☀️ الظهر'], ['evening', '🌇 العصر']]) tG.append(h('button', { class: 'opt2' + (time === k ? ' on' : ''), text: l, onclick: () => { sfx.click(); time = k; draw(); } }));
      tWrap.style.display = visit ? '' : 'none';
    };
    P.append(rules, h('h3', { text: 'الأولوية' }), prG, h('h3', { text: 'الزيارة' }), vG, tWrap);
    let errs = {};
    P.append(h('div', { class: 'st-foot' }, h('button', { class: 'btn', text: 'التالي ←', onclick: () => {
      if (!pr || visit === null || (visit && !time)) { S.sys('أكمل كل الخيارات.'); return; }
      if (visit && !S.asked.time) { S.sys('اسأل الزبون عن الوقت المناسب إله.'); return; }
      let bad = false;
      if (pr !== f.priority) { bad = true; if (!errs.p) { errs.p = 1; S.mistake('wrong_data'); } S.sys('الأولوية مو صحيحة، راجع القواعد.'); }
      if (visit !== f.visit) { bad = true; if (!errs.v) { errs.v = 1; S.mistake('wrong_info'); } S.sys(f.visit ? 'هذا العطل يحتاج زيارة فني.' : 'هذا العطل ينحل بدون زيارة.'); }
      if (visit && time !== c.timePref) { bad = true; if (!errs.t) { errs.t = 1; S.mistake('wrong_data'); } S.say('لا، گلتلك وقت غير هذا.'); }
      if (bad) return;
      S.data.priority = pr; S.data.visit = visit; S.data.time = time; sfx.good(); S.next();
    } })));
    draw();
  },

  address(S, P) {
    const D = S.D, c = S.c;
    let ar = null, mh = null, lm = null;
    P.append(h('div', { class: 'hint', text: 'اسأل الزبون عن العنوان وسجله بدقة: المنطقة، المحلة، وأقرب نقطة دالة.' }));
    const sA = h('select', {}, h('option', { value: '', text: '— المنطقة —' }), ...D.AREAS.map((a) => h('option', { value: a.name, text: a.name })));
    const sM = h('select', {}, h('option', { value: '', text: '— المحلة —' }));
    const sL = h('select', {}, h('option', { value: '', text: '— نقطة دالة —' }), ...D.LANDMARKS.map((l) => h('option', { value: l, text: l })));
    sA.onchange = () => { ar = sA.value; sM.innerHTML = ''; sM.append(h('option', { value: '', text: '— المحلة —' })); const a = D.AREAS.find((x) => x.name === ar); if (a) for (const m of a.mahallas) sM.append(h('option', { value: m, text: String(m) })); mh = null; };
    sM.onchange = () => { mh = +sM.value || null; }; sL.onchange = () => { lm = sL.value; };
    const F = (l, el) => h('div', { class: 'field', style: { marginBottom: '8px' } }, h('label', { text: l }), el);
    P.append(F('المنطقة', sA), F('المحلة', sM), F('أقرب نقطة دالة', sL));
    let err = false;
    P.append(h('div', { class: 'st-foot' }, h('button', { class: 'btn', text: 'حفظ العنوان ←', onclick: () => {
      if (!ar || !mh || !lm) { S.sys('أكمل حقول العنوان.'); return; }
      if (!S.asked.addr) { S.sys('اسأل الزبون عن عنوانه أول!'); return; }
      if (ar !== c.area || mh !== c.mahalla || lm !== c.landmark) { if (!err) { err = true; S.mistake('wrong_data'); } S.say('لا، العنوان مو هيچ. ارجع اسمعني زين.'); return; }
      S.data.addr = `${ar} — محلة ${mh} — ${lm}`; S.me(`صار، ${S.data.addr}.`); sfx.good(); S.next();
    } })));
  },

  schedule(S, P) {
    const c = S.c; let time = null;
    P.append(h('div', { class: 'hint', text: 'اختار موعد التنصيب الي يناسب الزبون.' }));
    const g = h('div', { class: 'opts2' });
    const draw = () => { g.innerHTML = ''; for (const [k, l] of [['morning', '🌅 الصبح'], ['noon', '☀️ الظهر'], ['evening', '🌇 العصر']]) g.append(h('button', { class: 'opt2' + (time === k ? ' on' : ''), text: l, onclick: () => { sfx.click(); time = k; draw(); } })); };
    draw(); P.append(g);
    let err = false;
    P.append(h('div', { class: 'st-foot' }, h('button', { class: 'btn', text: 'التالي ←', onclick: () => {
      if (!time) { S.sys('اختار وقت.'); return; }
      if (!S.asked.time) { S.sys('اسأل الزبون شنو الوقت الي يناسبه.'); return; }
      if (time !== c.timePref) { if (!err) { err = true; S.mistake('wrong_data'); } S.say('لا هالوقت ما يناسبني.'); return; }
      S.data.time = time; sfx.good(); S.next();
    } })));
  },

  ticket(S, P) {
    const c = S.c, D = S.D, isM = c.svc === 'maintenance';
    const TIME = { morning: 'الصبح', noon: 'الظهر', evening: 'العصر' };
    const pr = isM && D.PRIORITIES.find((p) => p.id === S.data.priority);
    P.append(h('div', { class: 'hint', text: 'راجع الطلب ويا الزبون وأكده، وبعدها سجله بالنظام.' }));
    P.append(h('div', { class: 'invoice' },
      h('div', { class: 'l' }, h('span', { text: 'المشترك' }), h('b', { text: S.data.acc.name })),
      h('div', { class: 'l' }, h('span', { text: 'نوع الطلب' }), h('b', { text: isM ? 'بلاغ صيانة' : 'تنصيب بموقع جديد' })),
      isM ? h('div', { class: 'l' }, h('span', { text: 'العطل' }), h('b', { text: S.data.fault.icon + ' ' + S.data.fault.name })) : h('div', { class: 'l' }, h('span', { text: 'العنوان' }), h('b', { text: S.data.addr })),
      isM ? h('div', { class: 'l' }, h('span', { text: 'الأولوية' }), h('b', { style: { color: pr.color }, text: pr.name })) : null,
      (!isM || S.data.visit) ? h('div', { class: 'l' }, h('span', { text: 'الموعد' }), h('b', { text: TIME[S.data.time] })) : h('div', { class: 'l' }, h('span', { text: 'الزيارة' }), h('b', { text: 'حل عن بعد' }))));
    let ok = false;
    const cb = h('button', { class: 'btn dark', text: '✔ تأكيد الطلب ويا الزبون', onclick: () => { if (ok) return; ok = true; cb.disabled = true; S.me('هذا طلبك، كلشي صحيح؟'); S.say('إي صحيح، الله يخليك.'); } });
    const area = h('div');
    const sb = h('button', { class: 'btn', text: '📨 تسجيل الطلب', onclick: () => {
      if (!ok) S.mistake('no_confirm');
      sb.disabled = true; cb.disabled = true; sfx.print();
      const no = (isM ? 'MT-' : 'IN-') + (10000 + Math.floor(Math.random() * 89999));
      area.append(h('div', { class: 'invoice receipt', style: { marginTop: '10px', textAlign: 'center' } }, h('b', { text: `تم تسجيل الطلب رقم ${no}` }), h('div', { class: 'muted', text: isM ? 'الفريق الفني راح يتواصل وياك.' : 'فريق التنصيب راح يتصل بيك قبل الموعد.' })));
      S.me(`رقم طلبك ${no}، ونتواصل وياك.`);
      fin.disabled = false;
    } });
    const fin = h('button', { class: 'btn dark', text: 'إنهاء المعاملة ✓', disabled: true, onclick: () => S.finish() });
    P.append(h('div', { class: 'st-foot' }, cb, sb, fin), area);
  },

  newcust(S, P) {
    const D = S.D, c = S.c;
    P.append(h('div', { class: 'hint', text: 'سجل بيانات الزبون الجديد. اسأله عن اسمه ورقمه، وانتبه للأسماء والأرقام المتشابهة!' }));
    const sims = (D.SIMILAR[c.first] || []).slice(0, 2).map((s) => s + ' ' + c.father);
    while (sims.length < 2) sims.push(c.first + ' ' + pick(D.MALE));
    const nameOpts = shuffle([c.name, ...sims]);
    const phoneOpts = shuffle([c.phone, mutatePhone(c.phone), mutatePhone(c.phone)]);
    let nm = null, ph = null;
    const nG = h('div', { class: 'opts2' }), pG = h('div', { class: 'opts2' });
    const draw = () => {
      nG.innerHTML = ''; for (const n of nameOpts) nG.append(h('button', { class: 'opt2' + (nm === n ? ' on' : ''), text: n, onclick: () => { sfx.click(); nm = n; draw(); } }));
      pG.innerHTML = ''; for (const p of phoneOpts) pG.append(h('button', { class: 'opt2' + (ph === p ? ' on' : ''), style: { direction: 'ltr' }, text: spacedPhone(p), onclick: () => { sfx.click(); ph = p; draw(); } }));
    };
    draw();
    P.append(h('h3', { text: 'الاسم الكامل' }), nG, h('h3', { text: 'رقم الهاتف' }), pG);
    const err = {};
    P.append(h('div', { class: 'st-foot' }, h('button', { class: 'btn', text: 'التالي ←', onclick: () => {
      if (!nm || !ph) { S.sys('اختار الاسم والرقم.'); return; }
      if (!S.asked.name || !S.asked.phone) { S.sys('اسأل الزبون عن اسمه ورقمه أول!'); return; }
      let bad = false;
      if (nm !== c.name) { bad = true; if (!err.n) { err.n = 1; S.mistake('wrong_name'); } S.say('اسمي مو هيچ، انتبه!'); }
      if (ph !== c.phone) { bad = true; if (!err.p) { err.p = 1; S.mistake('wrong_phone'); } S.say('الرقم غلط، ارجع شوفه.'); }
      if (bad) return;
      S.data.name = nm; S.data.phone = ph; sfx.good(); S.next();
    } })));
  },

  account(S, P) {
    const c = S.c;
    P.append(h('div', { class: 'hint', text: 'أنشئ اسم المستخدم للمشترك الجديد، وأخذ موافقته على تفاصيل الاشتراك.' }));
    const box = h('div', { class: 'ccard' });
    let made = false, ok = false;
    const mk = h('button', { class: 'btn dark', text: '⚙ توليد اسم المستخدم', onclick: () => {
      if (made) return; made = true; mk.disabled = true; sfx.type();
      S.data.username = c.username; S.data.acc = { username: c.username, name: S.data.name };
      box.append(h('span', { class: 'k', text: 'اسم المستخدم' }), h('span', { class: 'v', text: c.username }), h('span', { class: 'k', text: 'الاسم' }), h('span', { class: 'v ar', text: S.data.name }), h('span', { class: 'k', text: 'العنوان' }), h('span', { class: 'v ar', text: S.data.addr }));
      S.me(`اسم المستخدم مالتك ${c.username}، احتفظ بيه.`);
    } });
    const cb = h('button', { class: 'btn sec', text: '✔ موافقة الزبون', onclick: () => { if (ok) return; ok = true; cb.disabled = true; S.me('توافق على الاشتراك بهالتفاصيل؟'); S.say('إي موافق.'); } });
    P.append(box, h('div', { class: 'st-foot' }, mk, cb, h('button', { class: 'btn', text: 'التالي ←', onclick: () => {
      if (!made) { S.sys('ولّد اسم المستخدم أول.'); return; }
      if (!ok) S.mistake('no_consent');
      const p = pkgById(S.D, S.data.pkg); S.data.total = price(p, S.data.months); S.next();
    } })));
  },
};
STEPS.newcust.title = 'بيانات الزبون الجديد';
export { spacedPhone, pkgById };
