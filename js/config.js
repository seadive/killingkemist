/* =====================================================================
   CONFIG — tweak the site here. Everything else reads from this object.
   (Plain script, loaded before the modules, so it's easy to edit on GitHub.)
   ===================================================================== */
window.CONFIG = {
  // ---- Identity -------------------------------------------------------
  slogan: 'hai im killingkemist',
  nameInSlogan: 'killingkemist',          // tapping these letters 5x triggers the easter egg
  emoticon: '( ˘ ▽ ˘ )っ~',
  secretWord: 'herb',               // type this anywhere to make it rain

  // ---- YouTube --------------------------------------------------------
  playlistId: 'PL3-sRm8xAzY9Qd1BoHHYFXRMUQlB4BZNt',
  playlistUrl: 'https://youtube.com/playlist?list=PL3-sRm8xAzY9Qd1BoHHYFXRMUQlB4BZNt',
  tvVolume: 45,                     // 0-100
  staticBurstMs: 450,               // static between channels

  // ---- Sound ----------------------------------------------------------
  fxVolume: 0.32,                   // 0-1, inhale/exhale/ui sounds
  ambienceVolume: 0.10,             // 0-1, rain hum under everything

  // ---- Joint ----------------------------------------------------------
  papers: {                         // swatch name -> paper color
    white: '#efe9dc',
    hemp:  '#b89a6e',
    pink:  '#e7a2b6',
    black: '#26231f',
    gold:  '#d7b04a'
  },
  defaultPaper: 'white',
  ashDropChance: 0.35,              // chance an ash flake falls on each hit
  smokeParticles: { desktop: 260, phone: 110 },

  // ---- Achievements ("FILE OBTAINED") --------------------------------
  achievements: {
    1:   'First Contact — the ember remembers you.',
    10:  "Researcher's Notes #1 — tolerance rising.",
    25:  'Guard Diary — "itchy. tasty."',
    50:  'Botany Report — the green herb has... friends.',
    100: 'Master Key — every door opens now.',
    200: 'Typewriter Ribbon x99 — save as much as you want.',
    500: 'Final File — you live here now.'
  },

  // ---- Character ------------------------------------------------------
  // Any animated image works (.webp, .gif, .png). Upload it to assets/ and put its path here.
  characterImage: 'assets/character.webp',
  characterLines: [
    'six... seven...', 'did you hear that?', 'save your game first',
    'herbs are medicine', 'the hallway is longer at night', 'pass it ->',
    'mmm, fresh air', "don't open the east wing"
  ],

  // ---- Flip phone texts ({hits} and {status} get filled in) ----------
  phoneTexts: [
    ['unknown', 'are you still in the mansion?'],
    ['unknown', 'something is in the walls'],
    ['mom', 'did you eat today'],
    ['unknown', '{hits} hits. impressive. the herbs are watching.'],
    ['status bot', 'you are: {status}'],
    ['unknown', 'the typewriter is out of ink. bring ribbon.'],
    ['???', 'i can hear the tv from here'],
    ['unknown', 'stop looking at the window'],
    ['dealer', 'u up? got the green stuff'],
    ['unknown', 'save room is safe. probably.']
  ],
  phoneEverySec: [35, 70],          // random interval between texts

  // ---- Misc -----------------------------------------------------------
  tickerLines: [
    "don't open the east wing door",
    'save room: safe',
    'rain expected all night',
    'the typewriter needs ribbon',
    'herbs restock at dawn',
    'all cameras operational (mostly)'
  ],
  visitCounterBase: 1987,           // the counter shows base + your visits (stored in this browser)
  buttons88: [                      // 88x31 webring buttons
    { text: 'killingkemist est. 2002', bg: '#2a0f0f', fg: '#e8c7a0' },
    { text: 'HERB POWERED',      bg: '#16301a', fg: '#9be38c' },
    { text: 'SAVE? Y/N',         bg: '#1d1b14', fg: '#e8d9a8' },
    { text: 'NO SIGNAL',         bg: '#101418', fg: '#9ab8c8' },
    { text: 'BEST AT 640x480',   bg: '#24161e', fg: '#e0a6c0' }
  ],
  diaryFile: 'diary.txt',
  petSleepAfterSec: 45
};
