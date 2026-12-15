/* =====================================================================
   scene2d.js — the 2D world behind and above the joint:
   #bg    painted mansion hallway / lab corridor (redrawn on resize/theme)
   #fx    rain on the window, lightning, fog, dust + embers, moths, lamp flicker
   #trail cursor ember trail and the easter-egg rain (moths + herbs)
   ===================================================================== */

const rand = (a, b) => a + Math.random() * (b - a);

export function initScene2D({ lite, reduced }) {
  const bg = document.getElementById('bg'), fx = document.getElementById('fx'), tr = document.getElementById('trail');
  const bgc = bg.getContext('2d'), fxc = fx.getContext('2d'), trc = tr.getContext('2d');
  let W = 0, H = 0, theme = 'mansion', win = null, lamp = { x: 0, y: 0 }, vp = { x: 0, y: 0 };
  const fxScale = lite ? .5 : .75;    // fx canvas renders at reduced resolution (it's all soft stuff)
  const trScale = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5);

  /* ---------- grain texture for the CSS overlay ---------- */
  {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const im = g.createImageData(128, 128);
    for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0);
    document.documentElement.style.setProperty('--grain-url', `url(${c.toDataURL()})`);
  }

  /* ---------- painted background ---------- */
  function poly(g, pts, fill) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } }
  const lerp = (a, b, t) => a + (b - a) * t;
  const lp = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];

  function paint() {
    const g = bgc, lab = theme === 'lab';
    bg.width = W; bg.height = H;              // 1x is plenty for a grainy backdrop
    vp = { x: W * .5, y: H * .44 };
    const bw = Math.max(W * .14, 90), bh = Math.max(H * .3, 120);
    const back = { x0: vp.x - bw / 2, x1: vp.x + bw / 2, y0: vp.y - bh * .55, y1: vp.y + bh * .45 };
    // corners of the screen and of the back wall
    const TL = [0, 0], TR = [W, 0], BL = [0, H], BR = [W, H];
    const bTL = [back.x0, back.y0], bTR = [back.x1, back.y0], bBL = [back.x0, back.y1], bBR = [back.x1, back.y1];

    const C = lab
      ? { wall: '#b7c4cc', wall2: '#8e9ca6', ceil: '#d4dde2', floor: '#6f7b80', back: '#5d6a72', trim: '#e9f0f3', run: '#3a4c58' }
      : { wall: '#2e3a2a', wall2: '#1f281c', ceil: '#17140f', floor: '#3a2719', back: '#141410', trim: '#4a2c1a', run: '#5c1616' };

    // ceiling, floor, side walls
    poly(g, [TL, TR, bTR, bTL], C.ceil);
    poly(g, [BL, BR, bBR, bBL], C.floor);
    poly(g, [TL, bTL, bBL, BL], C.wall);
    poly(g, [TR, bTR, bBR, BR], C.wall);
    poly(g, [bTL, bTR, bBR, bBL], C.back);

    // wall shading toward the vanishing point
    const sh = g.createRadialGradient(vp.x, vp.y, bw * .3, vp.x, vp.y, Math.max(W, H) * .8);
    sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(.5, 'rgba(0,0,0,.15)'); sh.addColorStop(1, 'rgba(0,0,0,.35)');
    g.fillStyle = sh; g.fillRect(0, 0, W, H);

    // wallpaper stripes / lab tiles, drawn as lines converging to the VP
    g.save();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(bTL[0], bTL[1]); g.lineTo(bBL[0], bBL[1]); g.lineTo(0, H); g.closePath();
    g.moveTo(W, 0); g.lineTo(bTR[0], bTR[1]); g.lineTo(bBR[0], bBR[1]); g.lineTo(W, H); g.closePath(); g.clip();
    g.strokeStyle = lab ? 'rgba(40,60,70,.25)' : 'rgba(10,14,8,.35)'; g.lineWidth = 1;
    for (let i = 1; i < 22; i++) {           // vertical stripes: lines at depth t
      const t = 1 - Math.pow(i / 22, .55);
      for (const side of [0, 1]) {
        const top = side ? lp(TR, bTR, t) : lp(TL, bTL, t), bot = side ? lp(BR, bBR, t) : lp(BL, bBL, t);
        g.beginPath(); g.moveTo(top[0], top[1]); g.lineTo(bot[0], bot[1]); g.stroke();
      }
    }
    if (lab) for (let j = 1; j < 10; j++) {  // horizontal tile joints
      const k = j / 10;
      for (const side of [0, 1]) {
        const a = side ? lp(TR, BR, k) : lp(TL, BL, k), b = side ? lp(bTR, bBR, k) : lp(bTL, bBL, k);
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      }
    }
    g.restore();

    // wainscoting (lower 35% of the side walls) + chair rail
    const wk = .63;
    for (const side of [0, 1]) {
      const top0 = side ? lp(TR, BR, wk) : lp(TL, BL, wk), top1 = side ? lp(bTR, bBR, wk) : lp(bTL, bBL, wk);
      const bot0 = side ? BR : BL, bot1 = side ? bBR : bBL;
      poly(g, [top0, top1, bot1, bot0], lab ? 'rgba(120,140,150,.55)' : 'rgba(58,34,20,.9)');
      g.strokeStyle = C.trim; g.lineWidth = Math.max(2, H * .006);
      g.beginPath(); g.moveTo(top0[0], top0[1]); g.lineTo(top1[0], top1[1]); g.stroke();
    }

    // floor boards + runner rug
    g.strokeStyle = lab ? 'rgba(30,40,45,.35)' : 'rgba(15,8,4,.5)'; g.lineWidth = 1;
    for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(vp.x + i * bw / 16, back.y1); g.lineTo(vp.x + i * W / 6, H); g.stroke(); }
    poly(g, [[vp.x - bw * .28, back.y1], [vp.x + bw * .28, back.y1], [vp.x + W * .26, H], [vp.x - W * .26, H]], C.run);
    g.strokeStyle = lab ? 'rgba(200,220,230,.25)' : 'rgba(190,150,60,.35)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(vp.x - bw * .24, back.y1); g.lineTo(vp.x - W * .22, H); g.moveTo(vp.x + bw * .24, back.y1); g.lineTo(vp.x + W * .22, H); g.stroke();

    // double door at the end of the hall
    const dW = bw * .5, dH = bh * .72, dx = vp.x - dW / 2, dy = back.y1 - dH;
    g.fillStyle = lab ? '#3c4a52' : '#2b170d'; g.fillRect(dx, dy, dW, dH);
    g.strokeStyle = lab ? '#a7b6bf' : '#5a3a22'; g.lineWidth = 2; g.strokeRect(dx, dy, dW, dH);
    g.beginPath(); g.moveTo(vp.x, dy); g.lineTo(vp.x, dy + dH); g.stroke();
    g.fillStyle = lab ? '#ccd' : '#b08a3a'; g.fillRect(vp.x - 5, dy + dH * .55, 3, 3); g.fillRect(vp.x + 2, dy + dH * .55, 3, 3);

    // side doors (left wall)
    for (const t of [.35, .62]) {
      const a = lp(BL, bBL, t), b = lp(BL, bBL, t + .12), at = lp(TL, bTL, t), btop = lp(TL, bTL, t + .12);
      const h0 = (a[1] - at[1]) * .58, h1 = (b[1] - btop[1]) * .58;
      poly(g, [[a[0], a[1]], [b[0], b[1]], [b[0], b[1] - h1], [a[0], a[1] - h0]], lab ? '#566770' : '#24130a');
    }

    // window on the right wall (rain is drawn on it by the fx layer)
    const t0 = .18, t1 = .42;
    const wa = lp(TR, BR, .22), wb = lp(TR, BR, .56), wa2 = lp(bTR, bBR, .22), wb2 = lp(bTR, bBR, .56);
    const p0 = lp(wa, wa2, t0), p1 = lp(wa, wa2, t1), p2 = lp(wb, wb2, t1), p3 = lp(wb, wb2, t0);
    win = [p0, p1, p2, p3];
    poly(g, win, lab ? '#1a2630' : '#0c1216');
    const sky = g.createLinearGradient(0, p0[1], 0, p3[1]); sky.addColorStop(0, 'rgba(60,80,100,.35)'); sky.addColorStop(1, 'rgba(10,15,20,0)');
    poly(g, win, sky);
    g.strokeStyle = lab ? '#c8d6de' : '#4a2c1a'; g.lineWidth = Math.max(3, W * .004); poly(g, win); g.stroke();
    const m0 = lp(p0, p1, .5), m1 = lp(p3, p2, .5), n0 = lp(p0, p3, .5), n1 = lp(p1, p2, .5);
    g.lineWidth = 2; g.beginPath(); g.moveTo(m0[0], m0[1]); g.lineTo(m1[0], m1[1]); g.moveTo(n0[0], n0[1]); g.lineTo(n1[0], n1[1]); g.stroke();

    // lamp: wall sconce glow (mansion) or ceiling fluorescent (lab)
    if (lab) {
      for (const t of [.2, .5, .75]) {
        const a = lp(TL, bTL, t), b = lp(TR, bTR, t), cx = (a[0] + b[0]) / 2, y = lerp(0, back.y0, t) + 6, w = (b[0] - a[0]) * .18;
        g.fillStyle = '#f4fbff'; g.fillRect(cx - w / 2, y, w, Math.max(3, 10 * (1 - t)));
      }
      lamp = { x: vp.x, y: H * .08 };
    } else {
      const s = lp(TL, bTL, .3); lamp = { x: s[0] + W * .02, y: lerp(s[1], lp(BL, bBL, .3)[1], .3) };
    }
    const lg = g.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, Math.max(W, H) * .45);
    lg.addColorStop(0, lab ? 'rgba(220,240,255,.35)' : 'rgba(255,190,110,.32)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
    if (!lab) { g.fillStyle = '#c9a25a'; g.beginPath(); g.ellipse(lamp.x, lamp.y, 7, 10, 0, 0, 6.3); g.fill(); g.fillStyle = '#fff2c8'; g.beginPath(); g.arc(lamp.x, lamp.y - 2, 4, 0, 6.3); g.fill(); }

    // grime: stains, speckle and a sepia wash
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * W, y = Math.random() * H, r = rand(20, 120);
      const sg = g.createRadialGradient(x, y, 0, x, y, r);
      sg.addColorStop(0, lab ? 'rgba(90,100,80,.12)' : 'rgba(30,18,8,.22)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.fillStyle = lab ? 'rgba(20,40,60,.12)' : 'rgba(80,50,20,.14)'; g.fillRect(0, 0, W, H);
    if (theme === 'blackout') { g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(0, 0, W, H); }
  }

  /* ---------- fx state ---------- */
  const drops = [], dust = [], fog = [], moths = [];
  const nDust = reduced ? 10 : (lite ? 18 : 42), nMoth = reduced ? 1 : (lite ? 2 : 3);
  for (let i = 0; i < 70; i++) drops.push({ u: Math.random(), v: Math.random(), sp: rand(.6, 1.3), len: rand(.03, .08) });
  for (let i = 0; i < nDust; i++) dust.push(newDust(true));
  for (let i = 0; i < (lite ? 3 : 6); i++) fog.push({ x: Math.random(), y: rand(.55, .95), r: rand(.25, .5), sp: rand(.004, .012) * (Math.random() < .5 ? -1 : 1), a: rand(.05, .1) });
  for (let i = 0; i < nMoth; i++) moths.push({ x: .5, y: .3, vx: 0, vy: 0, ph: Math.random() * 6, a: Math.random() * 6 });
  function newDust(any) {
    const ember = Math.random() < .3;
    return { x: Math.random(), y: any ? Math.random() : 1.02, vx: rand(-.004, .004), vy: ember ? rand(-.03, -.012) : rand(-.008, .004), r: ember ? rand(1, 2.2) : rand(.6, 1.6), ember, ph: Math.random() * 6 };
  }
  let flick = 1, flickT = 0, lightning = 0, nextLightning = rand(8, 20), time = 0;

  // pre-rendered fog puff
  const fogImg = document.createElement('canvas'); fogImg.width = fogImg.height = 128;
  { const g = fogImg.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(200,205,190,1)'); gr.addColorStop(1, 'rgba(200,205,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }

  function frameFX(dt) {
    time += dt;
    const g = fxc, w = fx.width, h = fx.height, s = fxScale;
    g.clearRect(0, 0, w, h);

    // rain on the window
    if (win) {
      g.save(); g.scale(s, s);
      g.beginPath(); g.moveTo(win[0][0], win[0][1]); for (const p of win.slice(1)) g.lineTo(p[0], p[1]); g.closePath(); g.clip();
      const minX = Math.min(...win.map(p => p[0])), maxX = Math.max(...win.map(p => p[0]));
      const minY = Math.min(...win.map(p => p[1])), maxY = Math.max(...win.map(p => p[1]));
      if (lightning > 0) { g.fillStyle = `rgba(220,230,255,${lightning * .7})`; g.fillRect(minX, minY, maxX - minX, maxY - minY); }
      g.strokeStyle = 'rgba(170,190,210,.45)'; g.lineWidth = 1;
      g.beginPath();
      for (const d of drops) {
        if (!reduced) { d.v += d.sp * dt * .9; if (d.v > 1.1) { d.v = -.1; d.u = Math.random(); } }
        const x = minX + d.u * (maxX - minX), y = minY + d.v * (maxY - minY), l = d.len * (maxY - minY);
        g.moveTo(x, y); g.lineTo(x - l * .15, y + l);
      }
      g.stroke();
      g.restore();
      // lightning timing
      nextLightning -= dt;
      if (nextLightning < 0 && !reduced) { lightning = 1; nextLightning = rand(10, 28); }
      lightning = Math.max(0, lightning - dt * 3);
    }

    // fog drifting along the floor
    for (const f of fog) {
      if (!reduced) f.x += f.sp * dt * 6; if (f.x > 1.4) f.x = -.4; if (f.x < -.4) f.x = 1.4;
      const r = f.r * w;
      g.globalAlpha = f.a * (theme === 'blackout' ? .3 : 1);
      g.drawImage(fogImg, f.x * w - r, f.y * h - r * .4, r * 2, r * .8);
    }
    g.globalAlpha = 1;

    // dust motes + rising embers
    for (const d of dust) {
      d.ph += dt; d.x += (d.vx + Math.sin(d.ph * .7) * .002) * dt * 3; d.y += d.vy * dt * 3;
      if (d.y < -.02 || d.y > 1.05 || d.x < -.02 || d.x > 1.02) Object.assign(d, newDust(false));
      const a = d.ember ? .5 + .5 * Math.sin(d.ph * 6) : .35;
      g.fillStyle = d.ember ? `rgba(255,${140 + 60 * Math.sin(d.ph * 3) | 0},60,${a})` : `rgba(220,210,180,${a})`;
      g.beginPath(); g.arc(d.x * w, d.y * h, d.r * s * (d.ember ? 1.2 : 1), 0, 6.3); g.fill();
    }

    // moths circling the lamp
    for (const m of moths) {
      m.ph += dt * 25; m.a += dt * rand(-2, 2);
      const tx = lamp.x / W + Math.cos(m.a) * .06, ty = lamp.y / H + Math.sin(m.a * 1.3) * .05;
      m.vx += ((tx - m.x) * 2 + rand(-1, 1) * .8) * dt; m.vy += ((ty - m.y) * 2 + rand(-1, 1) * .8) * dt;
      m.vx *= .96; m.vy *= .96; m.x += m.vx * dt; m.y += m.vy * dt;
      drawMoth(g, m.x * w, m.y * h, 5 * s + 2, m.ph, Math.atan2(m.vy, m.vx));
    }

    // lamp flicker: darken the room in little stutters
    flickT -= dt;
    if (flickT < 0) { flickT = Math.random() < .15 ? rand(.03, .12) : rand(.3, 2.5); flick = Math.random() < .2 && !reduced ? rand(.35, .7) : rand(.92, 1); }
    if (flick < 1) { g.fillStyle = `rgba(0,0,0,${(1 - flick) * .55})`; g.fillRect(0, 0, w, h); }
  }

  function drawMoth(g, x, y, sz, ph, ang) {
    const flap = Math.abs(Math.sin(ph));
    g.save(); g.translate(x, y); g.rotate(ang + Math.PI / 2);
    g.fillStyle = 'rgba(190,175,140,.85)';
    g.beginPath(); g.ellipse(-sz * .55, 0, sz * .6 * flap + .5, sz * .8, -.3, 0, 6.3); g.fill();
    g.beginPath(); g.ellipse(sz * .55, 0, sz * .6 * flap + .5, sz * .8, .3, 0, 6.3); g.fill();
    g.fillStyle = '#3a3226'; g.fillRect(-sz * .12, -sz * .5, sz * .24, sz);
    g.restore();
  }

  /* ---------- trail + easter egg rain ---------- */
  const trail = [], rain = [];
  function emitTrail(x, y) {
    if (reduced) return;
    for (let i = 0; i < 2; i++) trail.push({ x, y, vx: rand(-20, 20), vy: rand(-30, 10), life: rand(.4, .8), age: 0, ash: Math.random() < .35 });
    if (trail.length > 120) trail.splice(0, trail.length - 120);
  }
  function eggRain() {
    for (let i = 0; i < (lite ? 30 : 60); i++) rain.push({ x: Math.random() * W, y: rand(-H, -10), vy: rand(60, 160), vx: rand(-20, 20), rot: Math.random() * 6, vr: rand(-2, 2), kind: Math.random() < .45 ? 'moth' : (Math.random() < .25 ? 'red' : 'herb'), ph: Math.random() * 6 });
  }
  function drawHerb(g, x, y, sz, color) {
    g.fillStyle = color;
    for (let i = 0; i < 3; i++) { g.save(); g.translate(x, y); g.rotate(i * 2.1); g.beginPath(); g.ellipse(0, -sz * .5, sz * .28, sz * .55, 0, 0, 6.3); g.fill(); g.restore(); }
    g.fillStyle = '#2d4a1f'; g.fillRect(x - 1, y, 2, sz * .5);
  }
  function frameTrail(dt) {
    const g = trc; g.setTransform(trScale, 0, 0, trScale, 0, 0); g.clearRect(0, 0, W, H);
    for (let i = trail.length - 1; i >= 0; i--) {
      const p = trail[i]; p.age += dt; if (p.age > p.life) { trail.splice(i, 1); continue; }
      p.vy += (p.ash ? 40 : -30) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const k = 1 - p.age / p.life;
      g.fillStyle = p.ash ? `rgba(150,145,135,${k * .7})` : `rgba(255,${120 + 100 * k | 0},40,${k})`;
      g.beginPath(); g.arc(p.x, p.y, (p.ash ? 1.4 : 1.8) * k + .4, 0, 6.3); g.fill();
    }
    for (let i = rain.length - 1; i >= 0; i--) {
      const r = rain[i]; r.y += r.vy * dt; r.x += r.vx * dt + Math.sin(r.ph += dt * 3) * .5; r.rot += r.vr * dt;
      if (r.y > H + 30) { rain.splice(i, 1); continue; }
      if (r.kind === 'moth') drawMoth(g, r.x, r.y, 9, r.ph * 8, r.rot);
      else { g.save(); g.translate(r.x, r.y); g.rotate(r.rot); drawHerb(g, 0, 0, 14, r.kind === 'red' ? '#b8322a' : '#4f9a3a'); g.restore(); }
    }
  }

  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    fx.width = Math.round(W * fxScale); fx.height = Math.round(H * fxScale);
    tr.width = Math.round(W * trScale); tr.height = Math.round(H * trScale);
    paint();
  }
  function setTheme(t) { theme = t; paint(); }

  return {
    resize, setTheme, eggRain, emitTrail, drawHerb, drawMoth,
    frame(dt) { frameFX(dt); frameTrail(dt); }
  };
}
