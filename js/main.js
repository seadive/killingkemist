/* =====================================================================
   main.js — boots everything and wires the page together.
   Settings live in js/config.js (window.CONFIG).
   ===================================================================== */
import { createJoint } from './joint.js';
import { initScene2D } from './scene2d.js';
import { runLayout, popRemote } from './layout.js';
import * as sfx from './audio.js';
import * as tv from './tv.js';
import { openWindow } from './windows.js';
import { openTypewriterTap, openHerbPop } from './games.js';
import { loadDiary, openJournal, diary } from './journal.js';
import { initPet } from './pet.js';

const C = window.CONFIG;
const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }
};

/* ---------- device profile ---------- */
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const lite = (coarse && Math.min(screen.width, screen.height) < 820) || (navigator.hardwareConcurrency || 8) <= 4;
document.body.classList.toggle('lite', lite);

/* ---------- state ---------- */
let hits = +store.get('hits', 0);
let theme = store.get('theme', 'mansion');
let paperName = store.get('paper', C.defaultPaper);
if (!C.papers[paperName]) paperName = C.defaultPaper;
let muted = store.get('muted', '0') === '1';
let nowPlaying = '—';

/* =====================================================================
   Wordmark: one span per letter, each floating out of sync, with drips.
   ===================================================================== */
function buildWordmark() {
  const wm = $('wordmark'), text = C.slogan, name = C.nameInSlogan;
  const nameStart = text.indexOf(name);
  [...text].forEach((ch, i) => {
    if (ch === ' ') { const s = document.createElement('span'); s.className = 'sp'; wm.appendChild(s); return; }
    const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch;
    s.style.animationDelay = (-Math.random() * 3).toFixed(2) + 's';
    s.style.animationDuration = (2.6 + Math.random() * 1.6).toFixed(2) + 's';
    s.style.setProperty('--rot', ((Math.random() - .5) * 6).toFixed(1) + 'deg');
    if (nameStart >= 0 && i >= nameStart && i < nameStart + name.length) s.classList.add('name');
    if (Math.random() < .55) {
      const d = document.createElement('span'); d.className = 'drip';
      d.style.left = (20 + Math.random() * 60) + '%';
      d.style.animationDelay = (Math.random() * 5).toFixed(2) + 's';
      d.style.animationDuration = (4 + Math.random() * 4).toFixed(2) + 's';
      s.appendChild(d);
    }
    wm.appendChild(s);
  });
  $('emoticon').textContent = C.emoticon;
}

/* =====================================================================
   HUD: hits, paper swatches, theme, mute
   ===================================================================== */
function buildHUD() {
  $('hits').textContent = hits;
  const sw = $('swatches');
  for (const [name, hex] of Object.entries(C.papers)) {
    const b = document.createElement('button'); b.className = 'sw'; b.title = name + ' paper'; b.setAttribute('aria-label', name + ' paper');
    b.style.background = hex; b.dataset.paper = name;
    b.addEventListener('click', () => { setPaper(name); sfx.blip(600, .05, .15); });
    sw.appendChild(b);
  }
  document.querySelectorAll('#themes button').forEach(b => b.addEventListener('click', () => { setTheme(b.dataset.theme); sfx.blip(350, .06, .15); }));
  $('mute-all').addEventListener('click', () => setMuted(!muted));
  $('rm-mute').addEventListener('click', () => setMuted(!muted));
  $('more-btn').addEventListener('click', openMore);
}
function setPaper(name) {
  paperName = name; store.set('paper', name);
  joint && joint.setPaper(C.papers[name]);
  document.querySelectorAll('.sw').forEach(b => b.classList.toggle('on', b.dataset.paper === name));
}
function setTheme(t) {
  theme = t; store.set('theme', t);
  document.body.classList.remove('theme-mansion', 'theme-lab', 'theme-blackout');
  document.body.classList.add('theme-' + t);
  document.querySelectorAll('#themes button').forEach(b => b.classList.toggle('on', b.dataset.theme === t));
  scene && scene.setTheme(t);
  joint && joint.setTheme(t);
}
function setMuted(m) {
  muted = m; store.set('muted', m ? '1' : '0');
  sfx.setMuted(m); tv.setMuted(m);
  $('mute-all').textContent = m ? '🔇 muted' : '🔊 sound';
  $('mute-all').setAttribute('aria-pressed', String(m));
  $('rm-mute').textContent = m ? '🔈' : '🔇';
}

/* =====================================================================
   Taking a hit
   ===================================================================== */
function takeHit() {
  if (!joint || joint.hitting) return;
  sfx.unlock();
  tv.onHit();   // must run inside the user gesture so the TV can start with sound
  document.body.classList.add('hitting');   // lift the 3D layer above the UI while it's at your lips
  joint.hit({
    onInhale() {
      sfx.inhale(1.3);
      $('vignette').classList.add('hit');
      hits++; store.set('hits', hits); $('hits').textContent = hits;
      pet.feed();
      checkAchievement(hits);
      updateTicker();
    },
    onLower() { $('vignette').classList.remove('hit'); },
    onExhale() { sfx.exhale(2.0); document.body.classList.remove('hitting'); },
    onDone() {}
  });
}

function checkAchievement(n) {
  const text = C.achievements[n];
  if (!text) return;
  const got = JSON.parse(store.get('files', '[]')); if (!got.includes(n)) { got.push(n); store.set('files', JSON.stringify(got)); }
  const t = document.createElement('div'); t.className = 'toast';
  const b = document.createElement('b'); b.textContent = 'FILE OBTAINED';
  const s = document.createElement('span'); s.textContent = `${n} hit${n > 1 ? 's' : ''} · ${text}`;
  t.append(b, s); $('toasts').appendChild(t);
  sfx.chime();
  setTimeout(() => t.remove(), 5200);
  setTimeout(() => phoneText('unknown', `${n} hits?? you're still alive`), 2500);
}

/* =====================================================================
   Character
   ===================================================================== */
function initCharacter() {
  const ch = $('character'), bub = $('char-bubble');
  let t = 0;
  const react = () => {
    sfx.unlock(); sfx.blip(760, .08, .18);
    bub.textContent = C.characterLines[Math.floor(Math.random() * C.characterLines.length)];
    bub.classList.remove('hidden');
    ch.classList.remove('spin'); void ch.offsetWidth; ch.classList.add('spin');
    clearTimeout(t); t = setTimeout(() => bub.classList.add('hidden'), 2400);
  };
  ch.addEventListener('click', react);
  ch.addEventListener('keydown', (e) => { if (e.key === 'Enter') react(); });
}

/* =====================================================================
   Flip phone
   ===================================================================== */
const inbox = [];
function phoneText(from, msg) {
  msg = msg.replace('{hits}', hits).replace('{status}', diary.status.status || 'missing');
  inbox.unshift({ from, msg, at: new Date() });
  if (inbox.length > 20) inbox.pop();
  $('ph-from').textContent = from; $('ph-msg').textContent = msg;
  const p = $('phone'); p.classList.add('unread'); p.classList.remove('buzz'); void p.offsetWidth; p.classList.add('buzz');
  sfx.buzz();
}
function schedulePhone() {
  const [a, b] = C.phoneEverySec;
  setTimeout(() => {
    const [from, msg] = C.phoneTexts[Math.floor(Math.random() * C.phoneTexts.length)];
    phoneText(from, msg); schedulePhone();
  }, (a + Math.random() * (b - a)) * 1000);
}
function openInbox() {
  $('phone').classList.remove('unread');
  openWindow({
    id: 'inbox', title: 'INBOX (' + inbox.length + ')', width: 320, build(body) {
      if (!inbox.length) { body.textContent = 'no messages. yet.'; return; }
      inbox.forEach(m => {
        const p = document.createElement('p');
        const b = document.createElement('b'); b.textContent = m.from + ': ';
        p.append(b, document.createTextNode(m.msg));
        body.appendChild(p);
      });
    }
  });
}

/* =====================================================================
   Desktop icons + their windows
   ===================================================================== */
const ICONS = {
  games: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' shape-rendering='crispEdges'><rect x='1' y='4' width='14' height='9' fill='%23333'/><rect x='2' y='5' width='12' height='7' fill='%23596b4a'/><rect x='3' y='7' width='3' height='1' fill='%23ddd'/><rect x='4' y='6' width='1' height='3' fill='%23ddd'/><rect x='10' y='6' width='2' height='2' fill='%23c33'/><rect x='12' y='8' width='1' height='1' fill='%23cc3'/></svg>`,
  tape: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' shape-rendering='crispEdges'><rect x='1' y='3' width='14' height='10' fill='%23222'/><rect x='2' y='4' width='12' height='5' fill='%23b44'/><rect x='4' y='6' width='2' height='2' fill='%23eee'/><rect x='10' y='6' width='2' height='2' fill='%23eee'/><rect x='4' y='10' width='8' height='2' fill='%23555'/></svg>`,
  txt: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' shape-rendering='crispEdges'><rect x='3' y='1' width='10' height='14' fill='%23e8e0c8'/><rect x='10' y='1' width='3' height='3' fill='%23aaa'/><rect x='4' y='5' width='7' height='1' fill='%23555'/><rect x='4' y='7' width='8' height='1' fill='%23555'/><rect x='4' y='9' width='6' height='1' fill='%23555'/><rect x='4' y='11' width='5' height='1' fill='%238e1414'/></svg>`,
  box: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' shape-rendering='crispEdges'><rect x='1' y='5' width='14' height='9' fill='%235a3a1e'/><rect x='1' y='3' width='14' height='3' fill='%237a4f28'/><rect x='1' y='8' width='14' height='1' fill='%23c9a25a'/><rect x='7' y='7' width='2' height='3' fill='%23e0c060'/></svg>`
};
const svgUrl = (s) => `url("data:image/svg+xml,${s.replace(/</g, '%3C').replace(/>/g, '%3E').replace(/"/g, "'")}")`;

function initIcons() {
  document.querySelector('.ico-games').style.backgroundImage = svgUrl(ICONS.games);
  document.querySelector('.ico-tape').style.backgroundImage = svgUrl(ICONS.tape);
  document.querySelector('.ico-txt').style.backgroundImage = svgUrl(ICONS.txt);
  document.querySelector('.ico-box').style.backgroundImage = svgUrl(ICONS.box);
  document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { sfx.unlock(); sfx.blip(500, .05, .15); openThing(b.dataset.open); }));
}

function openThing(what) {
  if (what === 'games') return openGames();
  if (what === 'playlist') return window.open(C.playlistUrl, '_blank', 'noopener');
  if (what === 'secret') return openWindow({
    id: 'secret', title: 'secret_file.txt — Notepad', width: 360, build(body) {
      body.innerHTML = `<p>day ??. the house keeps changing.</p>
        <p>- the plant has a name. <i>type it</i> and the sky opens.</p>
        <p>- they say if you knock on my name five times, something falls.</p>
        <p>- the remote takes numbers. channel ${Math.floor(Math.random() * 9) + 1} is my favorite.</p>
        <p>- when the lights go out, only the ember shows the way.</p>
        <p>- files appear at 1, 10, 25, 50, 100, 200, 500. collect them.</p>
        <p>- the zombie in the egg gets lonely. feed it.</p>
        <p style="color:#c22a1e">- do NOT open the east wing door.</p>`;
    }
  });
  if (what === 'itembox') return openWindow({
    id: 'itembox', title: 'ITEM BOX', width: 330, build(body) {
      const files = JSON.parse(store.get('files', '[]'));
      body.innerHTML = `<div class="items"><div title="lighter">🔥</div><div title="green herb">🌿</div><div title="green herb">🌿</div><div title="red herb">🍁</div>
        <div title="rolling papers">📜</div><div title="ribbon">🎞️</div><div title="key">🗝️</div><div title="snack">🍪</div></div>
        <p>you can't carry any more. you never could.</p>
        <p>files collected: <b>${files.length}</b> / ${Object.keys(C.achievements).length}</p>
        <p style="color:var(--ink-dim)">[ combine herb + herb ]  → nothing happened. you're just hungry.</p>`;
    }
  });
  if (what === 'journal') return openJournal();
  if (what === 'phone') return openInbox();
  if (what === 'tt') return openTypewriterTap();
  if (what === 'hp') return openHerbPop(scene.drawHerb);
  if (what === 'pet') { pet.poke(); return openWindow({ id: 'petwin', title: 'ZOMBI-GOTCHI', width: 220, build(b) { b.appendChild($('pet-canvas').cloneNode()); b.lastChild.getContext('2d').drawImage($('pet-canvas'), 0, 0); b.append(' it danced for you.'); } }); }
  if (what === 'status') return openWindow({ id: 'statuswin', title: 'away message', width: 300, build(b) { b.innerHTML = $('status').innerHTML; } });
}
function openGames() {
  openWindow({
    id: 'games', title: 'C:\\GAMES', width: 320, build(body, api) {
      body.innerHTML = `<p>pick a disk:</p>`;
      const a = document.createElement('button'); a.className = 'win-btn'; a.textContent = '⌨ Typewriter Tap';
      const b = document.createElement('button'); b.className = 'win-btn'; b.textContent = '🌿 Herb Pop';
      a.onclick = () => { api.close(); openTypewriterTap(); };
      b.onclick = () => { api.close(); openHerbPop(scene.drawHerb); };
      const best = document.createElement('p'); best.style.color = 'var(--ink-dim)';
      best.textContent = `best: typewriter ${store.get('bestTT', 0)} · herbs ${store.get('bestHP', 0)}`;
      body.append(a, b, best);
    }
  });
}
let hiddenEssentials = [];
function openMore() {
  const names = { icons: [['games', 'games.exe'], ['playlist', 'playlist'], ['secret', 'secret_file.txt'], ['itembox', 'item box']],
    journal: [['journal', 'journal']], phone: [['phone', 'phone']], pet: [['pet', 'zombie pet']], status: [['status', 'away message']],
    cassette: [['tt', 'Typewriter Tap']], headphones: [['hp', 'Herb Pop']] };
  openWindow({
    id: 'more', title: 'MORE', width: 300, build(body, api) {
      const list = hiddenEssentials.flatMap(k => names[k] || []);
      if (!list.length) { body.textContent = 'everything is already on screen.'; return; }
      list.forEach(([k, label]) => {
        const b = document.createElement('button'); b.className = 'win-btn'; b.textContent = label;
        b.onclick = () => { api.close(); openThing(k); };
        body.appendChild(b);
      });
    }
  });
}

/* =====================================================================
   Stickers, 88x31 buttons, cassette, headphones
   ===================================================================== */
const STICKERS = {
  herb: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'><rect x='18' y='38' width='24' height='18' rx='3' fill='#7a4a2a' stroke='#2a160a' stroke-width='2'/><g fill='#5fae48' stroke='#1f3a14' stroke-width='2'><ellipse cx='30' cy='18' rx='7' ry='14'/><ellipse cx='18' cy='26' rx='6' ry='12' transform='rotate(-40 18 26)'/><ellipse cx='42' cy='26' rx='6' ry='12' transform='rotate(40 42 26)'/></g></svg>`,
  ribbon: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'><rect x='6' y='16' width='48' height='28' rx='4' fill='#d7c9a3' stroke='#2a2014' stroke-width='2'/><circle cx='20' cy='30' r='9' fill='#1a1a1a'/><circle cx='40' cy='30' r='9' fill='#1a1a1a'/><circle cx='20' cy='30' r='3' fill='#d7c9a3'/><circle cx='40' cy='30' r='3' fill='#d7c9a3'/><rect x='20' y='38' width='20' height='4' fill='#8e1414'/></svg>`,
  key: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'><circle cx='16' cy='30' r='11' fill='none' stroke='#c9a24a' stroke-width='6'/><rect x='26' y='27' width='28' height='6' fill='#c9a24a'/><rect x='44' y='33' width='4' height='8' fill='#c9a24a'/><rect x='50' y='33' width='4' height='6' fill='#c9a24a'/></svg>`,
  camera: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'><rect x='6' y='18' width='48' height='30' rx='4' fill='#2b2b2b' stroke='#000' stroke-width='2'/><rect x='12' y='13' width='12' height='6' fill='#444'/><circle cx='32' cy='33' r='11' fill='#111' stroke='#aaa' stroke-width='3'/><circle cx='32' cy='33' r='4' fill='#4a6a8a'/><rect x='44' y='22' width='6' height='4' fill='#ddd'/></svg>`,
  save: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'><path d='M14 14 H50 V46 H14 L4 30 Z' fill='#e8dcb0' stroke='#3a2a10' stroke-width='2'/><circle cx='13' cy='30' r='3' fill='#3a2a10'/><text x='33' y='35' font-family='monospace' font-size='12' font-weight='bold' text-anchor='middle' fill='#8e1414'>SAVE?</text></svg>`
};
function initDecor() {
  document.querySelectorAll('.sticker').forEach(el => {
    // the inner .wob div wobbles; the outer one is what layout.js positions
    const w = document.createElement('div'); w.className = 'wob';
    w.style.backgroundImage = svgUrl(STICKERS[el.dataset.sticker].replace(/#/g, '%23'));
    w.style.animationDelay = (-Math.random() * 2.6) + 's';
    el.appendChild(w);
    el.setAttribute('aria-hidden', 'true');
  });
  const box = $('buttons88');
  C.buttons88.forEach(b => {
    const d = document.createElement('div'); d.className = 'b88'; d.textContent = b.text;
    d.style.background = `linear-gradient(${b.bg}, #000 160%)`; d.style.color = b.fg;
    box.appendChild(d);
  });
  const go = (el, fn) => { el.addEventListener('click', () => { sfx.unlock(); fn(); }); el.addEventListener('keydown', e => { if (e.key === 'Enter') fn(); }); };
  go($('cassette'), () => openTypewriterTap());
  go($('headphones'), () => openHerbPop(scene.drawHerb));
  go($('journal'), () => openJournal());
  go($('phone'), () => openInbox());
  go($('pet'), () => { pet.poke(); sfx.blip(900, .06, .15, 'square'); });
}

/* =====================================================================
   Ticker (visit counter + now playing)
   ===================================================================== */
const visits = +store.get('visits', 0) + 1; store.set('visits', visits);
function updateTicker() {
  const n = String(C.visitCounterBase + visits).padStart(7, '0');
  const parts = [`<b>☠</b> VISITOR #${n}`, `NOW PLAYING: ${esc(nowPlaying)}`, `HITS: ${hits}`, ...C.tickerLines.map(esc)];
  const html = parts.join(' &nbsp;<b>✦</b>&nbsp; ');
  const tr = $('tk-track');
  tr.innerHTML = html + ' &nbsp;<b>✦</b>&nbsp; ' + html;
  tr.style.setProperty('--tk-dur', Math.max(25, tr.textContent.length * .22) + 's');
}
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* =====================================================================
   Easter eggs: type the secret word, or tap my name 5 times
   ===================================================================== */
function initEggs() {
  let buf = '';
  window.addEventListener('keydown', (e) => {
    if (e.key.length !== 1) return;
    buf = (buf + e.key.toLowerCase()).slice(-20);
    if (buf.endsWith(C.secretWord.toLowerCase())) { buf = ''; egg(); }
  });
  let taps = 0, tapT = 0;
  document.querySelectorAll('#wordmark .name').forEach(s => s.addEventListener('click', () => {
    sfx.unlock(); sfx.blip(300 + taps * 80, .05, .15);
    clearTimeout(tapT); tapT = setTimeout(() => taps = 0, 2500);
    if (++taps >= 5) { taps = 0; egg(); }
  }));
}
function egg() { scene.eggRain(); sfx.chime(); phoneText('???', 'you found it. now everything is falling.'); }

/* =====================================================================
   Cursor + ember trail
   ===================================================================== */
function initCursor() {
  const cur = $('cursor');
  let lastT = 0;
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    cur.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    const now = performance.now();
    if (now - lastT > 24) { lastT = now; scene.emitTrail(e.clientX, e.clientY); }
    // hint that the joint is clickable
    if (joint) $('three').style.cursor = joint.pickAt(e.clientX, e.clientY) ? 'pointer' : '';
  });
}

/* =====================================================================
   Layout
   ===================================================================== */
let charAspect = 2 / 3;
function relayout() {
  if (!joint) return;
  const r = runLayout({ joint, charAspect });
  hiddenEssentials = r.hiddenEssentials;
  const needMore = hiddenEssentials.length > 0;
  if (needMore === $('more-btn').classList.contains('hidden')) {   // HUD size changed: lay out again
    $('more-btn').classList.toggle('hidden', !needMore);
    const r2 = runLayout({ joint, charAspect });
    hiddenEssentials = r2.hiddenEssentials;
  }
}
let resizeT = 0;
function onResize() { clearTimeout(resizeT); resizeT = setTimeout(() => { scene.resize(); relayout(); }, 120); }

/* =====================================================================
   Boot
   ===================================================================== */
let joint = null, scene = null, pet = null;

function boot() {
  buildWordmark();
  buildHUD();
  initCharacter();
  initIcons();
  initDecor();
  initEggs();
  initCursor();
  pet = initPet({ sleepAfter: C.petSleepAfterSec });

  scene = initScene2D({ lite, reduced });
  scene.resize();

  try {
    joint = createJoint($('three'), { lite, reducedMotion: reduced, paper: C.papers[paperName], smokeMax: lite ? C.smokeParticles.phone : C.smokeParticles.desktop });
  } catch (e) {
    console.error('WebGL unavailable', e);
  }
  setTheme(theme); setPaper(paperName); setMuted(muted);

  tv.initTV({ onTitleChange: (t) => { if (t !== nowPlaying) { nowPlaying = t; updateTicker(); } } });
  updateTicker();
  loadDiary().then(() => relayout());
  schedulePhone();
  setTimeout(() => phoneText('unknown', 'are you still in the mansion?'), 9000);

  // remote popup for phones without room
  const showRemote = () => {
    sfx.unlock();
    if (document.body.classList.contains('remote-collapsed')) popRemote(!$('remote').classList.contains('popup'));
    else { const r = $('remote'); r.animate([{ filter: 'brightness(2)' }, { filter: 'none' }], 500); }
  };
  $('crt-remote-btn').addEventListener('click', showRemote);
  $('crt-tapzone').addEventListener('click', showRemote);
  $('rm-close').addEventListener('click', () => popRemote(false));

  // input: tap the joint, or Space
  $('three').addEventListener('pointerdown', (e) => { sfx.unlock(); if (joint && joint.pickAt(e.clientX, e.clientY)) takeHit(); });
  window.addEventListener('keydown', (e) => {
    sfx.unlock();
    if (e.code === 'Space' && !e.target.closest('input, textarea, .win, .journal-win')) { e.preventDefault(); takeHit(); }
  });
  window.addEventListener('pointerdown', () => sfx.unlock(), { once: true });

  // layout now, after fonts, after the character image, and on resize
  const img = $('character').querySelector('img');
  if (C.characterImage && !img.src.endsWith(C.characterImage)) img.src = C.characterImage;
  const fromImg = () => { if (img.naturalWidth) charAspect = img.naturalWidth / img.naturalHeight; relayout(); };
  img.complete ? fromImg() : img.addEventListener('load', fromImg);
  relayout();
  document.fonts && document.fonts.ready.then(relayout);
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  // main loop
  let last = performance.now();
  const root = document.documentElement.style;
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (joint) {
      joint.update(dt);
      if (theme === 'blackout') { const p = joint.getEmberScreen(); root.setProperty('--ex', p.x + 'px'); root.setProperty('--ey', p.y + 'px'); }
    }
    scene.frame(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // handy for testing from the console
  window.__site = { takeHit, relayout, get joint() { return joint; }, egg, openThing };
}

boot();
