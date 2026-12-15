/* =====================================================================
   tv.js — the CRT security monitor + remote, playing a YouTube playlist.

   - We build the <iframe> ourselves with referrerpolicy set (avoids
     YouTube error 153) and hand it to the IFrame API.
   - Static until the first hit; the first hit powers it on with sound;
     each hit after that changes channel with a burst of static.
   ===================================================================== */
import * as sfx from './audio.js';

const C = window.CONFIG;
const $ = (id) => document.getElementById(id);

let player = null, ready = false, wantOn = false, isOn = false, everPlayed = false;
let globalMuted = false, ducked = false, titles = {}, onTitle = () => {};
let staticRunning = true, hintTimer = 0;

/* ---------- static noise on a tiny canvas ---------- */
const sc = $('static'), sg = sc.getContext('2d');
sc.width = 160; sc.height = 120;
const simg = sg.createImageData(160, 120);
let roll = 0;
function drawStatic() {
  if (staticRunning) {
    const d = simg.data; roll = (roll + 3) % 120;
    for (let y = 0; y < 120; y++) {
      const band = Math.abs(y - roll) < 6 ? 40 : 0;           // rolling bright band
      for (let x = 0; x < 160; x++) {
        const v = (Math.random() * 200 + band) | 0, i = (y * 160 + x) * 4;
        d[i] = v; d[i + 1] = v; d[i + 2] = v * 1.05; d[i + 3] = 255;
      }
    }
    sg.putImageData(simg, 0, 0);
  }
  requestAnimationFrame(drawStatic);
}
function showStatic(on) { staticRunning = on; sc.classList.toggle('off', !on); }

function osd(text, ms = 0) {
  const o = $('crt-osd'); o.textContent = text; o.classList.remove('hidden');
  if (ms) setTimeout(() => { if (o.textContent === text) o.classList.add('hidden'); }, ms);
}

/* ---------- LCD on the remote ---------- */
function updateLCD() {
  const idx = ready && player.getPlaylistIndex ? player.getPlaylistIndex() : -1;
  const ch = idx >= 0 ? String(idx + 1).padStart(2, '0') : '--';
  $('rm-ch').textContent = 'CH ' + ch + (isOn ? '' : ' OFF');
  $('cam-no').textContent = ch === '--' ? '01' : ch;
  let t = isOn ? (titles[idx] || 'tuning…') : (everPlayed ? 'standby' : 'take a hit to turn on');
  $('rm-title').textContent = t;
  if (isOn && titles[idx]) onTitle(titles[idx]);
}

/* ---------- player setup ---------- */
export function initTV({ onTitleChange } = {}) {
  onTitle = onTitleChange || onTitle;
  drawStatic();
  buildRemotePad();
  updateLCD();
  if (location.protocol === 'file:') { osd('OPEN ME FROM MY LINK'); return; }

  // Build the iframe ourselves (referrerpolicy is the important bit).
  const ifr = document.createElement('iframe');
  ifr.id = 'yt-frame';
  ifr.title = 'Security monitor (YouTube playlist)';
  ifr.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  ifr.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
  ifr.setAttribute('allowfullscreen', '');
  const params = new URLSearchParams({
    listType: 'playlist', list: C.playlistId, enablejsapi: '1', playsinline: '1', controls: '0',
    rel: '0', modestbranding: '1', iv_load_policy: '3', disablekb: '1', loop: '1', origin: location.origin
  });
  ifr.src = 'https://www.youtube.com/embed/videoseries?' + params.toString();
  $('yt-holder').appendChild(ifr);

  window.onYouTubeIframeAPIReady = () => {
    player = new YT.Player('yt-frame', {
      events: {
        onReady: () => {
          ready = true;
          try { player.setLoop(true); player.setVolume(C.tvVolume); } catch (e) {}
          if (wantOn) powerOn();
          updateLCD();
        },
        onStateChange: onState,
        onError: () => { osd('SIGNAL LOST', 1200); setTimeout(() => isOn && player.nextVideo(), 1000); }
      }
    });
  };
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true;
  s.onerror = () => osd('NO SIGNAL');
  document.head.appendChild(s);
}

function onState(e) {
  // 1 = playing, 3 = buffering, 2 = paused, 0 = ended
  if (e.data === 1) {
    everPlayed = true;
    clearTimeout(hintTimer); $('crt-hint').classList.add('hidden');
    if (isOn) { showStatic(false); $('crt-osd').classList.add('hidden'); }
    const idx = player.getPlaylistIndex();
    try { const t = player.getVideoData().title; if (t) titles[idx] = t; } catch (err) {}
    $('crt-tapzone').classList.toggle('hidden', !document.body.classList.contains('remote-collapsed'));
    applyVolume();
    updateLCD();
  }
  if (e.data === 2 && isOn && !everPlayed) maybeHint();
}

/* If the browser blocked autoplay (e.g. iPhone), ask once for a tap on the screen. */
function maybeHint() {
  if (localStorage.getItem('tvHintDone')) return;
  $('crt-hint').classList.remove('hidden');
  // the tap itself goes to the YouTube iframe underneath (hint ignores pointer events)
  localStorage.setItem('tvHintDone', '1');
}

function applyVolume() {
  if (!ready) return;
  try {
    if (globalMuted || ducked) player.mute(); else { player.unMute(); player.setVolume(C.tvVolume); }
  } catch (e) {}
}

function powerOn() {
  isOn = true; wantOn = true;
  $('crt-led').classList.add('on');
  osd('CAM ON', 900);
  if (!ready) return;
  applyVolume();
  player.playVideo();
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => {
    const st = player.getPlayerState && player.getPlayerState();
    if (st !== 1 && st !== 3) maybeHint();
  }, 1800);
  updateLCD();
}
function powerOff() {
  isOn = false; wantOn = false;
  $('crt-led').classList.remove('on');
  if (ready) player.pauseVideo();
  showStatic(true); osd('STANDBY');
  $('crt-tapzone').classList.add('hidden');
  updateLCD();
}

function burst() {
  showStatic(true); sfx.staticBurst(C.staticBurstMs);
  $('monitor').classList.add('shake'); setTimeout(() => $('monitor').classList.remove('shake'), 360);
  setTimeout(() => { if (isOn && ready && player.getPlayerState() === 1) showStatic(false); }, C.staticBurstMs);
}

/* ---------- public controls ---------- */
export function onHit() {
  if (!isOn) { powerOn(); return; }
  channel(+1);
}
export function channel(dir) {
  if (!isOn) { powerOn(); return; }
  if (!ready) return;
  burst();
  dir > 0 ? player.nextVideo() : player.previousVideo();
  setTimeout(updateLCD, 300);
}
export function goto(n) {
  if (!ready) return;
  const list = player.getPlaylist() || [];
  if (n < 1 || (list.length && n > list.length)) { osd('NO CH ' + n, 900); return; }
  if (!isOn) powerOn();
  burst(); player.playVideoAt(n - 1);
  setTimeout(updateLCD, 300);
}
export function shuffle() {
  if (!ready) return;
  player.setShuffle(true);
  osd('SHUFFLE', 900);
  channel(+1);
}
export function togglePower() { isOn ? powerOff() : powerOn(); }
export function setMuted(m) { globalMuted = m; applyVolume(); }
/** Temporarily silence the TV (while a minigame is open). */
export function duck(on) { ducked = on; applyVolume(); }

/* ---------- remote control ---------- */
let digits = '', digitTimer = 0;
function buildRemotePad() {
  const pad = $('rm-pad');
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].forEach(k => {
    const b = document.createElement('button'); b.textContent = k;
    b.addEventListener('click', () => {
      sfx.blip(880, .04, .15);
      if (k === 'C') { digits = ''; }
      else if (k === 'OK') { if (digits) goto(parseInt(digits, 10)); digits = ''; }
      else {
        digits = (digits + k).slice(-3);
        clearTimeout(digitTimer);
        digitTimer = setTimeout(() => { if (digits) goto(parseInt(digits, 10)); digits = ''; }, 1300);
      }
      $('rm-ch').textContent = digits ? 'CH ' + digits.padEnd(2, '_') : $('rm-ch').textContent;
    });
    pad.appendChild(b);
  });
  $('rm-power').addEventListener('click', () => { sfx.blip(300); togglePower(); });
  $('rm-chup').addEventListener('click', () => { sfx.blip(660); channel(+1); });
  $('rm-chdown').addEventListener('click', () => { sfx.blip(440); channel(-1); });
  $('rm-shuffle').addEventListener('click', () => { sfx.blip(550); shuffle(); });
}
