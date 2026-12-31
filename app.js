'use strict';
{
/* ================= helpers ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = ms => new Promise(r => setTimeout(r, ms));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const view = $('#view');
const fmt = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

const P = {
  play: 'M8 5v14l11-7z',
  pause: 'M6 5h4v14H6zm8 0h4v14h-4z',
  prev: 'M6 6h2v12H6zm3.5 6 8.5 6V6z',
  skip: 'M6 18l8.5-6L6 6zm10-12v12h2V6z',
  head: 'M12 3a9 9 0 0 0-9 9v7a2 2 0 0 0 2 2h3v-8H5v-1a7 7 0 0 1 14 0v1h-3v8h3a2 2 0 0 0 2-2v-7a9 9 0 0 0-9-9z',
  loop: 'M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z',
  gear: 'M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7 7 0 0 0-1.7-1L15 3h-4l-.4 2.6a7 7 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7 7 0 0 0 1.7 1L11 21h4l.4-2.6a7 7 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z',
  star: 'M12 17.3 18.2 21l-1.6-7L22 9.2l-7.2-.6L12 2 9.2 8.6 2 9.2 7.4 14 5.8 21z',
  down: 'M11 4h2v9.2l3.6-3.6L18 11l-6 6-6-6 1.4-1.4L11 13.2zM5 19h14v2H5z',
  share: 'M12 2 8 6l1.4 1.4L11 5.8V15h2V5.8l1.6 1.6L16 6zM5 10h3v2H6v8h12v-8h-2v-2h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1z',
  dots: 'M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  back: 'M15.4 7.4 14 6l-6 6 6 6 1.4-1.4L10.8 12z',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
function toast(msg, ms = 2600) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.append(t); setTimeout(() => t.remove(), ms);
}

/* ================= state ================= */
const KEY = 'darija.v1';
const DEF = { srs: {}, step: {}, done: {}, ep: {}, native: {}, scene: {}, set: { ar: true, tts: true, qari: 'warsh' }, lastEp: null };
const blank = () => JSON.parse(JSON.stringify(DEF));
let S;
try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { S = blank(); }
S.set = Object.assign({}, DEF.set, S.set);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage full or blocked */ } };
const finished = u => { const d = S.done[u.id] || {}; return !!d.ok || d.quiz >= 70; };  // quiz: progress of the previous version

/* spaced repetition (Leitner boxes, intervals in days) */
const DAY = 864e5, IV = [0, 1, 3, 7, 14, 30, 60, 120];
function seen(k) { if (!S.srs[k]) { S.srs[k] = { b: 0, due: Date.now() + 15 * 6e4 }; save(); } }
function grade(k, ok) {
  const r = S.srs[k] || (S.srs[k] = { b: 0, due: 0 });
  if (ok) { r.b = Math.min(r.b + 1, IV.length - 1); r.due = Date.now() + IV[r.b] * DAY - 2 * 3600e3; }
  else { r.b = Math.max(0, r.b - 2); r.due = Date.now() + 10 * 6e4; }
  save(); updDue();
}
const dueKeys = () => Object.entries(S.srs).filter(([k, r]) => r.due <= Date.now() && KI[k]).sort((a, b) => a[1].due - b[1].due).map(([k]) => k);
function updDue() { const n = C ? dueKeys().length : 0, b = $('#due'); b.hidden = !n; b.textContent = n > 99 ? '99+' : n; }

/* ================= course data ================= */
let C = null; const U = {}, KI = {}, ALL = [];
const lines = u => [...u.items, ...(u.dialogue?.lines || []), ...(u.mission ? [...u.mission.story, ...u.mission.scene.flat().flatMap(v => [v.say, v.ex])] : [])];
fetch('data/course.json').then(r => r.json()).then(d => {
  C = d.units;
  for (const u of C) {
    U[u.id] = u;
    for (const it of u.items) { it.u = u; ALL.push(it); if (it.q) { it.ah = it.a; it.dh = it.d; } }
    for (const l of lines(u)) KI[l.k] = l;
  }
  setQari(); applyVoice(); updDue(); route();
}).catch(() => { view.innerHTML = '<div class="top"><h1>Oups</h1><p>Impossible de charger les leçons. Vérifie ta connexion puis recharge.</p></div>'; });

/* ================= audio ================= */
const A = new Audio(); A.preload = 'auto';
let cur = null, SEQ = 0;
const src = f => /^(https?:|native\/)/.test(f) ? f : 'audio/' + f;
/* a real voice imported from the private pack wins; otherwise the synthetic voice, unless switched off */
function applyVoice() {
  for (const it of Object.values(KI)) {
    if (it.q) continue;
    if (it.tts === undefined) it.tts = it.au;
    it.au = S.native[it.k] || (S.set.tts ? it.tts : null);
  }
}
const nativeN = () => ALL.filter(it => S.native[it.k]).length;
async function importPack(file) {
  const buf = await file.arrayBuffer(), dv = new DataView(buf), td = new TextDecoder();
  if (td.decode(new Uint8Array(buf, 0, 4)) !== 'DZPK') throw new Error('format');
  const hl = dv.getUint32(4, true), head = JSON.parse(td.decode(new Uint8Array(buf, 8, hl))), base = 8 + hl;
  await caches.delete('darija-native');
  const c = await caches.open('darija-native'), map = {};
  for (const { k, f, o, l } of head.clips) {
    const path = 'native/' + f;
    await c.put(new URL(path, location.href).pathname, new Response(buf.slice(base + o, base + o + l), { headers: { 'Content-Type': 'audio/mpeg' } }));
    map[k] = path;
  }
  S.native = map; save(); applyVoice();
  return head.clips.length;
}
/* Quran verses: real reciters streamed from everyayah.com (CORS allowed), cached by the service worker */
const QARI = { warsh: ['warsh/warsh_yassin_al_jazaery_64kbps', 'Warsh — Yassin Al-Jazairi (lecture d’Algérie)'], hafs: ['Alafasy_64kbps', 'Hafs — Mishary Alafasy'] };
const qURL = (q, k = S.set.qari) => `https://everyayah.com/data/${(QARI[k] || QARI.warsh)[0]}/${q}.mp3`;
function setQari() {
  for (const it of ALL) if (it.q) { const w = S.set.qari !== 'hafs'; it.a = (w && it.aw) || it.ah; it.d = (w && it.dw) || it.dh; it.au = qURL(it.q); }
}
function play(file, rate = 1) {
  if (cur) { cur(false); cur = null; }
  if (!file) return Promise.resolve(false);
  E.pause();
  return new Promise(res => {
    cur = res;
    A.src = src(file); A.playbackRate = rate;
    try { A.preservesPitch = true; } catch { /* old browsers */ }
    A.onended = () => { cur = null; res(true); };
    A.onerror = () => { cur = null; res(false); };
    A.play().catch(() => { cur = null; res(false); });
  });
}
function stop() { SEQ++; A.pause(); if (cur) { cur(false); cur = null; } }
/* several lines in a row; stops as soon as something else plays or the screen changes */
async function playAll(ls, el, mark) {
  stop(); const q = SEQ;
  for (let j = 0; j < ls.length; j++) {
    if (q !== SEQ || !el.isConnected) return false;
    mark?.(j); await play(ls[j].au);
    if (q !== SEQ) return false;
    await wait(450);
  }
  return true;
}

/* ================= hands-free player =================
   The lesson is assembled on the phone from the clips themselves, so it uses the real voices of
   the pack. Everything is 24 kHz mono 48 kbit/s mp3: the pieces are glued into one file, which
   keeps playing with the screen off. */
const E = new Audio(); E.preload = 'metadata';
const PL = { id: null, title: '', url: null, queue: null };
const BPS = 6000;  // bytes per second
function frames(buf) {  // drops the ID3 tag and the Xing/Info frame, which would announce a wrong length
  let b = new Uint8Array(buf), i = 0;
  if (b[0] === 73 && b[1] === 68 && b[2] === 51) i = 10 + ((b[6] & 127) << 21 | (b[7] & 127) << 14 | (b[8] & 127) << 7 | b[9] & 127);
  while (i < b.length - 1 && !(b[i] === 255 && (b[i + 1] & 224) === 224)) i++;
  const head = String.fromCharCode(...b.subarray(i, i + 60));
  return b.subarray(/Xing|Info/.test(head) ? i + 144 : i);
}
const clipCache = new Map();
async function clip(f) {
  if (!clipCache.has(f)) clipCache.set(f, fetch(src(f)).then(async r => { if (!r.ok) throw new Error(f); return frames(await r.arrayBuffer()); }));
  try { return await clipCache.get(f); } catch { clipCache.delete(f); return null; }
}
/* French, silence to answer, then the model twice */
function ask(it, twice = true) {
  const d = it.dur || 1.5;
  return [it.af, Math.max(2.5, d * 1.3 + 1), it.au, ...(twice ? [1, it.au, Math.max(1.8, d + .8)] : [1.2])];
}
function lessonTrack(u) {
  const its = u.items.filter(it => it.au), out = [u.intro, 1];
  its.forEach((it, i) => {
    out.push(...ask(it));
    if (i % 5 === 4 && i + 1 < its.length) {  // recall: two recent phrases and an older one
      out.push(u.recall, .6);
      for (const j of [i - 3, i - 8, i - 1]) if (j >= 0) out.push(...ask(its[j], false));
    }
  });
  const dl = (u.dialogue?.lines || []).filter(l => l.au);
  if (dl.length) out.push(.8, u.dlgIntro, .8, ...dl.flatMap(l => [l.au, .7]), .8, u.dlgRepeat, .8, ...dl.flatMap(l => [l.au, Math.max(2, (l.dur || 1.5) + 1)]));
  return [...out, u.outro];
}
async function glue(track) {
  const names = [...new Set(track.filter(x => typeof x === 'string'))], got = {};
  for (let i = 0; i < names.length; i += 8) await Promise.all(names.slice(i, i + 8).map(async f => { got[f] = await clip(f); }));
  const quiet = await clip('silence.mp3');
  if (!quiet || !names.some(f => got[f])) return null;
  const parts = [];
  for (const x of track) {
    if (typeof x === 'string') { if (got[x]) parts.push(got[x]); } else for (let n = Math.round(x * BPS / quiet.length); n > 0; n--) parts.push(quiet);
  }
  return new Blob(parts, { type: 'audio/mpeg' });
}
function media(title) {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title, artist: 'Darija algérien', artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
  const h = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch { /* unsupported action */ } };
  h('play', () => E.play()); h('pause', () => E.pause());
  h('seekbackward', () => skip(-10)); h('seekforward', () => skip(10));
  h('previoustrack', () => near(-1)); h('nexttrack', () => near(1));
}
const skip = s => { E.currentTime = Math.min(E.duration || 0, Math.max(0, E.currentTime + s)); };
const near = d => { const u = C[C.findIndex(x => x.id === PL.id) + d]; if (u) playLesson(u.id, false); };
async function start(id, title, track, at = 0) {
  stop(); PL.id = id; PL.title = title; PL.queue = null;
  E.onended = null; E.src = 'audio/silence.mp3'; E.play().catch(() => {});  // unlocks the player during the tap (iPhone)
  paint('Préparation…');
  const blob = await glue(track);
  if (PL.id !== id) return;
  if (!blob) { PL.id = null; paint(); toast('Audio indisponible sans réseau. Télécharge-le dans Réglages.'); return; }
  if (PL.url) URL.revokeObjectURL(PL.url);
  E.src = PL.url = URL.createObjectURL(blob);
  E.onloadedmetadata = () => { if (at && at < E.duration - 5) E.currentTime = at; };
  E.onended = () => { delete S.ep[id]; save(); if (id === 'review') { PL.id = null; paint(); } else near(1); };
  E.play().catch(() => {});
  media(title); paint();
}
function playLesson(id, resume = true) {
  const u = U[id]; S.lastEp = id; save();
  if (location.hash.startsWith('#listen')) { history.replaceState(null, '', '#listen/' + id); if (PL.id !== id) listen(id); }
  if (u.items.some(it => it.q)) return recite(u);
  return start(id, `Leçon ${u.n} — ${u.title}`, lessonTrack(u), resume ? S.ep[id] || 0 : 0);
}
/* recitation: the reciter's files have another format, so they are played one after the other */
function recite(u) {
  stop(); const q = u.items.filter(it => it.au).flatMap(it => [src(it.af), src(it.au), src(it.au)]);
  PL.id = u.id; PL.title = u.title; PL.queue = q;
  const next = () => { if (PL.queue !== q) return; const f = q.shift(); if (!f) { PL.id = null; return paint(); } E.src = f; E.play().catch(() => {}); };
  E.onloadedmetadata = null; E.onended = next; next(); media(u.title); paint();
}
let lastSave = 0;
E.addEventListener('timeupdate', () => {
  if (!PL.id || PL.queue || !E.src.startsWith('blob:')) return;
  if (Date.now() - lastSave > 4000) { S.ep[PL.id] = E.currentTime; save(); lastSave = Date.now(); }
  const r = $('#seek'); if (r && r.dataset.id === PL.id) { r.max = E.duration || 0; r.value = E.currentTime; $('#tcur').textContent = fmt(E.currentTime); $('#tdur').textContent = fmt(E.duration); }
});
E.addEventListener('play', () => paint()); E.addEventListener('pause', () => paint());
function paint(msg = '') { const b = $('#pp'); if (!b) return; b.innerHTML = ic(E.paused || !PL.id ? 'play' : 'pause'); $('#plmsg').textContent = msg; }

/* ================= router ================= */
window.addEventListener('hashchange', route);
function route() {
  if (!C) return;
  stop();
  const [r, a, b] = (location.hash.slice(1) || 'home').split('/');
  const V = { home, unit: () => lesson(a), go: () => run(a, +b || 0), listen: () => listen(a), review, settings, install };
  const at = V[r] ? r : 'home';
  $$('#nav a').forEach(x => x.classList.toggle('on', x.dataset.r === ({ unit: 'home', go: 'home', settings: '', install: '' }[at] ?? at)));
  document.body.classList.toggle('focus', at === 'go');
  V[at]();
  window.scrollTo(0, 0);
}
const top = (h1, p = '', back = '', kicker = '') => `<div class="top"><div class="wrap">${back ? `<a class="back" href="${back}">${ic('back')} Retour</a>` : ''}${kicker ? `<div class="kicker">${kicker}</div>` : ''}<h1>${h1}</h1>${p ? `<p>${p}</p>` : ''}</div></div>`;
const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const row = (it, j) => `<div class="ph"><button class="round sm" data-l="${j}" aria-label="Écouter" ${it.au ? '' : 'disabled'}>${ic('play')}</button><div class="t"><b>${esc(it.d)}</b>${S.set.ar ? `<div class="ar">${esc(it.a)}</div>` : ''}<span>${esc(it.f)}</span></div></div>`;
const wire = (root, ls) => $$('[data-l]', root).forEach(b => b.onclick = () => { stop(); play(ls[b.dataset.l].au); });

/* ================= home: the lessons ================= */
const LEVEL = { Bases: 'Les bases', A1: 'A1 : survivre', A2: 'A2 : se débrouiller', B1: 'B1 : converser', 'Prière': 'La prière' };
function home() {
  const next = C.find(u => !finished(u)) || C[0], due = dueKeys().length, st = S.step[next.id] || 0;
  let lvl = '';
  view.innerHTML = `<div class="top"><div class="wrap"><a class="gear" href="#settings" aria-label="Réglages">${ic('gear')}</a><h1>Salam !</h1><p>${plural(C.filter(finished).length, 'leçon')} sur ${C.length}</p></div></div><main>
    ${installed() ? '' : '<a class="note" href="#install">Installer l’app sur ton téléphone</a>'}
    <a class="hero" href="#unit/${next.id}"><span>${st ? 'Reprendre' : 'Prochaine leçon'}</span><b>${esc(next.title)}</b><i>${ic('play')}</i></a>
    ${due ? `<a class="btn alt" href="#review">Réviser ${plural(due, 'phrase')} avant de les oublier</a>` : ''}
    ${C.map(u => `${u.level !== lvl ? `<h2>${LEVEL[lvl = u.level] || lvl}</h2>` : ''}<a class="unit ${finished(u) ? 'done' : ''}" href="#unit/${u.id}"><div class="num">${finished(u) ? ic('star') : u.n}</div><div class="t"><b>${esc(u.title)}</b><span>${esc(u.goal)}</span></div></a>`).join('')}
  </main>`;
}

/* ================= a lesson: one path =================
   Listen to the conversation, learn the phrases five by five (hear, repeat, then say them from
   memory), and finally hold the conversation. */
const GROUP = 5;
function stepsOf(u) {
  const out = [], n = Math.max(1, Math.round(u.items.length / GROUP)), size = u.items.length / n;
  if (u.mission || u.dialogue) out.push({ t: 'hear', name: 'Écoute la conversation' });
  for (let g = 0; g < n; g++) out.push({ t: 'learn', from: Math.round(g * size), items: u.items.slice(Math.round(g * size), Math.round((g + 1) * size)) });
  if (u.mission || u.dialogue) out.push({ t: 'talk', name: 'À toi de parler' });
  return out;
}
const stepName = s => s.name || s.items.slice(0, 3).map(it => it.d).join(', ') + '…';
function lesson(id) {
  const u = U[id]; if (!u) return home();
  const st = stepsOf(u), at = Math.min(S.step[id] || 0, st.length), i = at >= st.length ? 0 : at;
  view.innerHTML = top(esc(u.title), esc(u.goal), '#home', `Leçon ${u.n}`) + `<main>
    <a class="btn" href="#go/${id}/${i}">${at >= st.length ? 'Refaire la leçon' : at ? 'Reprendre' : 'Commencer'}</a>
    <ol class="steps2">${st.map((s, j) => `<li class="${j < at ? 'ok' : j === i ? 'now' : ''}"><a href="#go/${id}/${j}">${esc(stepName(s))}</a></li>`).join('')}</ol>
    ${u.tips.length ? `<details><summary>À savoir</summary>${u.tips.map(t => `<p>${esc(t)}</p>`).join('')}</details>` : ''}
    <details><summary>Les ${u.items.length} phrases</summary>${u.items.map(row).join('')}</details>
  </main>`;
  wire(view, u.items);
}
function run(id, i) {
  const u = U[id]; if (!u) return home();
  const st = stepsOf(u), s = st[i]; if (!s) return lesson(id);
  view.innerHTML = `<div class="prog"><a href="#unit/${id}" aria-label="Quitter la leçon">${ic('back')}</a><div class="bar"><i style="width:${i / st.length * 100}%"></i></div></div><main id="pane"></main>`;
  const pane = $('#pane');
  const end = () => {
    S.step[id] = Math.max(S.step[id] || 0, i + 1);
    if (i + 1 < st.length) { save(); location.hash = `#go/${id}/${i + 1}`; return; }
    (S.done[id] ||= {}).ok = Date.now(); save();
    const nx = C[C.indexOf(u) + 1];
    pane.innerHTML = `<div class="done-box">${ic('star')}<h2>Leçon terminée</h2><p>Les phrases reviendront dans « Réviser » juste avant que tu les oublies.</p></div>
      ${nx ? `<a class="btn" href="#unit/${nx.id}">Leçon suivante</a>` : ''}<a class="btn alt" href="#home">Terminer</a>`;
  };
  const part = k => { $('.prog i').style.width = `${(i + k) / st.length * 100}%`; };
  ({ hear, learn, talk }[s.t])(u, pane, end, s, part);
}
const foot = html => `<div class="foot">${html}</div>`;

function hear(u, pane, end) {
  const ls = u.mission ? u.mission.story : u.dialogue.lines, title = (u.mission || u.dialogue).title;
  pane.innerHTML = `<h2>${esc(title)}</h2><p class="mute">Écoute sans lire. Comprendre l’idée suffit, les phrases viennent après.</p>
    <div class="center"><button class="round xl" id="pl" aria-label="Écouter la conversation">${ic('play')}</button><p class="mute" id="ln">&nbsp;</p></div>
    <details id="tx"><summary>Lire le texte</summary>${ls.map(row).join('')}</details>${foot('<button class="btn" id="nx">Continuer</button>')}`;
  wire(pane, ls);
  $('#pl').onclick = () => playAll(ls, pane, j => { $('#ln').textContent = `${j + 1} / ${ls.length}`; });
  $('#nx').onclick = end;
}

function learn(u, pane, end, s, part) {
  const items = s.items.filter(it => it.au), n = items.length;
  if (!n) return end();
  let i = 0;
  const card = () => {
    const it = items[i];
    pane.innerHTML = `<p class="cue">Écoute, puis répète à voix haute</p>${face(it, true)}${foot(`<button class="btn" id="nx">Suivant</button>`)}`;
    sound(it); play(it.au);
    $('#nx').onclick = () => { stop(); seen(it.k); part(++i / n / 2); if (i < n) card(); else again(); };
  };
  const again = () => {  // say them from memory, with two phrases of the previous step mixed in
    const old = shuffle(u.items.slice(Math.max(0, s.from - GROUP), s.from).filter(it => it.au)).slice(0, 2);
    recall(pane, shuffle([...items, ...old]), end, k => part(.5 + k / 2));
  };
  card();
}
const face = (it, open) => `<div class="card"><div class="f">${esc(it.f)}</div>${open ? `<div class="d">${esc(it.d)}</div>${S.set.ar ? `<div class="a ar">${esc(it.a)}</div>` : ''}${it.n ? `<div class="n">${esc(it.n)}</div>` : ''}
  <div class="ctrls"><button class="round" id="pl" aria-label="Réécouter">${ic('play')}</button><button class="round alt" id="sl" aria-label="Écouter lentement">0.7×</button></div>
  ${nativeN() && !it.q && !S.native[it.k] ? '<div class="n">Voix de synthèse</div>' : ''}` : ''}</div>`;
const sound = it => { $('#pl').onclick = () => play(it.au); $('#sl').onclick = () => play(it.au, 0.7); };

/* the only exercise: see the meaning, say it aloud, check. What is missed comes back at the end. */
function recall(pane, items, end, part = () => {}) {
  const todo = items.slice(), missed = new Set(); let ok = 0;
  const next = () => {
    const it = todo.shift(); if (!it) return end(items.length - missed.size);
    pane.innerHTML = `<p class="cue">${it.q ? 'Récite-le' : 'Dis-le en darija, à voix haute'}</p>${face(it, false)}${foot('<button class="btn" id="ck">Vérifier</button>')}`;
    $('#ck').onclick = () => {
      pane.innerHTML = `<p class="cue">Tu l’avais ?</p>${face(it, true)}${foot('<button class="btn alt" id="no">Pas encore</button><button class="btn" id="yes">Oui</button>')}`;
      sound(it); play(it.au);
      const mark = good => {
        stop(); if (!missed.has(it.k)) grade(it.k, good);  // only the first try counts
        if (good) part(++ok / items.length); else { missed.add(it.k); todo.splice(Math.min(3, todo.length), 0, it); }
        next();
      };
      $('#no').onclick = () => mark(false); $('#yes').onclick = () => mark(true);
    };
  };
  next();
}

/* the conversation: the other person speaks, you answer, then you hear one possible answer */
function turnsOf(u) {
  const out = []; let say = [];  // you are always Amine, speaker A
  if (u.mission) {
    const last = S.scene[u.id] || [], picks = u.mission.scene.map((v, j) => pick(v.map((_, x) => x).filter(x => v.length < 2 || x !== last[j])));
    S.scene[u.id] = picks; save();
    return { who: u.mission.who[0], turns: u.mission.scene.map((v, j) => ({ say: [v[picks[j]].say], hint: v[picks[j]].hint, ex: v[picks[j]].ex })), tail: [] };
  }
  for (const l of u.dialogue.lines) if (l.s === 'A') { out.push({ say, hint: `« ${l.f} »`, ex: l }); say = []; } else say.push(l);
  return { who: u.dialogue.who.B[0], turns: out, tail: say };
}
function talk(u, pane, end, s, part) {
  const { who, turns, tail } = turnsOf(u); let i = 0;
  const turn = () => {
    const t = turns[i];
    if (!t) { part(1); return tail.length ? playAll(tail, pane).then(() => pane.isConnected && end()) : end(); }
    pane.innerHTML = `${t.say.length ? `<div class="bub"><div class="who">${esc(who)}</div><div id="say"><button class="btn alt" id="rd">Lire ce qui est dit</button></div><button class="round sm" id="pl" aria-label="Réécouter">${ic('play')}</button></div>` : ''}
      <div class="bub me"><div class="who">À toi, à voix haute</div><p class="f">${esc(t.hint)}</p><div id="ex"></div></div>${foot('<button class="btn" id="ck">Vérifier</button>')}`;
    if (t.say.length) {
      $('#pl').onclick = () => playAll(t.say, pane);
      $('#rd').onclick = () => { $('#say').innerHTML = t.say.map(l => `<b>${esc(l.d)}</b>${S.set.ar ? `<div class="ar">${esc(l.a)}</div>` : ''}<span class="mute">${esc(l.f)}</span>`).join(''); };
      playAll(t.say, pane);
    }
    $('#ck').onclick = () => {
      $('#ex').innerHTML = row(t.ex, 0); wire($('#ex'), [t.ex]); stop(); play(t.ex.au);
      $('.foot').innerHTML = '<button class="btn" id="nx">Continuer</button>';
      $('#nx').onclick = () => { stop(); part(++i / turns.length); turn(); };
    };
  };
  turn();
}

/* ================= review ================= */
function review() {
  const due = dueKeys().map(k => KI[k]).filter(it => it.au && it.u), known = ALL.filter(it => S.srs[it.k] && it.au);
  view.innerHTML = top('Réviser', due.length ? `${plural(due.length, 'phrase')} à revoir aujourd’hui` : 'Rien d’urgent aujourd’hui') + '<main id="pane"></main>';
  const pane = $('#pane');
  if (!known.length) { pane.innerHTML = '<p>Les phrases que tu apprends arrivent ici, juste avant que tu les oublies.</p><a class="btn" href="#home">Voir les leçons</a>'; return; }
  const set = due.length ? due.slice(0, 15) : shuffle(known.slice()).slice(0, 10);
  pane.innerHTML = `<button class="btn" id="go">${due.length ? `Réviser ${plural(set.length, 'phrase')}` : 'Réviser quand même'}</button>`;
  $('#go').onclick = () => recall(pane, set, good => {
    updDue();
    pane.innerHTML = `<div class="done-box"><h2>${good} sur ${set.length} du premier coup</h2></div>${dueKeys().length ? '<button class="btn" id="mo">Continuer</button>' : ''}<a class="btn alt" href="#home">Terminer</a>`;
    if ($('#mo')) $('#mo').onclick = review;
  });
}

/* ================= hands-free ================= */
function listen(id) {
  const u = U[id] || U[PL.id] || U[S.lastEp] || C.find(x => !finished(x)) || C[0], known = ALL.filter(it => S.srs[it.k] && it.au && !it.q);
  const rev = PL.id === 'review' && !id, verses = u.items.some(it => it.q);
  view.innerHTML = top('Écouteurs', 'Tu entends le français, tu réponds pendant le silence, puis tu entends la réponse. Marche écran éteint.') + `<main>
    <div class="player"><div class="mute small">${rev ? '' : `Leçon ${u.n}`}</div><h3>${esc(rev ? PL.title : u.title)}</h3><div class="small mute" id="plmsg"></div>
      ${verses && !rev ? '' : `<input type="range" id="seek" data-id="${rev ? 'review' : u.id}" min="0" max="${E.duration || 600}" value="${PL.id === u.id ? E.currentTime : S.ep[u.id] || 0}" aria-label="Position"><div class="tm"><span id="tcur">${fmt(PL.id === u.id ? E.currentTime : S.ep[u.id] || 0)}</span><span id="tdur"></span></div>`}
      <div class="ctrls"><button class="round alt sm" id="rw" aria-label="Reculer de 10 secondes">-10</button><button class="round" id="pp" aria-label="Lecture ou pause"></button><button class="round alt sm" id="fw" aria-label="Avancer de 10 secondes">+10</button></div></div>
    ${known.length ? `<button class="btn alt" id="hf">Réviser ${Math.min(25, known.length)} phrases apprises</button>` : ''}
    ${C.map(x => `<button class="unit" data-e="${x.id}"><div class="num">${x.n}</div><div class="t"><b>${esc(x.title)}</b>${S.ep[x.id] ? `<span>en cours, ${fmt(S.ep[x.id])}</span>` : ''}</div></button>`).join('')}
  </main>`;
  const here = () => PL.id && (rev ? PL.id === 'review' : PL.id === u.id);
  $('#pp').onclick = () => { if (!here()) return playLesson(u.id); if (E.paused) E.play(); else E.pause(); };
  $('#rw').onclick = () => here() && skip(-10); $('#fw').onclick = () => here() && skip(10);
  const sk = $('#seek'); if (sk) sk.oninput = () => { if (here()) E.currentTime = +sk.value; };
  $$('[data-e]').forEach(b => b.onclick = () => { playLesson(b.dataset.e); window.scrollTo(0, 0); });
  if ($('#hf')) $('#hf').onclick = () => {
    const d = dueKeys().map(k => KI[k]).filter(it => known.includes(it)), its = [...d, ...shuffle(known.filter(it => !d.includes(it)))].slice(0, 25);
    start('review', 'Révision', its.flatMap(it => ask(it))); history.replaceState(null, '', '#listen'); listen(); window.scrollTo(0, 0);
  };
  paint();
}

/* ================= install ================= */
let DEFER = null;
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); DEFER = e; if (['', '#home', '#install'].includes(location.hash)) route(); });
window.addEventListener('appinstalled', () => { DEFER = null; route(); });
function install() {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const inApp = /FBAN|FBAV|Instagram|Snapchat|Line\/|LinkedInApp|TikTok|musical_ly|GSA\/|; wv\)/.test(ua);
  const samsung = /SamsungBrowser/.test(ua), firefox = /Firefox|FxiOS/.test(ua), iosOther = ios && /CriOS|EdgiOS|FxiOS|OPiOS/.test(ua);
  const url = location.origin + location.pathname;
  const steps = a => `<ol class="steps">${a.map(s => `<li>${s}</li>`).join('')}</ol>`;
  let h;
  if (installed()) h = `<div class="card"><b>C’est bon, l’app est installée.</b><p>Tu l’utilises déjà depuis l’écran d’accueil.</p></div>`;
  else if (inApp) h = `<div class="card"><b>Tu es dans le navigateur d’une autre app</b> (Gmail, Messenger, Instagram…). Il ne permet pas d’installer.</div>
    ${steps([`Copie le lien : <button class="btn sm" id="cp">Copier le lien</button>`, ios ? 'Ouvre <b>Safari</b> et colle le lien dans la barre d’adresse.' : 'Ouvre <b>Chrome</b> et colle le lien dans la barre d’adresse.', 'Reviens sur cette page « Installer l’app ».'])}`;
  else if (DEFER) h = `<p>Ton téléphone propose l’installation directe :</p><button class="btn" id="go">${ic('down')} Installer l’app</button><p class="mute">Puis « Installer » dans la fenêtre qui s’ouvre. L’icône « Darija » apparaît sur ton écran d’accueil.</p>`;
  else if (ios) h = steps([
      iosOther ? `Touche le bouton Partager ${ic('share')} (en haut à droite, à côté de la barre d’adresse).` : `Touche le bouton <b>•••</b> en bas à droite, à côté de la barre d’adresse, puis <b>Partager</b> ${ic('share')}. Sur un iOS plus ancien, le bouton Partager ${ic('share')} est directement en bas au milieu. Si tu ne vois pas les barres, touche le bas de l’écran.`,
      'Fais défiler la liste vers le bas et choisis <b>« Sur l’écran d’accueil »</b>. Si tu ne le vois pas : « Modifier les actions » tout en bas, puis ajoute-le.',
      'Si l’option <b>« Ouvrir en tant qu’app web »</b> s’affiche, laisse-la activée. Puis touche <b>« Ajouter »</b> en haut à droite.',
      'Ouvre l’app depuis l’icône « Darija » sur ton écran d’accueil (pas depuis Safari).']) + (iosOther ? '<p class="mute">Si le bouton n’y est pas, ouvre ce lien dans Safari : ça marche toujours.</p>' : '');
  else if (samsung) h = steps([`Touche le menu ☰ en bas à droite.`, 'Choisis <b>« Ajouter page à »</b>, puis <b>« Écran d’accueil »</b>.', 'Ouvre l’app depuis l’icône « Darija ».']);
  else if (firefox) h = steps([`Touche le menu ${ic('dots')}.`, 'Choisis <b>« Installer »</b> ou <b>« Ajouter à l’écran d’accueil »</b>.', 'Ouvre l’app depuis l’icône « Darija ».']);
  else h = steps([`Dans Chrome, touche le menu ${ic('dots')} en haut à droite.`, 'Choisis <b>« Ajouter à l’écran d’accueil »</b>, puis <b>« Installer »</b> (sur certains téléphones : « Installer l’application »).', 'Confirme. L’icône « Darija » apparaît sur ton écran d’accueil (parfois au bout de quelques secondes).', 'Ouvre l’app depuis cette icône.'])
      + '<p class="mute">Si le menu ne propose rien : mets Chrome à jour, recharge la page, et vérifie que tu n’es pas en navigation privée.</p>';
  view.innerHTML = top('Installer l’app', 'Une icône sur ton écran d’accueil, plein écran, et ça marche sans réseau.', '#settings') + `<main class="install">${h}
    <div class="tip"><b>Après l’installation</b><br>Va dans Réglages → « Tout télécharger » (en Wi-Fi) pour tout avoir hors-ligne.</div></main>`;
  $('#go')?.addEventListener('click', async () => { DEFER.prompt(); const r = await DEFER.userChoice; DEFER = null; if (r.outcome !== 'accepted') install(); });
  $('#cp')?.addEventListener('click', async e => { try { await navigator.clipboard.writeText(url); e.target.textContent = 'Lien copié ✓'; } catch { prompt('Copie ce lien :', url); } });
}

/* ================= settings ================= */
function settings() {
  const n = nativeN(), all = ALL.filter(it => !it.q).length;
  view.innerHTML = top('Réglages', '', '#home') + `<main>
    <h2>Voix</h2>
    <p class="mute">${n ? `${n} phrases sur ${all} avec la voix d’un vrai Algérien.` : 'L’app utilise la voix de synthèse. Importe le pack de voix pour entendre de vrais Algériens.'}</p>
    <label class="btn alt" for="pk">Importer le pack de voix</label><input type="file" id="pk" hidden>
    <p id="pks" class="small mute"></p>
    ${n ? `<label class="set">Voix de synthèse quand il n’y a pas de vraie voix <input type="checkbox" id="tts" ${S.set.tts ? 'checked' : ''}></label>` : ''}
    <label class="set">Écriture arabe <input type="checkbox" id="ar" ${S.set.ar ? 'checked' : ''}></label>
    <label class="set">Récitation du Coran <select id="qari">${Object.entries(QARI).map(([k, [, t]]) => `<option value="${k}" ${S.set.qari === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <h2>Hors-ligne</h2>
    <button class="btn" id="dl">Tout télécharger</button><p id="dls" class="small mute"></p>
    ${installed() ? '' : '<a class="btn alt" href="#install">Installer l’app</a>'}
    <h2>Progression</h2>
    <button class="btn alt" id="cp">Copier ma progression</button>
    <details><summary>Restaurer ou effacer</summary><textarea id="imp" placeholder="Colle ici une progression copiée" aria-label="Progression à restaurer"></textarea>
      <button class="btn alt" id="im">Restaurer</button><button class="btn red" id="rs">Tout effacer</button></details>
    <p class="small mute">Voix de synthèse : Microsoft. Coran : everyayah.com.</p></main>`;
  $('#ar').onchange = e => { S.set.ar = e.target.checked; save(); };
  if ($('#tts')) $('#tts').onchange = e => { S.set.tts = e.target.checked; save(); applyVoice(); };
  $('#qari').onchange = e => { S.set.qari = e.target.value; save(); setQari(); };
  $('#pk').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    $('#pks').textContent = 'Import en cours…';
    try { await importPack(f); settings(); toast(`${nativeN()} phrases avec une vraie voix.`); }
    catch { $('#pks').textContent = 'Ce fichier n’est pas un pack de voix.'; }
  };
  $('#dl').onclick = downloadAll; cacheStatus();
  $('#cp').onclick = () => navigator.clipboard.writeText(JSON.stringify(S)).then(() => toast('Progression copiée.'), () => toast('Copie impossible.'));
  $('#im').onclick = () => {
    try { const d = JSON.parse($('#imp').value); if (!d.srs) throw 0; S = Object.assign(blank(), d, { native: S.native }); S.set = Object.assign({}, DEF.set, S.set); save(); applyVoice(); updDue(); toast('Progression restaurée.'); }
    catch { toast('Ce texte n’est pas une progression valide.'); }
  };
  let armed = false;
  $('#rs').onclick = e => {
    if (!armed) { armed = true; e.target.textContent = 'Appuie encore pour confirmer'; return; }
    S = Object.assign(blank(), { native: S.native, set: S.set }); save(); updDue(); toast('Progression effacée.'); location.hash = '#home';
  };
}
async function cacheStatus() {
  const el = $('#dls'); if (!el || !('caches' in window)) return;
  try {
    const files = await (await fetch('data/media.json')).json();
    const c = await caches.open('darija-media'), on = new Set((await c.keys()).map(r => new URL(r.url).pathname.split('/').slice(-2).join('/')));
    const have = files.filter(f => on.has(f)).length;
    el.textContent = `${Math.min(have, files.length)} / ${files.length} fichiers audio sur le téléphone.`;
  } catch { /* offline: leave blank */ }
}
async function downloadAll() {
  if (!('caches' in window)) return toast('Ton navigateur ne permet pas le hors-ligne.');
  const b = $('#dl'), el = $('#dls'); b.disabled = true;
  try {
    const files = (await (await fetch('data/media.json')).json()).concat(ALL.filter(it => it.q).map(it => qURL(it.q)));
    const c = await caches.open('darija-media');
    const have = new Set((await c.keys()).map(r => new URL(r.url).pathname.split('/').slice(-2).join('/')));
    const todo = files.filter(f => !have.has(f.split('/').slice(-2).join('/')));
    let n = files.length - todo.length;
    for (let i = 0; i < todo.length; i += 8) {
      await Promise.all(todo.slice(i, i + 8).map(async f => { try { const r = await fetch(f); if (r.ok) await c.put(f, r); } catch { /* retry next time */ } }));
      n = Math.min(files.length, n + 8); if (el) el.textContent = `Téléchargement : ${n} / ${files.length}…`;
    }
    const want = new Set(files.map(f => f.split('/').slice(-2).join('/')));  // free the space of clips the course no longer uses
    for (const r of await c.keys()) { const p = new URL(r.url).pathname; if (/\/(audio|episodes)\/[^/]+$/.test(p) && !want.has(p.split('/').slice(-2).join('/'))) await c.delete(r); }
    toast('Tout l’audio est sur ton téléphone.'); cacheStatus();
  } catch { toast('Téléchargement interrompu. Réessaie avec du réseau.'); }
  b.disabled = false;
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
