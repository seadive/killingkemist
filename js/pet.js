/* =====================================================================
   pet.js — a pixel-art zombie living in an egg-shaped handheld.
   Gains a heart per hit (max 5), gets sleepy if ignored, dances when tapped.
   ===================================================================== */
const PAL = { G: '#7aa35a', g: '#5b7f40', E: '#3a0a0a', M: '#2a1a12', S: '#6b5a8a', s: '#4e416a', P: '#3b3a4a', B: '#1d1a18', W: '#e8e0c8', R: '#b83a3a' };

// 16x16 head + body (no arms; arms are drawn per pose)
const BODY = [
  '................',
  '.....GGGGGG.....',
  '....GGGGGGgG....',
  '....GgGGGGGG....',
  '....GEEGGEEG....',
  '....GGGGGGGG....',
  '....GGMWMWGG....',
  '.....GGGGGG.....',
  '......GGGG......',
  '....SSSSSSSS....',
  '....SSsSSRSS....',
  '....SSSSsSSS....',
  '....SSSSSSSS....',
  '.....PP..PP.....',
  '.....PP..PP.....',
  '....BBB..BBB....'
];

export function initPet({ sleepAfter = 45 } = {}) {
  const cv = document.getElementById('pet-canvas'), g = cv.getContext('2d');
  const heartsEl = document.getElementById('pet-hearts');
  let hearts = +(localStorage.getItem('petHearts') || 1);
  let lastPoke = performance.now(), dance = 0, frame = 0, zT = 0;

  function px(x, y, c) { g.fillStyle = c; g.fillRect(x * 4, y * 4, 4, 4); }
  function draw() {
    frame++;
    g.fillStyle = '#b9c79a'; g.fillRect(0, 0, 64, 64);
    // LCD pixel grid
    g.fillStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i < 64; i += 4) { g.fillRect(i, 0, 1, 64); g.fillRect(0, i, 64, 1); }
    const sleepy = (performance.now() - lastPoke) / 1000 > sleepAfter && dance <= 0;
    const bob = sleepy ? 0 : (Math.floor(frame / 2) % 2);
    const dancing = dance > 0, step = Math.floor(frame / 1.5) % 2;
    g.save(); g.translate(dancing ? (step ? -4 : 4) : 0, (bob + (sleepy ? 1 : 0)) * 4 - 4);
    BODY.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '.') return;
      let col = PAL[c];
      if (sleepy && c === 'E') col = PAL.g;          // eyes closed
      px(x, y, col);
    }));
    if (sleepy) { px(5, 4, PAL.E); px(6, 4, PAL.E); px(9, 4, PAL.E); px(10, 4, PAL.E); } // sleepy lines
    // arms: zombie-forward when idle, alternating up when dancing
    if (dancing) {
      const up = step ? [[3, 9], [2, 8], [2, 7]] : [[3, 10], [3, 11], [3, 12]];
      const up2 = step ? [[12, 10], [12, 11], [12, 12]] : [[12, 9], [13, 8], [13, 7]];
      [...up, ...up2].forEach(([x, y]) => px(x, y, PAL.G));
    } else {
      [[3, 10], [2, 10], [1, 10], [12, 10], [13, 10], [14, 10]].forEach(([x, y]) => px(x, y, PAL.G));
    }
    g.restore();
    if (sleepy) {
      zT += .15;
      g.fillStyle = '#2a3a20'; g.font = '10px VT323, monospace';
      g.fillText('z', 46, 16 - (zT % 6)); g.fillText('Z', 52, 10 - (zT % 4));
    }
    if (dance > 0) dance--;
    heartsEl.textContent = '♥'.repeat(hearts) + '♡'.repeat(5 - hearts);
  }
  setInterval(draw, 220);
  // hearts slowly drain if ignored for a long time
  setInterval(() => { if ((performance.now() - lastPoke) / 1000 > 240 && hearts > 0) { hearts--; save(); } }, 120000);
  const save = () => localStorage.setItem('petHearts', hearts);
  draw();

  return {
    feed() { hearts = Math.min(5, hearts + 1); lastPoke = performance.now(); save(); },
    poke() { lastPoke = performance.now(); dance = 14; }
  };
}
