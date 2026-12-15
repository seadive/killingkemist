/* =====================================================================
   journal.js — reads diary.txt and fills the away message + the journal.

   diary.txt format:
     [status]
     mood: ...
     listening: ...
     status: ...

     === 2026-12-14 | spooked
     entry text, as many lines as you like
   ===================================================================== */
import * as sfx from './audio.js';

const $ = (id) => document.getElementById(id);
export const diary = { status: { mood: '…', listening: '…', status: '…' }, entries: [] };

export async function loadDiary() {
  try {
    const res = await fetch(window.CONFIG.diaryFile + '?v=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    parse(await res.text());
  } catch (e) {
    diary.entries = [{ date: '????-??-??', mood: 'lost', text: "couldn't find diary.txt. the pages are blank." }];
  }
  $('st-mood').textContent = diary.status.mood || '…';
  $('st-listening').textContent = diary.status.listening || '…';
  $('st-status').textContent = diary.status.status || '…';
  return diary;
}

function parse(txt) {
  const lines = txt.replace(/\r/g, '').split('\n');
  let inStatus = false, cur = null;
  for (const line of lines) {
    const head = line.match(/^===\s*(\d{4}-\d{2}-\d{2})\s*(?:\|\s*(.*))?$/);
    if (head) { cur = { date: head[1], mood: (head[2] || '').trim(), text: '' }; diary.entries.push(cur); inStatus = false; continue; }
    if (/^\[status\]/i.test(line.trim())) { inStatus = true; continue; }
    if (inStatus) {
      const kv = line.match(/^\s*(\w+)\s*[:=]\s*(.*)$/);
      if (kv) diary.status[kv[1].toLowerCase()] = kv[2].trim();
      continue;
    }
    if (cur) cur.text += line + '\n';
  }
  diary.entries.forEach(e => e.text = e.text.trim());
  diary.entries.sort((a, b) => b.date.localeCompare(a.date)); // newest first
}

/* ---------- the journal window (grows out of the book) ---------- */
let winEl = null, busy = false;

export function openJournal() {
  if (winEl || busy) return;
  busy = true;
  const book = $('journal');
  const bookVisible = book.classList.contains('placed');
  book.classList.add('open'); sfx.blip(220, .15, .2, 'sine');

  setTimeout(() => {
    const W = window.innerWidth, H = window.innerHeight;
    const fw = Math.min(560, W - 20), fh = Math.min(660, H - 50);
    const fx = (W - fw) / 2, fy = Math.max(10, (H - fh) / 2 - 10);
    const el = document.createElement('div');
    el.className = 'journal-win'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Journal');
    Object.assign(el.style, { left: fx + 'px', top: fy + 'px', width: fw + 'px', height: fh + 'px' });
    el.innerHTML = `<div class="jw-paper" id="jw-paper"></div>
      <div class="jw-nav"><button id="jw-prev">◂ newer</button><span id="jw-page"></span><button id="jw-next">older ▸</button><button id="jw-close">close</button></div>`;
    document.body.appendChild(el);
    winEl = el;

    // grow from the book's rectangle to full size
    const br = bookVisible ? book.getBoundingClientRect() : { left: W / 2 - 40, top: H / 2 - 50, width: 80, height: 100 };
    el.style.transform = `translate(${br.left - fx}px, ${br.top - fy}px) scale(${br.width / fw}, ${br.height / fh})`;
    el.style.opacity = '.4';
    el.getBoundingClientRect();
    el.style.transform = 'none'; el.style.opacity = '1';

    let page = 0;
    const show = () => {
      const e = diary.entries[page];
      const paper = el.querySelector('#jw-paper');
      paper.innerHTML = '';
      if (!e) { paper.textContent = 'no entries yet.'; return; }
      const h = document.createElement('h3'); h.textContent = e.date;
      const m = document.createElement('div'); m.className = 'mood'; m.textContent = e.mood ? 'mood: ' + e.mood : '';
      const p = document.createElement('p'); p.className = 'entry'; p.textContent = e.text;
      paper.append(h, m, p); paper.scrollTop = 0;
      el.querySelector('#jw-page').textContent = `page ${page + 1} / ${diary.entries.length}`;
      el.querySelector('#jw-prev').disabled = page === 0;
      el.querySelector('#jw-next').disabled = page >= diary.entries.length - 1;
    };
    el.querySelector('#jw-prev').onclick = () => { if (page > 0) { page--; sfx.blip(400, .05, .12); show(); } };
    el.querySelector('#jw-next').onclick = () => { if (page < diary.entries.length - 1) { page++; sfx.blip(400, .05, .12); show(); } };
    el.querySelector('#jw-close').onclick = () => closeJournal();
    show();
    busy = false;
  }, 650);
}

export function closeJournal() {
  if (!winEl || busy) return;
  busy = true;
  const el = winEl, book = $('journal');
  const fx = el.offsetLeft, fy = el.offsetTop, fw = el.offsetWidth, fh = el.offsetHeight;
  const br = book.classList.contains('placed') ? book.getBoundingClientRect() : { left: window.innerWidth / 2 - 40, top: window.innerHeight / 2 - 50, width: 80, height: 100 };
  el.style.transform = `translate(${br.left - fx}px, ${br.top - fy}px) scale(${br.width / fw}, ${br.height / fh})`;
  el.style.opacity = '0';
  setTimeout(() => { el.remove(); winEl = null; book.classList.remove('open'); busy = false; }, 560);
}
export const journalOpen = () => !!winEl;
