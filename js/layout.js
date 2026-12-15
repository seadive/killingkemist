/* =====================================================================
   layout.js — "nothing may overlap, at any screen size".

   1. Place the big anchors (slogan, HUD, monitor, character, ticker) by
      rules for desktop vs phone.
   2. Give the joint the free zone between them; joint.fitTo() projects
      its real mesh vertices and returns its on-screen footprint.
   3. Drop every floater (icons, remote, pet, phone, journal, ...) into the
      free spot nearest its preferred position, by scanning a grid and
      testing rectangles. Shrink if needed; hide if there's truly no room.
   Re-runs on resize/orientation change.
   ===================================================================== */

const $ = (id) => document.getElementById(id);
const GAP = 10;      // minimum spacing between things (px)
const TICKER_H = 26;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hits = (a, b, g = GAP) => a.x < b.x + b.w + g && b.x < a.x + a.w + g && a.y < b.y + b.h + g && b.y < a.y + a.h + g;

function place(el, x, y, s = 1) {
  el.style.left = Math.round(x) + 'px';
  el.style.top = Math.round(y) + 'px';
  el.style.transform = s === 1 ? 'none' : `scale(${s})`;
}
/** Natural (unscaled) size of an element. */
function size(el) {
  const t = el.style.transform; el.style.transform = 'none';
  const r = { w: el.offsetWidth, h: el.offsetHeight };
  el.style.transform = t; return r;
}

/* Floaters in priority order. px/py = preferred spot as a fraction of the viewport.
   min = smallest scale allowed before hiding. essential = reachable via "more" menu if hidden. */
const FLOATERS = [
  { id: 'remote',     px: null, py: null, min: .72, essential: false },
  { id: 'icons',      px: .03,  py: .2,  min: .7,  essential: true },
  { id: 'status',     px: .06,  py: .78, min: .7,  essential: true },
  { id: 'journal',    px: .2,   py: .86, min: .6,  essential: true },
  { id: 'phone',      px: .66,  py: .82, min: .6,  essential: true },
  { id: 'pet',        px: .46,  py: .86, min: .6,  essential: true },
  { id: 'cassette',   px: .64,  py: .16, min: .6,  essential: true },
  { id: 'headphones', px: .72,  py: .3,  min: .6,  essential: true },
  { id: 'buttons88',  px: .5,   py: .97, min: .6,  essential: false },
  { id: 'st-herb',    px: .4,   py: .12, min: .6 },
  { id: 'st-save',    px: .9,   py: .5,  min: .6 },
  { id: 'st-key',     px: .1,   py: .55, min: .6 },
  { id: 'st-camera',  px: .58,  py: .62, min: .6 },
  { id: 'st-ribbon',  px: .32,  py: .9,  min: .6 }
];
const SCALES = [1, .85, .72, .6];

export function runLayout({ joint, charAspect = 2 / 3 }) {
  const W = window.innerWidth, H = window.innerHeight;
  const shortLand = W > H && H < 520;          // phone held sideways
  const phone = !shortLand && (W < 760 || W / H < .85);
  document.body.classList.toggle('phone', phone);
  const obstacles = [];

  /* ---- ticker ---- */
  const tick = $('ticker'); place(tick, 0, H - TICKER_H);
  obstacles.push({ x: 0, y: H - TICKER_H, w: W, h: TICKER_H });
  const bottomY = H - TICKER_H;

  /* ---- HUD ---- */
  const hud = $('hud');
  hud.classList.toggle('compact', phone || shortLand);
  let hudR;
  if (phone || shortLand) {
    const s = size(hud);
    hudR = { x: (W - s.w) / 2, y: bottomY - s.h - 6, w: s.w, h: s.h };
  } else {
    const s = size(hud);
    hudR = { x: W - s.w - 12, y: 12, w: s.w, h: s.h };
  }
  place(hud, hudR.x, hudR.y); obstacles.push(hudR);

  /* ---- slogan (wordmark) ---- */
  const slogan = $('slogan');
  let fs = phone ? clamp(W * .075, 18, 40) : clamp(W * .04, 22, 58);
  slogan.style.setProperty('--slogan-size', fs + 'px');
  let sz = size(slogan);
  const maxW = (phone || shortLand) ? W - 16 : W - 2 * (hudR.w + 30);
  if (sz.w > maxW) { fs *= maxW / sz.w; slogan.style.setProperty('--slogan-size', fs + 'px'); sz = size(slogan); }
  const slR = { x: (W - sz.w) / 2, y: 6, w: sz.w, h: sz.h + fs * .45 /* drips */ };
  place(slogan, slR.x, slR.y); obstacles.push(slR);
  document.documentElement.style.setProperty('--toast-top', Math.round(slR.y + slR.h + 4) + 'px');
  const topY = Math.max(slR.y + slR.h, phone ? 0 : 0) + 8;

  /* ---- monitor ---- */
  const mon = $('monitor');
  let monR;
  if (phone) {
    const avail = (hudR.y - topY) * .36;
    const mw = clamp(Math.min(W * .86, 440, avail / .86), 150, 440);
    mon.style.width = mw + 'px';
    const s = size(mon);
    monR = { x: (W - s.w) / 2, y: topY, w: s.w, h: s.h };
  } else {
    const availH = (shortLand ? hudR.y : bottomY) - topY - 20;
    const mw = clamp(Math.min(W * .27, availH * .8 / .86), 220, 540);
    mon.style.width = mw + 'px';
    const s = size(mon);
    monR = { x: Math.max(W * .16, 12), y: topY + Math.max(0, (availH - s.h) * .3), w: s.w, h: s.h };
    // keep some room on the far left for icons if the window is wide enough
    if (monR.x + monR.w > W * .5) monR.x = Math.max(12, W * .5 - monR.w);
  }
  place(mon, monR.x, monR.y); obstacles.push(monR);

  /* ---- character ---- */
  const ch = $('character');
  let chR;
  if (phone) {
    const h = clamp(Math.min(H * .2, W * .45), 90, 210), w = h * charAspect;
    chR = { x: W - w - 4, y: hudR.y - h - 6, w, h };
  } else {
    const floor = shortLand ? hudR.y : bottomY;
    const h = clamp(Math.min((floor - (shortLand ? topY : hudR.y + hudR.h)) * .85, H * .62, W * .2 / charAspect), shortLand ? 80 : 140, 500), w = h * charAspect;
    chR = { x: Math.min(W - w - 16, W * .8 - w / 2), y: floor - h - 10, w, h };
  }
  ch.style.width = chR.w + 'px'; ch.style.height = chR.h + 'px';
  place(ch, chR.x, chR.y); obstacles.push(chR);

  /* ---- joint zone ---- */
  let zone;
  if (phone) {
    const top = monR.y + monR.h + 12, bot = hudR.y - 10;
    // option A: full width above the character; option B: left of the character down to the HUD
    const a = { x: 8, y: top, w: W - 16, h: chR.y - 10 - top };
    const b = { x: 8, y: top, w: chR.x - 18, h: bot - top };
    zone = (a.w * Math.max(0, a.h)) * 1.1 > b.w * Math.max(0, b.h) ? a : b;
  } else {
    const x0 = monR.x + monR.w + 24, x1 = chR.x - 24;
    const y0 = topY + 10, y1 = (shortLand ? hudR.y : bottomY) - 20;
    const zw = Math.max(80, x1 - x0), zh = Math.min(y1 - y0, zw * .9);
    zone = { x: x0, y: y0 + (y1 - y0 - zh) * .5, w: zw, h: zh };
  }
  zone.h = Math.max(20, zone.h); zone.w = Math.max(20, zone.w);
  const jr = joint.fitTo(zone, W, H);
  obstacles.push(jr);

  /* ---- floaters ---- */
  const step = Math.max(8, Math.round(Math.min(W, H) / 70));
  const placed = [];
  const hiddenEssentials = [];
  document.body.classList.remove('remote-collapsed');

  for (const f of FLOATERS) {
    const el = $(f.id); if (!el) continue;
    el.classList.remove('placed', 'popup');
    let px = f.px * W, py = f.py * H;
    if (f.id === 'remote') { px = monR.x + monR.w / 2; py = monR.y + monR.h + 80; if (!phone && px > W / 2) px = monR.x; }

    let best = null;
    const variants = (el.dataset.variants || '').split(',').filter(Boolean);
    const vlist = variants.length ? variants : [null];
    for (const s of SCALES) {
      if (s < f.min) break;
      for (const v of vlist) {
        if (v) { vlist.forEach(x => el.classList.remove('v-' + x)); el.classList.add('v-' + v); }
        const n = size(el); const w = n.w * s, h = n.h * s;
        for (let y = 6; y + h <= bottomY - 4; y += step) {
          for (let x = 6; x + w <= W - 6; x += step) {
            const d = (x + w / 2 - px) ** 2 + (y + h / 2 - py) ** 2;
            if (best && d >= best.d) continue;
            const r = { x, y, w, h };
            let ok = true;
            for (const o of obstacles) if (hits(r, o)) { ok = false; break; }
            if (ok) for (const o of placed) if (hits(r, o)) { ok = false; break; }
            if (ok) best = { x, y, w, h, s, v, d };
          }
        }
      }
      if (best) break;   // prefer the largest scale that fits anywhere
    }
    if (best) {
      if (best.v) { vlist.forEach(x => el.classList.remove('v-' + x)); el.classList.add('v-' + best.v); }
      place(el, best.x, best.y, best.s); el.classList.add('placed');
      placed.push(best);
    } else {
      if (f.id === 'remote') document.body.classList.add('remote-collapsed');
      if (f.essential) hiddenEssentials.push(f.id);
    }
  }

  return { phone, hiddenEssentials, monitor: monR, joint: jr, zone };
}

/** Pop the remote up over the page (phones without room). */
export function popRemote(show) {
  const r = $('remote');
  if (!show) { r.classList.remove('popup'); $('rm-close').classList.add('hidden'); return; }
  const W = window.innerWidth, H = window.innerHeight;
  r.style.transform = 'none';
  const s = size(r);
  const sc = Math.min(1.25, (H - 80) / s.h, (W - 20) / s.w);
  place(r, (W - s.w * sc) / 2, H - TICKER_H - s.h * sc - 20, sc);
  r.classList.add('popup'); $('rm-close').classList.remove('hidden');
}
