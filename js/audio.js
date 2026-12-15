/* =====================================================================
   audio.js — every sound is synthesized with WebAudio (no files).
   Inhale/exhale are soft filtered noise: lowpassed, no crackle, no highs.
   The context is created on load and resumed on the first tap/keypress.
   ===================================================================== */
const C = window.CONFIG;

let ctx = null, master, fxBus, ambBus, noiseBuf, brownBuf;
let muted = false;

/** Create the graph lazily (some browsers warn if created before a gesture). */
function init() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
  fxBus = ctx.createGain(); fxBus.gain.value = C.fxVolume; fxBus.connect(master);
  ambBus = ctx.createGain(); ambBus.gain.value = 0; ambBus.connect(master);

  // 2 seconds of pink-ish noise (Paul Kellet filter) — soft, not hissy.
  const len = ctx.sampleRate * 2;
  noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852;
    b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898;
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926;
  }
  // Brown noise for the rain/room ambience.
  brownBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const e = brownBuf.getChannelData(0); let last = 0;
  for (let i = 0; i < len; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; e[i] = last * 3.2; }
}

/** Call from any user gesture: resumes audio and starts the ambience once. */
let ambStarted = false;
export function unlock() {
  init();
  if (!ctx) return;
  if (ctx.state !== 'running') ctx.resume();
  if (!ambStarted) {
    ambStarted = true;
    const src = ctx.createBufferSource(); src.buffer = brownBuf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    src.connect(lp).connect(ambBus); src.start();
    ambBus.gain.setTargetAtTime(C.ambienceVolume, ctx.currentTime, 2);
  }
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, .05);
}
export const isMuted = () => muted;

/** A looping noise source through a filter, with a gain envelope. Returns nodes for automation. */
function noiseVoice(type, freq, q = .7) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  src.loopStart = Math.random(); // vary the texture
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const shelf = ctx.createBiquadFilter(); shelf.type = 'highshelf'; shelf.frequency.value = 2500; shelf.gain.value = -18; // kill harsh highs
  const g = ctx.createGain(); g.gain.value = 0;
  src.connect(f).connect(shelf).connect(g).connect(fxBus);
  src.start();
  return { src, f, g };
}

/** Soft inhale: rising lowpassed breath. */
export function inhale(dur = 1.25) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const v = noiseVoice('lowpass', 380, .9);
  v.f.frequency.setValueAtTime(380, t);
  v.f.frequency.linearRampToValueAtTime(1150, t + dur * .8);
  v.g.gain.setValueAtTime(0, t);
  v.g.gain.linearRampToValueAtTime(.55, t + .35);
  v.g.gain.linearRampToValueAtTime(.7, t + dur * .8);
  v.g.gain.linearRampToValueAtTime(0, t + dur);
  v.src.stop(t + dur + .1);
}

/** Long, falling exhale with a slight "whoosh" bandpass shimmer. */
export function exhale(dur = 1.9) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const v = noiseVoice('lowpass', 900, .6);
  v.f.frequency.setValueAtTime(950, t);
  v.f.frequency.exponentialRampToValueAtTime(260, t + dur);
  v.g.gain.setValueAtTime(0, t);
  v.g.gain.linearRampToValueAtTime(.85, t + .18);
  v.g.gain.exponentialRampToValueAtTime(.001, t + dur);
  v.src.stop(t + dur + .1);
  const w = noiseVoice('bandpass', 600, 1.2);
  w.g.gain.setValueAtTime(0, t);
  w.g.gain.linearRampToValueAtTime(.18, t + .2);
  w.g.gain.exponentialRampToValueAtTime(.001, t + dur * .8);
  w.src.stop(t + dur);
}

/** TV static burst (bandpassed so it's not piercing). */
export function staticBurst(ms = 400) {
  if (!ctx) return;
  const t = ctx.currentTime, d = ms / 1000;
  const v = noiseVoice('bandpass', 1800, .5);
  v.g.gain.setValueAtTime(.35, t); v.g.gain.setValueAtTime(.35, t + d * .7); v.g.gain.linearRampToValueAtTime(0, t + d);
  v.src.stop(t + d + .05);
}

/** Short UI blip. */
export function blip(freq = 520, dur = .07, vol = .25, type = 'triangle') {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(freq * .6, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(fxBus); o.start(t); o.stop(t + dur + .02);
}

/** Typewriter key clack (for the rhythm game). */
export function clack(vol = .5) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const v = noiseVoice('bandpass', 2200, 2.5);
  v.g.gain.setValueAtTime(vol, t); v.g.gain.exponentialRampToValueAtTime(.001, t + .05);
  v.src.stop(t + .08);
  blip(140, .05, vol * .5, 'sine');
}

/** Low metronome thump. */
export function thump(vol = .4) { blip(90, .12, vol, 'sine'); }

/** Phone buzz: three low pulses. */
export function buzz() {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 3; i++) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 110;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
    const g = ctx.createGain(); const s = t + i * .22;
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.22, s + .02); g.gain.setValueAtTime(.22, s + .14); g.gain.linearRampToValueAtTime(0, s + .16);
    o.connect(lp).connect(g).connect(fxBus); o.start(s); o.stop(s + .18);
  }
}

/** Little "pop" for Herb Pop. */
export function pop(good = true) { blip(good ? 700 : 180, .09, .3, good ? 'sine' : 'square'); }

/** Item-get chime for achievements. */
export function chime() {
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, .25, .16, 'sine'), i * 90));
}
