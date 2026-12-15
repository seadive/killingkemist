/* =====================================================================
   windows.js — tiny old-PC window manager (title bar, X button, drag).
   ===================================================================== */
const root = () => document.getElementById('windows');
let z = 10;
const open = new Map();

/**
 * openWindow({ id, title, width, build(bodyEl, api), onClose })
 * Re-opening an id that's already open just brings it to the front.
 */
export function openWindow({ id, title, width = 360, build, onClose }) {
  if (id && open.has(id)) { const w = open.get(id); w.el.style.zIndex = ++z; return w; }
  const el = document.createElement('div');
  el.className = 'win'; el.style.zIndex = ++z; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
  el.innerHTML = `<div class="win-title"><span></span><button class="win-x" aria-label="Close">✕</button></div><div class="win-body"></div>`;
  el.querySelector('.win-title span').textContent = title;
  const body = el.querySelector('.win-body');
  root().appendChild(el);

  const W = window.innerWidth, H = window.innerHeight;
  const w = Math.min(width, W - 16);
  el.style.width = w + 'px';
  const api = { el, body, close };
  build && build(body, api);
  const h = el.offsetHeight;
  el.style.left = Math.round((W - w) / 2) + 'px';
  el.style.top = Math.round(Math.max(8, (H - h) / 2 - 10)) + 'px';

  function close() {
    if (!el.isConnected) return;
    el.remove(); if (id) open.delete(id);
    onClose && onClose();
  }
  el.querySelector('.win-x').addEventListener('click', close);
  el.addEventListener('pointerdown', () => { el.style.zIndex = ++z; });

  // drag by the title bar
  const bar = el.querySelector('.win-title');
  bar.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    const sx = e.clientX, sy = e.clientY, ox = el.offsetLeft, oy = el.offsetTop;
    const move = (ev) => {
      el.style.left = Math.max(-w + 60, Math.min(window.innerWidth - 60, ox + ev.clientX - sx)) + 'px';
      el.style.top = Math.max(0, Math.min(window.innerHeight - 30, oy + ev.clientY - sy)) + 'px';
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  });

  if (id) open.set(id, api);
  return api;
}

export const anyOpen = () => open.size > 0;
export function closeAll() { [...open.values()].forEach(w => w.close()); }
