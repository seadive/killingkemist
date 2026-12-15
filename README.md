# hai im killingkemist

A first-person "joint simulator" in a survival-horror save room. Plain HTML/CSS/JS, with Three.js from a CDN. There's no build step.

## Run it

- **GitHub Pages:** go to Settings → Pages → *Deploy from a branch* → `main` / `(root)`. It's served at <https://seadive.github.io/killingkemist.github.io/>.
- **Locally:** run `npx serve .` (or `python3 -m http.server`) and open the printed URL. Opening `index.html` straight from disk shows "open me from my link", because browser modules and the YouTube player need http(s).

## Things you'll want to edit

| What | Where |
| --- | --- |
| Slogan, emoticon, secret word, playlist, volumes, paper colors, achievements, phone texts, ticker lines, 88x31 buttons | `js/config.js` (the `CONFIG` block) |
| Away message + journal entries | `diary.txt` |
| Your character | upload an animated image to `assets/` and set `characterImage` in `js/config.js` (WebP or GIF; a transparent background looks best). The layout reads its shape. |
| Link preview image | `assets/og-image.png` (1200x630) |
| Site URL in the preview tags | the `og:url` / `og:image` / `twitter:image` lines in `index.html` |

### diary.txt format

```
[status]
mood: haunted but chill
listening: rain on the window
status: away. saving my game.

=== 2026-12-15 | spooked
entry text, as many lines as you like

=== 2026-12-10 | cozy
older entry...
```

Entries are sorted newest first, so their order in the file doesn't matter.

## How it fits together

```
index.html          markup, meta/OG tags, import map for Three.js
css/style.css       all styling (themes are body classes)
js/config.js        CONFIG (plain script, loaded first)
js/main.js          boot + wiring: hits, HUD, phone, icons, eggs, cursor, loop
js/joint.js         3D joint, ember, smoke (instanced noise sprites), ash, hit animation
js/scene2d.js       painted hallway, rain, fog, dust/embers, moths, flicker, cursor trail
js/layout.js        no-overlap layout: measures everything, scans for free space
js/tv.js            CRT monitor + remote, YouTube IFrame API
js/games.js         Typewriter Tap + Herb Pop
js/journal.js       diary.txt parser, away message, journal window
js/pet.js           pixel zombie virtual pet
js/windows.js       old-PC window manager
js/audio.js         all sounds, synthesized with WebAudio
```

### Notes

- **Easter eggs:** type the secret word (default `herb`) or tap `killingkemist` in the title 5 times.
- **Layout:** `js/layout.js` projects the joint's actual mesh vertices to the screen and places every floating item in the free space left over. It shrinks an item, and hides it if there's truly no room. On small screens, hidden items show up under **☰ more** in the HUD. The remote pops up when you tap the monitor or its REMOTE button.
- **Phones / low-power devices** get a lighter mode with a lower pixel ratio, fewer particles and no animated grain. `prefers-reduced-motion` is respected.
- **Counters:** the hit counter, visit counter, best scores, pet hearts and collected files are stored in `localStorage`, so they're per browser.
- **Art:** all art and sounds are original and generated in code. The fonts (Nosifer, Special Elite, VT323) are open-licensed Google Fonts.
