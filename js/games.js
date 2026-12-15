/* =====================================================================
   games.js — two minigames in old-PC windows. Both save best scores.
   The TV is muted (ducked) while a game window is open.

   Typewriter Tap: notes slide down 4 lanes (D F J K, or tap a lane);
                   hit them on the line, on the beat. Combo multiplies.
   Herb Pop:       20 seconds. Pop green herbs (+10), red herbs are a
                   bonus (+30), rotten herbs cost you (-15).
   ===================================================================== */
import { openWindow } from './windows.js';
import * as sfx from './audio.js';
import * as tv from './tv.js';

const best = (k) => +(localStorage.getItem(k) || 0);
const saveBest = (k, v) => { if (v > best(k)) { localStorage.setItem(k, v); return true; } return false; };
let gamesOpen = 0;
function duckOpen() { if (gamesOpen++ === 0) tv.duck(true); }
function duckClose() { if (--gamesOpen <= 0) { gamesOpen = 0; tv.duck(false); } }

/** Shared canvas setup sized to the window body, with DPR scaling. */
function makeCanvas(body, aspect = 1.15) {
  const c = document.createElement('canvas'); c.className = 'game-canvas';
  body.appendChild(c);
  const w = body.clientWidth - 24 || 320, h = Math.min(Math.round(w * aspect), window.innerHeight - 170);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = w * dpr; c.height = h * dpr; c.style.height = h + 'px';
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  return { c, g, w, h };
}

/* =====================================================================
   TYPEWRITER TAP
   ===================================================================== */
export function openTypewriterTap() {
  let c, g, w, h, raf = 0, notes = [], t0 = 0, score = 0, combo = 0, maxCombo = 0, running = false, lastBeat = -1, flashes = [0, 0, 0, 0], judge = null;
  const KEYS = ['d', 'f', 'j', 'k'], BPM = 100, BEAT = 60 / BPM, TRAVEL = 1.6, LEAD = 4 * BEAT, LEN = 36;
  openWindow({
    id: 'tt', title: 'TYPEWRITER_TAP.EXE', width: 380,
    onClose: () => { stop(); duckClose(); },
    build(body) {
      duckOpen();
      body.innerHTML = `<div class="game-bar"><span>SCORE <b id="tt-score">0</b></span><span>COMBO <b id="tt-combo">0</b></span><span>BEST <b>${best('bestTT')}</b></span></div>`;
      ({ c, g, w, h } = makeCanvas(body));
      const btn = document.createElement('button'); btn.className = 'win-btn'; btn.textContent = '▶ START (D F J K)';
      body.appendChild(btn);
      btn.addEventListener('click', () => { btn.textContent = '↻ RESTART'; start(); });
      c.addEventListener('pointerdown', (e) => { const r = c.getBoundingClientRect(); press(Math.floor((e.clientX - r.left) / r.width * 4)); });
      drawIdle();
    }
  });

  function onKey(e) { const i = KEYS.indexOf(e.key.toLowerCase()); if (i >= 0 && running) { e.preventDefault(); e.stopPropagation(); press(i); } }
  window.addEventListener('keydown', onKey, true);

  function start() {
    notes = []; score = 0; combo = 0; maxCombo = 0; lastBeat = -1; judge = null;
    // a pattern: mostly on the beat, some off-beats, a few doubles
    for (let b = 0; b < LEN; b++) {
      const t = LEAD + b * BEAT;
      notes.push({ t, lane: (b * 7 + (b >> 2)) % 4, hit: false, miss: false });
      if (b % 4 === 3) notes.push({ t: t + BEAT / 2, lane: (b + 2) % 4, hit: false, miss: false });
      if (b % 8 === 6) notes.push({ t, lane: (b + 1) % 4, hit: false, miss: false });
    }
    running = true; t0 = performance.now() / 1000;
    cancelAnimationFrame(raf); loop();
  }
  function stop() { running = false; cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey, true); }
  function now() { return performance.now() / 1000 - t0; }
  function lineY() { return h - 56; }

  function press(lane) {
    if (!running || lane < 0 || lane > 3) return;
    flashes[lane] = 1; sfx.clack(.35);
    const t = now();
    let bestN = null, bd = 1;
    for (const n of notes) if (!n.hit && !n.miss && n.lane === lane) { const d = Math.abs(n.t - t); if (d < bd) { bd = d; bestN = n; } }
    if (bestN && bd < .16) {
      bestN.hit = true; combo++; maxCombo = Math.max(maxCombo, combo);
      const base = bd < .06 ? 300 : 100; judge = { text: bd < .06 ? 'PERFECT' : 'GOOD', t };
      score += Math.round(base * (1 + Math.min(combo, 50) * .04));
    } else { combo = 0; judge = { text: 'MISS', t }; }
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    const t = now();
    // metronome thump each beat (count-in included)
    const beat = Math.floor(t / BEAT);
    if (beat !== lastBeat && beat >= 0 && t < LEAD + LEN * BEAT + .5) { lastBeat = beat; sfx.thump(beat % 4 === 0 ? .4 : .22); }
    for (const n of notes) if (!n.hit && !n.miss && t - n.t > .16) { n.miss = true; combo = 0; judge = { text: 'MISS', t }; }
    draw(t);
    document.getElementById('tt-score').textContent = score;
    document.getElementById('tt-combo').textContent = combo;
    if (t > LEAD + LEN * BEAT + 1.2) {
      running = false; cancelAnimationFrame(raf);
      const nb = saveBest('bestTT', score);
      draw(t, `${nb ? 'NEW BEST! ' : ''}${score} pts · max combo ${maxCombo}`);
    }
  }

  function drawIdle() { draw(-10, 'hit the keys when the\nnotes reach the line'); }
  function draw(t, msg) {
    g.fillStyle = '#121410'; g.fillRect(0, 0, w, h);
    const lw = w / 4;
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? '#181b15' : '#1c2019'; g.fillRect(i * lw, 0, lw, h);
      if (flashes[i] > 0) { g.fillStyle = `rgba(255,170,80,${flashes[i] * .25})`; g.fillRect(i * lw, 0, lw, h); flashes[i] = Math.max(0, flashes[i] - .08); }
      // typewriter key at the bottom
      g.fillStyle = '#2c2a24'; g.beginPath(); g.arc(i * lw + lw / 2, h - 22, 16, 0, 6.3); g.fill();
      g.strokeStyle = '#b8a77a'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#e8dcc0'; g.font = '18px "Special Elite", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(KEYS[i].toUpperCase(), i * lw + lw / 2, h - 21);
    }
    // the hit line (ink ribbon)
    g.fillStyle = '#8e1414'; g.fillRect(0, lineY() - 2, w, 4);
    // notes: little paper slips with a letter
    for (const n of notes) {
      if (n.hit) continue;
      const y = lineY() - (n.t - t) / TRAVEL * lineY();
      if (y < -20 || y > h) continue;
      g.fillStyle = n.miss ? '#5a3030' : '#e9e1c8';
      g.fillRect(n.lane * lw + 8, y - 9, lw - 16, 18);
      g.fillStyle = '#1b160d'; g.font = '14px "Special Elite", monospace';
      g.fillText('▮', n.lane * lw + lw / 2, y + 1);
    }
    if (judge && t - judge.t < .5) {
      g.fillStyle = judge.text === 'MISS' ? '#c22a1e' : '#ffb15a'; g.font = '28px VT323, monospace';
      g.fillText(judge.text, w / 2, h * .35);
    }
    if (msg) {
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, h * .4, w, 70);
      g.fillStyle = '#e8dcc0'; g.font = '20px VT323, monospace';
      msg.split('\n').forEach((l, i) => g.fillText(l, w / 2, h * .4 + 24 + i * 22));
    }
  }
}

/* =====================================================================
   HERB POP
   ===================================================================== */
export function openHerbPop(drawHerb) {
  let c, g, w, h, raf = 0, herbs = [], bits = [], score = 0, end = 0, running = false, last = 0, spawnT = 0;
  openWindow({
    id: 'hp', title: 'HERB_POP.EXE', width: 380,
    onClose: () => { running = false; cancelAnimationFrame(raf); duckClose(); },
    build(body) {
      duckOpen();
      body.innerHTML = `<div class="game-bar"><span>SCORE <b id="hp-score">0</b></span><span>TIME <b id="hp-time">20</b></span><span>BEST <b>${best('bestHP')}</b></span></div>`;
      ({ c, g, w, h } = makeCanvas(body));
      const btn = document.createElement('button'); btn.className = 'win-btn'; btn.textContent = '▶ START';
      body.appendChild(btn);
      btn.addEventListener('click', () => { btn.textContent = '↻ AGAIN'; start(); });
      c.addEventListener('pointerdown', tap);
      draw('green +10 · red +30 · rotten −15');
    }
  });

  function start() { herbs = []; bits = []; score = 0; end = performance.now() + 20000; running = true; last = performance.now(); cancelAnimationFrame(raf); loop(); }
  function spawn() {
    const r = Math.random(), kind = r < .14 ? 'red' : r < .34 ? 'rotten' : 'green';
    herbs.push({ x: 20 + Math.random() * (w - 40), y: h + 20, vy: -(40 + Math.random() * 50), ph: Math.random() * 6, sz: 22 + Math.random() * 10, kind });
  }
  function tap(e) {
    if (!running) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) * w / r.width, y = (e.clientY - r.top) * h / r.height;
    for (let i = herbs.length - 1; i >= 0; i--) {
      const hb = herbs[i];
      if (Math.hypot(hb.x - x, hb.y - y) < hb.sz + 8) {
        const pts = hb.kind === 'red' ? 30 : hb.kind === 'rotten' ? -15 : 10;
        score = Math.max(0, score + pts); sfx.pop(pts > 0);
        for (let k = 0; k < 10; k++) bits.push({ x: hb.x, y: hb.y, vx: (Math.random() - .5) * 200, vy: (Math.random() - .5) * 200, life: .5, c: hb.kind === 'red' ? '#c23a2a' : hb.kind === 'rotten' ? '#6b5a3a' : '#6fb35a', txt: k === 0 ? (pts > 0 ? '+' : '') + pts : null });
        herbs.splice(i, 1); return;
      }
    }
  }
  function loop() {
    raf = requestAnimationFrame(loop);
    const t = performance.now(), dt = Math.min(.05, (t - last) / 1000); last = t;
    spawnT -= dt; if (spawnT < 0) { spawn(); spawnT = .32 + Math.random() * .3; }
    for (const hb of herbs) { hb.ph += dt * 2; hb.y += hb.vy * dt; hb.x += Math.sin(hb.ph) * 30 * dt; }
    herbs = herbs.filter(hb => hb.y > -40);
    for (const b of bits) { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 300 * dt; }
    bits = bits.filter(b => b.life > 0);
    const left = Math.max(0, (end - t) / 1000);
    document.getElementById('hp-time').textContent = left.toFixed(1);
    document.getElementById('hp-score').textContent = score;
    if (left <= 0) {
      running = false; cancelAnimationFrame(raf);
      const nb = saveBest('bestHP', score); draw(`${nb ? 'NEW BEST! ' : ''}${score} pts`);
      return;
    }
    draw();
  }
  function draw(msg) {
    g.fillStyle = '#10140c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(80,110,60,.15)'; for (let y = 0; y < h; y += 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (const hb of herbs) {
      g.save(); g.translate(hb.x, hb.y); g.rotate(Math.sin(hb.ph) * .3);
      // pot-less floating herb, in a faint bubble
      g.strokeStyle = 'rgba(200,230,180,.25)'; g.beginPath(); g.arc(0, 0, hb.sz, 0, 6.3); g.stroke();
      drawHerb(g, 0, 4, hb.sz * .9, hb.kind === 'red' ? '#c23a2a' : hb.kind === 'rotten' ? '#5e5236' : '#5fae48');
      if (hb.kind === 'rotten') { g.fillStyle = '#222'; for (let k = 0; k < 3; k++) g.fillRect(Math.sin(hb.ph * 5 + k) * hb.sz * .8, -hb.sz * .7 + k * 5, 2, 2); }
      g.restore();
    }
    for (const b of bits) {
      g.globalAlpha = b.life * 2; g.fillStyle = b.c; g.fillRect(b.x, b.y, 3, 3);
      if (b.txt) { g.fillStyle = '#e8dcc0'; g.font = '20px VT323, monospace'; g.textAlign = 'center'; g.fillText(b.txt, b.x, b.y - 10); }
    }
    g.globalAlpha = 1;
    if (msg) {
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, h * .42, w, 50);
      g.fillStyle = '#e8dcc0'; g.font = '20px VT323, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(msg, w / 2, h * .42 + 25);
    }
  }
}
