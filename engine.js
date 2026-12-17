/* 777 Slots — self-contained HTML5 slots engine.
 * Plain browser JavaScript, no dependencies, no build step.
 * Works as a classic <script> (sets window.Slots777) or as an ES import.
 * Everything the game draws lives in this file: styles, symbols, sound, logic.
 */
(function (global) {
  'use strict';

  var VERSION = '1.0.0';

  /* Labels live in one dictionary: pass opts.strings to switch language. */
  var STRINGS = {
    jackpot: 'JACKPOT', balance: 'BALANCE', win: 'WIN', bet: 'TOTAL BET', total: '',
    spin: 'SPIN', spinning: 'SPINNING', noCredits: 'NO CREDITS', tryAgain: 'TRY AGAIN',
    idle: 'GOOD LUCK!', noWin: 'NO WIN', winPrefix: 'WIN ', bigWin: 'BIG WIN',
    paytable: 'PAYTABLE \u00b7 8 LINES', soundOn: 'Sound on', soundOff: 'Sound off',
    lowerBet: 'Lower bet', raiseBet: 'Raise bet', pairSeven: 'Two sevens',
    note: 'Three sevens on the middle line takes the jackpot. Payouts are multiples of the line bet.',
    coins: 'COINS', diamonds: 'DIAMONDS', level: 'LEVEL', xp: 'XP',
    fast: 'FAST', auto: 'AUTO', title: 'LUCKY 777'
  };

  function mergeStrings(over) {
    var out = {}, k;
    for (k in STRINGS) if (Object.prototype.hasOwnProperty.call(STRINGS, k)) out[k] = STRINGS[k];
    if (over) for (k in over) if (Object.prototype.hasOwnProperty.call(over, k)) out[k] = over[k];
    return out;
  }

  var SYMBOLS = [
    { id: 'seven',   name: 'Seven',   weight: 2 },
    { id: 'diamond', name: 'Diamond', weight: 5 },
    { id: 'bell',    name: 'Bell',    weight: 8 },
    { id: 'bar',     name: 'Bar',     weight: 10 },
    { id: 'cherry',  name: 'Cherry',  weight: 12 },
    { id: 'lemon',   name: 'Lemon',   weight: 14 },
    { id: 'grape',   name: 'Grape',   weight: 14 }
  ];

  var SYMBOL_BY_ID = {};
  SYMBOLS.forEach(function (s) { SYMBOL_BY_ID[s.id] = s; });

  // Multipliers of the line bet. Two sevens on a line pays the pair rate.
  var PAYS = {
    seven: 350, diamond: 140, bell: 70, bar: 45,
    cherry: 27, lemon: 18, grape: 14
  };
  var PAIR_SEVEN = 9;

  var LINES = [
    { id: 1, cells: [[0, 0], [1, 0], [2, 0]] },  // top row
    { id: 2, cells: [[0, 1], [1, 1], [2, 1]] },  // middle row
    { id: 3, cells: [[0, 2], [1, 2], [2, 2]] },  // bottom row
    { id: 4, cells: [[0, 0], [0, 1], [0, 2]] },  // left column
    { id: 5, cells: [[1, 0], [1, 1], [1, 2]] },  // middle column
    { id: 6, cells: [[2, 0], [2, 1], [2, 2]] },  // right column
    { id: 7, cells: [[0, 0], [1, 1], [2, 2]] },  // diagonal
    { id: 8, cells: [[0, 2], [1, 1], [2, 0]] }   // anti-diagonal
  ];

  var BET_LEVELS = [1, 2, 5, 10, 20];
  var JACKPOT_START = 5000;
  var JACKPOT_CONTRIBUTION = 0.015;

  /* ---------------------------------------------------------------- symbols */

  function svgSeven() {
    return '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<defs><linearGradient id="s7g" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#ff9a86"/><stop offset=".38" stop-color="#f0301f"/>' +
      '<stop offset="1" stop-color="#7d0a10"/></linearGradient></defs>' +
      '<text x="50" y="82" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900"' +
      ' font-size="92" fill="url(#s7g)" stroke="#fff6e2" stroke-width="7" paint-order="stroke"' +
      ' stroke-linejoin="round">7</text>' +
      '<text x="50" y="82" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900"' +
      ' font-size="92" fill="none" stroke="#3d0407" stroke-width="1.2" opacity=".45">7</text>' +
      '</svg>';
  }

  function svgDiamond() {
    return '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<defs><linearGradient id="sdg" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#d9fbff"/><stop offset=".45" stop-color="#4fd8f5"/><stop offset="1" stop-color="#1178b8"/></linearGradient></defs>' +
      '<path d="M50 8 L86 40 L50 94 L14 40 Z" fill="url(#sdg)" stroke="#eafcff" stroke-width="1.5" stroke-opacity=".65"/>' +
      '<path d="M50 8 L64 40 L50 94 L36 40 Z" fill="#fff" opacity=".22"/>' +
      '<path d="M14 40 L86 40" stroke="#fff" stroke-width="1.4" opacity=".45"/>' +
      '<path d="M50 8 L36 40 L14 40" fill="#fff" opacity=".18"/>' +
      '</svg>';
  }

  function svgBell() {
    return '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<defs><linearGradient id="sbg" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#f5c451"/><stop offset="1" stop-color="#a86c12"/></linearGradient></defs>' +
      '<path d="M50 14 c-4 0 -7 3 -7 6 -12 4 -19 15 -19 29 0 12 -4 17 -8 21 -2 2 -1 6 2 6 h64 c3 0 4 -4 2 -6 -4 -4 -8 -9 -8 -21 0 -14 -7 -25 -19 -29 0 -3 -3 -6 -7 -6z" fill="url(#sbg)" stroke="#7a4a08" stroke-width="1.6"/>' +
      '<path d="M38 30 c-6 5 -9 12 -9 20" stroke="#fff" stroke-width="3" opacity=".5" fill="none" stroke-linecap="round"/>' +
      '<circle cx="50" cy="82" r="7" fill="url(#sbg)" stroke="#7a4a08" stroke-width="1.6"/>' +
      '<rect x="42" y="10" width="16" height="7" rx="3" fill="#f5c451" stroke="#7a4a08" stroke-width="1.4"/>' +
      '</svg>';
  }

  function svgBar() {
    return '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<defs><linearGradient id="srg" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#fff6d6"/><stop offset=".5" stop-color="#eeb836"/><stop offset="1" stop-color="#9c6410"/></linearGradient></defs>' +
      '<rect x="10" y="34" width="80" height="32" rx="6" fill="url(#srg)" stroke="#6d4406" stroke-width="1.8"/>' +
      '<rect x="16" y="39" width="68" height="8" rx="4" fill="#fff" opacity=".35"/>' +
      '<text x="50" y="60" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-size="21" letter-spacing="2" fill="#5c3a04">BAR</text>' +
      '<path d="M10 50 h80" stroke="#6d4406" stroke-width="1" opacity=".35"/>' +
      '</svg>';
  }

  function svgCherry() {
    return '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<defs><radialGradient id="scg" cx=".35" cy=".3" r=".8">' +
      '<stop offset="0" stop-color="#ff9d8f"/><stop offset=".55" stop-color="#e01b2b"/><stop offset="1" stop-color="#7d0410"/></radialGradient></defs>' +
      '<path d="M52 62 C50 40 46 26 34 16" stroke="#3f7d3a" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<path d="M64 64 C66 44 70 32 78 22" stroke="#3f7d3a" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<path d="M60 20 c10 -8 22 -6 26 0 -8 8 -20 8 -26 0z" fill="#54a84c"/>' +
      '<circle cx="40" cy="72" r="16" fill="url(#scg)"/>' +
      '<circle cx="68" cy="74" r="15" fill="url(#scg)"/>' +
      '<ellipse cx="35" cy="66" rx="4" ry="3" fill="#fff" opacity=".55"/>' +
      '<ellipse cx="63" cy="68" rx="3.5" ry="2.6" fill="#fff" opacity=".5"/>' +
      '</svg>';
  }

  function svgLemon() {
    return '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<defs><radialGradient id="slg" cx=".35" cy=".3" r=".85">' +
      '<stop offset="0" stop-color="#fff9b0"/><stop offset=".5" stop-color="#f5d321"/><stop offset="1" stop-color="#a8820a"/></radialGradient></defs>' +
      '<ellipse cx="50" cy="56" rx="30" ry="25" fill="url(#slg)" stroke="#8d6b06" stroke-width="1.4"/>' +
      '<path d="M50 30 c2 -6 6 -9 12 -10 -1 7 -5 10 -12 10z" fill="#54a84c"/>' +
      '<ellipse cx="40" cy="47" rx="9" ry="5" fill="#fff" opacity=".5" transform="rotate(-20 40 47)"/>' +
      '</svg>';
  }

  function svgGrape() {
    return '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<defs><radialGradient id="sgg" cx=".35" cy=".3" r=".85">' +
      '<stop offset="0" stop-color="#d9b6ff"/><stop offset=".5" stop-color="#7b3fc4"/><stop offset="1" stop-color="#3b1166"/></radialGradient></defs>' +
      '<path d="M50 26 c-2 -8 4 -14 12 -16 0 8 -5 14 -12 16z" fill="#54a84c"/>' +
      '<g fill="url(#sgg)">' +
      '<circle cx="50" cy="40" r="10"/><circle cx="36" cy="50" r="10"/><circle cx="64" cy="50" r="10"/>' +
      '<circle cx="50" cy="58" r="10"/><circle cx="38" cy="68" r="9"/><circle cx="62" cy="68" r="9"/><circle cx="50" cy="78" r="9"/>' +
      '</g></svg>';
  }

  var SPEAKER_ON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">' +
    '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/>' +
    '<path d="M16.2 8.6a4.8 4.8 0 010 6.8M18.8 6a8.2 8.2 0 010 12" stroke="currentColor"' +
    ' stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>';
  var SPEAKER_OFF = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">' +
    '<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" opacity=".55"/>' +
    '<path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" stroke-width="1.8"' +
    ' stroke-linecap="round" fill="none"/></svg>';

  var ART = {
    seven: svgSeven, diamond: svgDiamond, bell: svgBell, bar: svgBar,
    cherry: svgCherry, lemon: svgLemon, grape: svgGrape
  };

  function symbolMarkup(id) {
    return ART[id] ? ART[id]() : '';
  }

  /* ------------------------------------------------------------------ styles */

  var CSS = [
    '.s7-root{--s7-cell:88px;--s7-gold:#f5c451;--s7-gold-2:#a8740f;--s7-ink:#f6f1e4;',
    '  font-family:"KMR Melange Grotesk",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;',
    '  color:var(--s7-ink);max-width:520px;margin:0 auto;box-sizing:border-box;}',
    '.s7-root *{box-sizing:border-box;}',
    '.s7-machine{position:relative;border-radius:22px;padding:14px 14px 16px;',
    '  background:radial-gradient(120% 90% at 50% 0%,#222c52 0%,#141a33 46%,#0a0d1c 100%);',
    '  border:1px solid rgba(245,196,81,.38);',
    '  box-shadow:0 18px 40px rgba(6,8,18,.55),inset 0 1px 0 rgba(255,255,255,.14);}',
    '.s7-machine:before{content:"";position:absolute;inset:6px;border-radius:16px;border:1px solid rgba(245,196,81,.16);pointer-events:none;}',
    '.s7-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;}',
    '.s7-jackpot{display:flex;flex-direction:column;line-height:1.05;}',
    '.s7-jp-label{font-size:10px;letter-spacing:.22em;color:rgba(246,241,228,.6);}',
    '.s7-jp-value{font-size:20px;font-weight:700;letter-spacing:.02em;color:#ffe9a8;',
    '  text-shadow:0 0 14px rgba(245,196,81,.55);font-variant-numeric:tabular-nums;}',
    '.s7-sound{appearance:none;width:38px;height:38px;border-radius:50%;cursor:pointer;',
    '  background:rgba(255,255,255,.06);border:1px solid rgba(245,196,81,.3);color:#ffe9a8;font-size:16px;}',
    '.s7-window{position:relative;border-radius:16px;padding:8px;overflow:hidden;',
    '  background:linear-gradient(180deg,#060a16,#0d1428 60%,#060a16);',
    '  border:1px solid rgba(245,196,81,.45);box-shadow:inset 0 0 22px rgba(0,0,0,.75);}',
    '.s7-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;}',
    '.s7-reel{position:relative;height:calc(var(--s7-cell) * 3);overflow:hidden;border-radius:10px;',
    '  background:linear-gradient(180deg,#151d3a,#0b1020);box-shadow:inset 0 6px 14px rgba(0,0,0,.6),inset 0 -6px 14px rgba(0,0,0,.6);}',
    '.s7-strip{transform:translateY(0);}',
    '.s7-cell{height:var(--s7-cell);display:flex;align-items:center;justify-content:center;padding:7%;}',
    '.s7-cell svg{width:100%;height:100%;filter:drop-shadow(0 3px 4px rgba(0,0,0,.55));}',
    '.s7-reel.s7-spinning .s7-cell svg{filter:blur(1.4px) brightness(1.05);}',
    '.s7-reel.s7-landed{animation:s7-land .22s ease-out;}',
    '@keyframes s7-land{0%{transform:translateY(-4px)}60%{transform:translateY(2px)}100%{transform:translateY(0)}}',
    '.s7-lines{position:absolute;inset:8px;pointer-events:none;}',
    '.s7-lines svg{width:100%;height:100%;overflow:visible;}',
    '.s7-line{fill:none;stroke:#ffe9a8;stroke-width:3.5;stroke-linecap:round;opacity:0;',
    '  filter:drop-shadow(0 0 6px rgba(255,215,120,.95));}',
    '.s7-line.s7-on{animation:s7-line 1.1s ease-in-out infinite;}',
    '@keyframes s7-line{0%,100%{opacity:.25}50%{opacity:1}}',
    '.s7-win-pop{height:30px;margin-top:8px;display:flex;align-items:center;justify-content:center;',
    '  pointer-events:none;opacity:0;transition:opacity .18s ease;}',
    '.s7-win-pop.s7-show{opacity:1;}',
    '.s7-win-pop span{padding:4px 16px;border-radius:999px;font-size:16px;font-weight:700;',
    '  letter-spacing:.04em;color:#2a1a00;background:linear-gradient(180deg,#ffe9a8,#f5c451);',
    '  box-shadow:0 6px 20px rgba(245,196,81,.45);}',
    '.s7-win-pop.s7-show span{animation:s7-pop .45s cubic-bezier(.2,1.5,.4,1) both;}',
    '@keyframes s7-pop{0%{transform:scale(.6)}70%{transform:scale(1.08)}100%{transform:scale(1)}}',
    '.s7-hud{display:flex;gap:10px;margin:12px 0 10px;}',
    '.s7-stat{flex:1;display:flex;flex-direction:column;gap:2px;padding:8px 12px;border-radius:12px;',
    '  background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09);}',
    '.s7-stat span{font-size:9px;letter-spacing:.2em;color:rgba(246,241,228,.55);}',
    '.s7-stat strong{font-size:19px;font-variant-numeric:tabular-nums;letter-spacing:.01em;}',
    '.s7-stat.s7-win strong{color:#ffe9a8;}',
    '.s7-betrow{display:flex;align-items:center;gap:10px;margin-bottom:12px;}',
    '.s7-step{width:46px;height:46px;border-radius:12px;font-size:22px;line-height:1;cursor:pointer;',
    '  color:var(--s7-ink);background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);}',
    '.s7-step:disabled{opacity:.35;cursor:default;}',
    '.s7-bet{flex:1;text-align:center;line-height:1.15;}',
    '.s7-bet span{display:block;font-size:9px;letter-spacing:.2em;color:rgba(246,241,228,.55);}',
    '.s7-bet strong{font-size:20px;font-variant-numeric:tabular-nums;}',
    '.s7-bet em{display:block;font-style:normal;font-size:11px;color:rgba(246,241,228,.6);}',
    '.s7-spin{width:100%;height:56px;border:0;border-radius:14px;cursor:pointer;font-size:17px;',
    '  font-weight:700;letter-spacing:.18em;color:#2a1a00;',
    '  background:linear-gradient(180deg,#ffe9a8,#f5c451 55%,#d29b1c);',
    '  box-shadow:0 10px 24px rgba(245,196,81,.32),inset 0 1px 0 rgba(255,255,255,.7);',
    '  transition:transform .08s ease,filter .15s ease;}',
    '.s7-spin:active{transform:translateY(1px) scale(.995);}',
    '.s7-spin:disabled{filter:grayscale(.45) brightness(.85);cursor:default;box-shadow:none;}',
    '.s7-pay{margin-top:12px;border-top:1px solid rgba(255,255,255,.1);padding-top:10px;}',
    '.s7-pay summary{cursor:pointer;font-size:12px;letter-spacing:.14em;color:rgba(246,241,228,.72);list-style:none;}',
    '.s7-pay summary::-webkit-details-marker{display:none;}',
    '.s7-pay summary:after{content:" +";}',
    '.s7-pay[open] summary:after{content:" –";}',
    '.s7-pay-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:4px 14px;margin-top:10px;font-size:12px;}',
    '.s7-pay-grid div{display:flex;align-items:center;gap:6px;color:rgba(246,241,228,.8);}',
    '.s7-pay-grid svg{width:22px;height:22px;flex:none;}',
    '.s7-pay-grid b{margin-left:auto;color:#ffe9a8;font-weight:600;}',
    '.s7-note{margin-top:10px;font-size:11px;line-height:1.5;color:rgba(246,241,228,.5);}',
    '.s7-coin{position:absolute;width:10px;height:10px;border-radius:50%;pointer-events:none;',
    '  background:radial-gradient(circle at 35% 30%,#fff6d6,#f5c451 55%,#a8740f);}',
    '@media (max-width:380px){.s7-machine{padding:12px 10px 14px}.s7-jp-value{font-size:17px}}',
    '@media (prefers-reduced-motion:reduce){.s7-line.s7-on{animation:none;opacity:1}}'
  ].join('\n');

  function ensureStyles(doc) {
    if (doc.getElementById('s7-style')) return;
    var style = doc.createElement('style');
    style.id = 's7-style';
    style.textContent = CSS;
    doc.head.appendChild(style);
  }

  /* ------------------------------------------------------------------- sound */

  function Sound(on) {
    this.on = on !== false;
    this.ctx = null;
  }

  Sound.prototype.context = function () {
    if (!this.on) return null;
    if (!this.ctx) {
      var Ctx = global.AudioContext || global.webkitAudioContext;
      if (!Ctx) return null;
      try { this.ctx = new Ctx(); } catch (e) { return null; }
    }
    if (this.ctx.state === 'suspended' && this.ctx.resume) this.ctx.resume();
    return this.ctx;
  };

  Sound.prototype.tone = function (freq, dur, type, gain, delay, slideTo) {
    var ctx = this.context();
    if (!ctx) return;
    var t0 = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.16, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  };

  Sound.prototype.noise = function (dur, gain, delay, filterHz) {
    var ctx = this.context();
    if (!ctx) return;
    var t0 = ctx.currentTime + (delay || 0);
    var frames = Math.floor(ctx.sampleRate * dur);
    var buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    var src = ctx.createBufferSource();
    src.buffer = buffer;
    var bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = filterHz || 1200;
    bp.Q.value = 0.9;
    var g = ctx.createGain();
    g.gain.value = gain || 0.12;
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(t0);
  };

  Sound.prototype.click = function () { this.tone(300, 0.05, 'square', 0.07); };
  Sound.prototype.start = function () {
    this.tone(220, 0.32, 'sawtooth', 0.09, 0, 90);
    this.noise(0.3, 0.07, 0, 1800);
  };
  Sound.prototype.tick = function (pitch) { this.tone(pitch || 880, 0.035, 'square', 0.05); };
  Sound.prototype.stop = function () {
    this.tone(150, 0.13, 'sine', 0.14, 0, 70);
    this.noise(0.08, 0.08, 0, 500);
  };
  Sound.prototype.win = function (big) {
    var notes = big ? [523, 659, 784, 1047, 1319, 1568] : [523, 659, 784, 1047];
    for (var i = 0; i < notes.length; i++) this.tone(notes[i], 0.16, 'triangle', 0.13, i * 0.085);
    if (big) this.noise(0.5, 0.06, 0.1, 3200);
  };
  Sound.prototype.jackpot = function () {
    var seq = [392, 523, 659, 784, 1047, 1319, 1568, 2093];
    for (var i = 0; i < seq.length; i++) this.tone(seq[i], 0.24, 'triangle', 0.15, i * 0.11);
    this.noise(0.9, 0.08, 0.05, 4200);
  };
  Sound.prototype.error = function () { this.tone(180, 0.18, 'sawtooth', 0.1, 0, 110); };

  /* ------------------------------------------------------------------ helpers */

  function fmt(n) {
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function weightedPick(rng) {
    var total = 0, i;
    for (i = 0; i < SYMBOLS.length; i++) total += SYMBOLS[i].weight;
    var roll = rng() * total;
    for (i = 0; i < SYMBOLS.length; i++) {
      roll -= SYMBOLS[i].weight;
      if (roll <= 0) return SYMBOLS[i].id;
    }
    return SYMBOLS[SYMBOLS.length - 1].id;
  }

  function randomGrid(rng) {
    var grid = [[], [], []];
    for (var c = 0; c < 3; c++) {
      for (var r = 0; r < 3; r++) grid[c][r] = weightedPick(rng);
    }
    return grid;
  }

  function evaluate(grid, lineBet) {
    var wins = [];
    var total = 0;
    LINES.forEach(function (line) {
      var ids = line.cells.map(function (cell) { return grid[cell[0]][cell[1]]; });
      var amount = 0, symbol = null, kind = '';
      if (ids[0] === ids[1] && ids[1] === ids[2]) {
        symbol = ids[0];
        amount = (PAYS[symbol] || 0) * lineBet;
        kind = 'three';
      } else {
        var sevens = ids.filter(function (id) { return id === 'seven'; }).length;
        if (sevens === 2) { symbol = 'seven'; amount = PAIR_SEVEN * lineBet; kind = 'pair'; }
      }
      if (amount > 0) {
        wins.push({ line: line.id, cells: line.cells, symbol: symbol, kind: kind, amount: amount });
        total += amount;
      }
    });
    return { wins: wins, total: total };
  }

  function middleRowIsJackpot(grid) {
    return grid[0][1] === 'seven' && grid[1][1] === 'seven' && grid[2][1] === 'seven';
  }

  /* ---------------------------------------------------------------- demo api */

  function createDemoApi(startBalance) {
    var balance = startBalance == null ? 1000 : startBalance;
    var jackpot = JACKPOT_START;
    return {
      demo: true,
      session: function () {
        return Promise.resolve({ balance: balance, jackpot: jackpot, currency: 'credits' });
      },
      spin: function (req) {
        if (balance < req.stake) balance += 1000;
        var grid = randomGrid(Math.random);
        var result = evaluate(grid, req.bet);
        var jackpotWon = middleRowIsJackpot(grid);
        var payout = result.total + (jackpotWon ? jackpot : 0);
        balance = balance - req.stake + payout;
        jackpot = jackpotWon ? JACKPOT_START : jackpot + Math.round(req.stake * JACKPOT_CONTRIBUTION);
        return Promise.resolve({
          grid: grid,
          wins: result.wins,
          totalWin: payout,
          balance: balance,
          jackpot: jackpot,
          jackpotWon: jackpotWon
        });
      }
    };
  }


  /* ---------------------------------------------------------------- themes */

  var THEMES = {};

  THEMES.vegas = [
    '.s7-theme-vegas{--s7-gold:#f0c25a;--s7-ink:#fff7e6;}',
    '.s7-theme-vegas .s7-machine{background:radial-gradient(125% 110% at 50% -18%,#a82232 0%,#7c1220 42%,#4a0a13 78%,#2c0509 100%);',
    '  border:2px solid #e0ad4d;border-radius:26px;padding:18px 16px 16px;',
    '  box-shadow:0 26px 50px rgba(48,4,10,.55),inset 0 1px 0 rgba(255,226,170,.35),inset 0 0 0 3px rgba(255,214,150,.10);}',
    '.s7-theme-vegas .s7-machine:before{content:"";position:absolute;left:16px;right:16px;top:7px;height:6px;',
    '  background-image:radial-gradient(circle at 3px 3px,#ffeeb8 0 2.1px,rgba(255,214,140,.35) 2.6px,transparent 3px);',
    '  background-size:12px 6px;background-repeat:repeat-x;opacity:.95;}',
    '.s7-theme-vegas .s7-machine:after{content:"";position:absolute;inset:9px;border-radius:18px;',
    '  border:1px solid rgba(255,214,150,.18);pointer-events:none;}',
    '.s7-theme-vegas .s7-top{margin-bottom:12px;padding:0 4px;}',
    '.s7-theme-vegas .s7-jp-label{font-size:10px;letter-spacing:.3em;color:rgba(255,238,200,.72);font-weight:700;}',
    '.s7-theme-vegas .s7-jp-value{font-size:23px;font-weight:800;letter-spacing:.02em;color:#ffe6a8;',
    '  text-shadow:0 1px 0 #8a5a10,0 0 18px rgba(255,206,110,.55);}',
    '.s7-theme-vegas .s7-sound{background:rgba(255,232,190,.10);border:1px solid rgba(255,214,150,.42);color:#ffe6a8;}',
    '.s7-theme-vegas .s7-window{background:linear-gradient(180deg,#2a0509,#180305 60%,#2a0509);border:2px solid #e0ad4d;',
    '  border-radius:16px;padding:8px;box-shadow:inset 0 0 26px rgba(0,0,0,.85),inset 0 1px 0 rgba(255,220,160,.18);}',
    '.s7-theme-vegas .s7-reel{background:transparent;box-shadow:none;border-radius:12px;}',
    '.s7-theme-vegas .s7-cell{border:3px solid transparent;border-radius:11px;padding:6%;',
    '  background:linear-gradient(180deg,#fffdf6 0%,#f7edd6 62%,#ecdcbb 100%) padding-box;',
    '  box-shadow:inset 0 -3px 0 rgba(138,96,32,.22),inset 0 1px 0 #fff;}',
    '.s7-theme-vegas .s7-cell svg{filter:drop-shadow(0 1px 1px rgba(90,50,10,.25));}',
    '.s7-theme-vegas .s7-hud{gap:12px;margin:14px 0 12px;}',
    '.s7-theme-vegas .s7-stat{background:linear-gradient(180deg,rgba(255,232,190,.10),rgba(255,232,190,.04));',
    '  border:1px solid rgba(255,214,150,.30);border-radius:12px;padding:9px 13px;}',
    '.s7-theme-vegas .s7-stat span{font-size:9px;letter-spacing:.26em;color:rgba(255,238,200,.66);font-weight:700;}',
    '.s7-theme-vegas .s7-stat strong{font-size:21px;font-weight:800;color:#fff8ea;}',
    '.s7-theme-vegas .s7-stat.s7-win strong{color:#ffe6a8;}',
    '.s7-theme-vegas .s7-step{background:linear-gradient(180deg,#a82232,#6d0f1b);border:1px solid #e0ad4d;',
    '  color:#ffe6a8;font-weight:700;border-radius:12px;}',
    '.s7-theme-vegas .s7-bet span{color:rgba(255,238,200,.66);font-weight:700;letter-spacing:.26em;}',
    '.s7-theme-vegas .s7-bet strong{font-size:21px;font-weight:800;color:#fff8ea;}',
    '.s7-theme-vegas .s7-bet em{color:rgba(255,238,200,.62);}',
    '.s7-theme-vegas .s7-spin{height:60px;border-radius:14px;font-size:18px;font-weight:800;letter-spacing:.24em;',
    '  color:#3d1405;background:linear-gradient(180deg,#fff0bd 0%,#f0c25a 42%,#d09a2c 78%,#b8831f 100%);',
    '  border:2px solid #ffe6a8;box-shadow:0 12px 26px rgba(120,20,20,.45),inset 0 2px 0 rgba(255,255,255,.85),inset 0 -4px 8px rgba(150,95,10,.35);}',
    '.s7-theme-vegas .s7-spin:disabled{background:linear-gradient(180deg,#b9a273,#8d7443);border-color:rgba(255,230,168,.4);color:#4a3a1c;}',
    '.s7-theme-vegas .s7-win-pop span{background:linear-gradient(180deg,#fff0bd,#f0c25a);color:#3d1405;border:1px solid #ffe6a8;',
    '  box-shadow:0 8px 22px rgba(120,20,20,.45);font-weight:800;letter-spacing:.08em;}',
    '.s7-theme-vegas .s7-win-pop.s7-idle span{background:none;border:0;box-shadow:none;color:rgba(255,238,200,.45);',
    '  font-weight:700;letter-spacing:.24em;font-size:10px;}',
    '.s7-theme-vegas .s7-line{stroke:#ffe6a8;stroke-width:4;filter:drop-shadow(0 0 8px rgba(255,206,110,.95));}',
    '.s7-theme-vegas .s7-pay{border-top:1px solid rgba(255,214,150,.22);}',
    '.s7-theme-vegas .s7-pay summary{color:rgba(255,238,200,.75);font-weight:700;letter-spacing:.18em;}',
    '.s7-theme-vegas .s7-pay-grid{color:rgba(255,244,222,.85);}',
    '.s7-theme-vegas .s7-pay-grid b{color:#ffe6a8;}',
    '.s7-theme-vegas .s7-note{color:rgba(255,238,200,.52);}'
  ].join('\n');

  THEMES.neon = [
    '.s7-theme-neon{--s7-ink:#e9f6ff;}',
    '.s7-theme-neon .s7-machine{background:linear-gradient(180deg,rgba(13,20,38,.92),rgba(6,9,18,.96));',
    '  border:1px solid rgba(94,242,255,.32);border-radius:20px;padding:16px 16px 18px;',
    '  box-shadow:0 0 0 1px rgba(255,62,165,.10),0 24px 60px rgba(0,0,0,.6),inset 0 1px 0 rgba(94,242,255,.14);}',
    '.s7-theme-neon .s7-machine:before{content:"";position:absolute;inset:0;border-radius:20px;pointer-events:none;',
    '  background:linear-gradient(135deg,rgba(94,242,255,.10),transparent 38%,transparent 62%,rgba(255,62,165,.10));}',
    '.s7-theme-neon .s7-machine:after{content:"";position:absolute;left:22px;right:22px;top:0;height:1px;',
    '  background:linear-gradient(90deg,transparent,rgba(94,242,255,.85),transparent);}',
    '.s7-theme-neon .s7-top{margin-bottom:14px;}',
    '.s7-theme-neon .s7-jp-label{font-size:9px;letter-spacing:.42em;color:rgba(94,242,255,.72);font-weight:600;}',
    '.s7-theme-neon .s7-jp-value{font-size:24px;font-weight:700;letter-spacing:.06em;color:#dff9ff;',
    '  text-shadow:0 0 18px rgba(94,242,255,.65),0 0 42px rgba(94,242,255,.30);}',
    '.s7-theme-neon .s7-sound{background:rgba(94,242,255,.06);border:1px solid rgba(94,242,255,.35);color:#9ff4ff;}',
    '.s7-theme-neon .s7-window{background:rgba(4,8,16,.85);border:1px solid rgba(94,242,255,.22);border-radius:14px;padding:8px;',
    '  box-shadow:inset 0 0 30px rgba(0,0,0,.9),0 0 24px rgba(94,242,255,.07);}',
    '.s7-theme-neon .s7-reel{background:transparent;box-shadow:none;}',
    '.s7-theme-neon .s7-cell{border:3px solid transparent;border-radius:9px;padding:7%;',
    '  background:linear-gradient(180deg,rgba(20,30,54,.95),rgba(9,14,28,.95)) padding-box;',
    '  box-shadow:inset 0 0 0 1px rgba(94,242,255,.13);}',
    '.s7-theme-neon .s7-cell svg{filter:drop-shadow(0 0 6px rgba(94,242,255,.25)) drop-shadow(0 0 14px rgba(255,62,165,.18));}',
    '.s7-theme-neon .s7-hud{gap:12px;margin:16px 0 12px;}',
    '.s7-theme-neon .s7-stat{background:rgba(94,242,255,.04);border:1px solid rgba(94,242,255,.18);border-radius:10px;padding:10px 13px;}',
    '.s7-theme-neon .s7-stat span{font-size:9px;letter-spacing:.34em;color:rgba(94,242,255,.62);font-weight:600;}',
    '.s7-theme-neon .s7-stat strong{font-size:22px;font-weight:600;letter-spacing:.03em;color:#f2fbff;}',
    '.s7-theme-neon .s7-stat.s7-win strong{color:#ff9ad2;text-shadow:0 0 14px rgba(255,62,165,.55);}',
    '.s7-theme-neon .s7-step{background:rgba(94,242,255,.06);border:1px solid rgba(94,242,255,.30);color:#9ff4ff;border-radius:10px;}',
    '.s7-theme-neon .s7-bet span{color:rgba(94,242,255,.62);letter-spacing:.34em;font-weight:600;}',
    '.s7-theme-neon .s7-bet strong{font-size:22px;font-weight:600;color:#f2fbff;}',
    '.s7-theme-neon .s7-bet em{color:rgba(180,220,235,.55);}',
    '.s7-theme-neon .s7-spin{height:58px;border-radius:12px;font-size:16px;font-weight:700;letter-spacing:.3em;color:#04070e;',
    '  background:linear-gradient(100deg,#5ef2ff 0%,#8fd6ff 45%,#ff3ea5 100%);border:0;',
    '  box-shadow:0 0 26px rgba(94,242,255,.35),0 0 46px rgba(255,62,165,.25),inset 0 1px 0 rgba(255,255,255,.6);}',
    '.s7-theme-neon .s7-spin:disabled{background:rgba(94,242,255,.12);color:rgba(94,242,255,.45);box-shadow:none;}',
    '.s7-theme-neon .s7-win-pop span{background:rgba(255,62,165,.14);border:1px solid rgba(255,62,165,.55);color:#ffd9ec;',
    '  font-weight:700;letter-spacing:.16em;box-shadow:0 0 22px rgba(255,62,165,.35);}',
    '.s7-theme-neon .s7-win-pop.s7-idle span{background:none;border:0;box-shadow:none;color:rgba(94,242,255,.40);',
    '  letter-spacing:.34em;font-size:9px;font-weight:600;}',
    '.s7-theme-neon .s7-line{stroke:#5ef2ff;stroke-width:3;filter:drop-shadow(0 0 8px rgba(94,242,255,.95));}',
    '.s7-theme-neon .s7-pay{border-top:1px solid rgba(94,242,255,.16);}',
    '.s7-theme-neon .s7-pay summary{color:rgba(94,242,255,.70);letter-spacing:.24em;font-weight:600;}',
    '.s7-theme-neon .s7-pay-grid{color:rgba(214,238,250,.80);}',
    '.s7-theme-neon .s7-pay-grid b{color:#9ff4ff;}',
    '.s7-theme-neon .s7-note{color:rgba(160,200,220,.45);}'
  ].join('\n');

  THEMES.premium = [
    '.s7-theme-premium{--s7-ink:#103b2d;}',
    '.s7-theme-premium .s7-machine{background:#ffffff;border:1px solid #e6e0d2;border-radius:22px;padding:22px 20px 20px;',
    '  box-shadow:0 1px 2px rgba(16,59,45,.05),0 14px 34px rgba(16,59,45,.07);}',
    '.s7-theme-premium .s7-machine:before{content:"";position:absolute;left:20px;right:20px;top:0;height:3px;',
    '  border-radius:0 0 3px 3px;background:#103b2d;opacity:.9;}',
    '.s7-theme-premium .s7-top{margin-bottom:18px;align-items:flex-end;}',
    '.s7-theme-premium .s7-jp-label{font-size:9px;letter-spacing:.28em;color:#8a958e;font-weight:600;}',
    '.s7-theme-premium .s7-jp-value{font-size:24px;font-weight:600;letter-spacing:-.01em;color:#103b2d;',
    '  border-bottom:2px solid #d8bd86;padding-bottom:3px;font-variant-numeric:tabular-nums;}',
    '.s7-theme-premium .s7-sound{background:#fff;border:1px solid #e6e0d2;color:#103b2d;width:36px;height:36px;}',
    '.s7-theme-premium .s7-window{background:#faf7f0;border:1px solid #ece6d8;border-radius:16px;padding:10px;box-shadow:none;}',
    '.s7-theme-premium .s7-grid{gap:8px;}',
    '.s7-theme-premium .s7-reel{background:transparent;box-shadow:none;border-radius:12px;}',
    '.s7-theme-premium .s7-cell{border:4px solid transparent;border-radius:14px;padding:8%;',
    '  background:linear-gradient(180deg,#ffffff,#fdfbf5) padding-box;box-shadow:inset 0 0 0 1px #ece5d6;}',
    '.s7-theme-premium .s7-cell svg{filter:none;}',
    '.s7-theme-premium .s7-hud{gap:14px;margin:18px 0 16px;}',
    '.s7-theme-premium .s7-stat{background:#faf8f2;border:1px solid #ece6d8;border-radius:12px;padding:11px 14px;}',
    '.s7-theme-premium .s7-stat span{font-size:9px;letter-spacing:.24em;color:#8a958e;font-weight:600;}',
    '.s7-theme-premium .s7-stat strong{font-size:22px;font-weight:600;color:#103b2d;font-variant-numeric:tabular-nums;}',
    '.s7-theme-premium .s7-stat.s7-win strong{color:#b4892f;}',
    '.s7-theme-premium .s7-step{background:#fff;border:1px solid #ded7c7;color:#103b2d;border-radius:12px;width:48px;height:48px;}',
    '.s7-theme-premium .s7-bet span{color:#8a958e;letter-spacing:.24em;font-weight:600;}',
    '.s7-theme-premium .s7-bet strong{font-size:22px;font-weight:600;color:#103b2d;font-variant-numeric:tabular-nums;}',
    '.s7-theme-premium .s7-bet em{color:#8a958e;}',
    '.s7-theme-premium .s7-spin{height:56px;border-radius:12px;font-size:15px;font-weight:600;letter-spacing:.2em;',
    '  color:#fdfaf3;background:#103b2d;border:0;box-shadow:none;}',
    '.s7-theme-premium .s7-spin:active{transform:none;background:#0b2c21;}',
    '.s7-theme-premium .s7-spin:disabled{background:#cfd6d1;color:#7d8a83;}',
    '.s7-theme-premium .s7-win-pop{height:34px;margin-top:10px;}',
    '.s7-theme-premium .s7-win-pop span{background:#fbf6e9;border:1px solid #d8bd86;color:#103b2d;box-shadow:none;',
    '  font-weight:600;letter-spacing:.14em;font-size:13px;padding:5px 14px;}',
    '.s7-theme-premium .s7-win-pop.s7-idle span{background:none;border:0;color:#a8b1ab;letter-spacing:.26em;font-size:9px;font-weight:600;}',
    '.s7-theme-premium .s7-line{stroke:#b4892f;stroke-width:3;filter:none;}',
    '.s7-theme-premium .s7-pay{border-top:1px solid #ece6d8;margin-top:16px;padding-top:14px;}',
    '.s7-theme-premium .s7-pay summary{color:#8a958e;letter-spacing:.2em;font-weight:600;font-size:11px;}',
    '.s7-theme-premium .s7-pay-grid{color:#42514a;gap:6px 16px;}',
    '.s7-theme-premium .s7-pay-grid b{color:#103b2d;}',
    '.s7-theme-premium .s7-note{color:#9aa39d;margin-top:12px;}'
  ].join('\n');

  THEMES.lucky = [
    '.s7-theme-lucky{--s7-gold:#f2c14e;--s7-ink:#fff3d6;}',
    '.s7-theme-lucky .s7-machine{position:relative;border-radius:26px;padding:12px 10px 16px;direction:inherit;',
    '  background:radial-gradient(140% 70% at 50% -18%,rgba(255,214,120,.20),rgba(255,214,120,0) 62%),radial-gradient(85% 45% at 50% 108%,rgba(0,0,0,.55),rgba(0,0,0,0) 70%),linear-gradient(180deg,#8d1726 0%,#711020 30%,#560b17 62%,#3d0710 100%);',
    '  border:2px solid #d9a63c;',
    '  box-shadow:0 34px 64px rgba(30,2,6,.62),0 0 0 6px rgba(60,6,12,.55),inset 0 2px 0 rgba(255,232,170,.42),inset 0 0 46px rgba(0,0,0,.42);}',
    '.s7-theme-lucky .s7-machine:before{content:"";position:absolute;inset:0;border-radius:26px;pointer-events:none;z-index:1;',
    '  background-image:radial-gradient(circle at 50% 50%,rgba(255,255,255,.07) 0 1px,rgba(0,0,0,0) 1.6px);',
    '  background-size:5px 5px;opacity:.5;mix-blend-mode:screen;}',
    '.s7-theme-lucky .s7-machine:after{content:"";position:absolute;inset:7px;border-radius:20px;pointer-events:none;z-index:1;',
    '  border:1px solid rgba(255,214,130,.22);}',
    '.s7-theme-lucky .lk-topstrip{position:relative;z-index:2;display:flex;align-items:center;justify-content:space-between;gap:8px;margin:2px 2px 10px;}',
    '.s7-theme-lucky .lk-chip{display:flex;align-items:center;gap:6px;padding:6px 10px;border-radius:11px;',
    '  background:linear-gradient(180deg,rgba(20,6,10,.58),rgba(20,6,10,.3));border:1px solid rgba(242,193,78,.42);',
    '  box-shadow:inset 0 1px 0 rgba(255,232,170,.18);}',
    '.s7-theme-lucky .lk-chip span{font-size:8.5px;letter-spacing:.14em;color:rgba(255,236,196,.68);font-weight:700;}',
    '.s7-theme-lucky .lk-chip strong{font-size:13px;font-weight:800;color:#ffeec0;font-variant-numeric:tabular-nums;}',
    '.s7-theme-lucky .lk-coin{width:17px;height:17px;border-radius:50%;flex:0 0 auto;display:block;',
    '  background:radial-gradient(circle at 34% 28%,#fff6cf,#efc45f 58%,#a9791c);',
    '  box-shadow:inset 0 0 0 1px rgba(120,80,10,.55),0 0 10px rgba(255,206,110,.55);}',
    '.s7-theme-lucky .lk-gem{width:13px;height:13px;flex:0 0 auto;display:block;border-radius:3px;transform:rotate(45deg);',
    '  background:linear-gradient(135deg,#a9f0ff,#35b6e6 55%,#1b74b8);box-shadow:0 0 10px rgba(80,210,255,.65);}',
    '.s7-theme-lucky .s7-top{position:relative;z-index:2;margin:0 2px 8px;padding:0;align-items:flex-end;gap:8px;}',
    '.s7-theme-lucky .s7-jp-label{font-size:9px;letter-spacing:.2em;color:rgba(255,236,196,.72);font-weight:800;}',
    '.s7-theme-lucky .s7-jp-value{font-size:26px;font-weight:900;line-height:1.05;',
    '  background:linear-gradient(180deg,#fff6d2,#ffd772 45%,#d79a26 100%);-webkit-background-clip:text;background-clip:text;',
    '  color:transparent;filter:drop-shadow(0 2px 0 rgba(70,20,4,.5)) drop-shadow(0 0 16px rgba(255,196,90,.5));}',
    '.s7-theme-lucky .s7-sound{width:34px;height:34px;border-radius:50%;background:rgba(20,6,10,.5);',
    '  border:1px solid rgba(242,193,78,.5);color:#ffe6a8;}',
    '.s7-theme-lucky .lk-meters{position:relative;z-index:2;margin:0 2px 10px;}',
    '.s7-theme-lucky .lk-bar{height:7px;border-radius:6px;overflow:hidden;background:rgba(12,3,6,.7);',
    '  box-shadow:inset 0 1px 3px rgba(0,0,0,.85),0 0 0 1px rgba(242,193,78,.22);}',
    '.s7-theme-lucky .lk-bar i{display:block;height:100%;width:0;border-radius:6px;transition:width .5s ease;}',
    '.s7-theme-lucky .lk-jpbar{direction:rtl;} .s7-theme-lucky .lk-jpbar i{background:linear-gradient(90deg,#e0a52c,#ffd977 60%,#fff2c2);box-shadow:0 0 12px rgba(255,206,110,.9);}',
    '.s7-theme-lucky .lk-xprow{display:flex;align-items:center;gap:8px;margin-top:7px;direction:ltr;}',
    '.s7-theme-lucky .lk-xprow b{font-size:8.5px;letter-spacing:.12em;color:rgba(255,236,196,.7);font-weight:800;white-space:nowrap;}',
    '.s7-theme-lucky .lk-xpbar{flex:1 1 auto;height:5px;}',
    '.s7-theme-lucky .lk-xpbar i{width:72%;background:linear-gradient(90deg,#39d0ff,#7c6bff);box-shadow:0 0 10px rgba(110,190,255,.8);}',
    '.s7-theme-lucky .lk-xprow em{font-size:8px;color:rgba(255,236,196,.55);font-style:normal;white-space:nowrap;font-variant-numeric:tabular-nums;}',
    '.s7-theme-lucky .lk-title{position:relative;z-index:2;margin:0 auto 9px;text-align:center;font-size:21px;font-weight:900;letter-spacing:.1em;}',
    '.s7-theme-lucky .lk-title span{display:inline-block;padding:3px 18px 4px;border-radius:11px;color:#ffe6a8;',
    '  text-shadow:0 2px 0 #5c0d16,0 0 18px rgba(255,190,80,.7);',
    '  background:linear-gradient(180deg,rgba(255,214,130,.18),rgba(0,0,0,.28));',
    '  border:1px solid rgba(242,193,78,.55);box-shadow:inset 0 1px 0 rgba(255,236,180,.35),0 6px 16px rgba(0,0,0,.35);}',
    '.s7-theme-lucky .lk-frame{position:relative;z-index:2;padding:15px 33px;border-radius:16px;',
    '  border:2px solid #d9a63c;background-color:#3a0710;',
    '  background-image:radial-gradient(circle,#ffeec2 0 2.2px,rgba(255,206,120,.35) 2.9px,rgba(0,0,0,0) 3.3px),radial-gradient(circle,#ffeec2 0 2.2px,rgba(255,206,120,.35) 2.9px,rgba(0,0,0,0) 3.3px),radial-gradient(circle,#ffeec2 0 2.2px,rgba(255,206,120,.35) 2.9px,rgba(0,0,0,0) 3.3px),radial-gradient(circle,#ffeec2 0 2.2px,rgba(255,206,120,.35) 2.9px,rgba(0,0,0,0) 3.3px),linear-gradient(180deg,#4d0b16,#2c050c);',
    '  background-size:13px 13px,13px 13px,13px 13px,13px 13px,100% 100%;',
    '  background-position:0 4px,0 calc(100% - 4px),4px 0,calc(100% - 4px) 0,0 0;',
    '  background-repeat:repeat-x,repeat-x,repeat-y,repeat-y,no-repeat;',
    '  box-shadow:0 0 26px rgba(255,180,60,.26),inset 0 0 0 3px rgba(0,0,0,.35),inset 0 2px 0 rgba(255,232,170,.25);}',
    '.s7-theme-lucky .s7-window{position:relative;background:linear-gradient(180deg,#0e1220,#060810 55%,#0b0f1b);',
    '  border:1px solid rgba(242,193,78,.4);border-radius:11px;padding:6px;',
    '  box-shadow:inset 0 0 34px rgba(0,0,0,.95),0 1px 0 rgba(255,232,170,.16);}',
    '.s7-theme-lucky .s7-reel{background:transparent;box-shadow:none;border-radius:9px;}',
    '.s7-theme-lucky .s7-grid{gap:5px;}',
    '.s7-theme-lucky .s7-cell{border:1px solid rgba(242,193,78,.26);border-radius:9px;padding:4%;',
    '  background:linear-gradient(180deg,#1b2237 0%,#0d1220 55%,#161d2f 100%);',
    '  box-shadow:inset 0 0 14px rgba(0,0,0,.8),inset 0 1px 0 rgba(255,255,255,.09);}',
    '.s7-theme-lucky .s7-cell svg{filter:drop-shadow(0 2px 3px rgba(0,0,0,.6));}',
    '.s7-theme-lucky .lk-nums{position:absolute;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:5px;direction:ltr;}',
    '.s7-theme-lucky .lk-nums-l{left:9px;}',
    '.s7-theme-lucky .lk-nums-r{right:9px;}',
    '.s7-theme-lucky .lk-nums b{width:15px;height:15px;border-radius:50%;display:grid;place-items:center;font-size:8px;font-weight:800;',
    '  color:#ffe6a8;background:rgba(8,4,8,.65);border:1px solid rgba(242,193,78,.55);box-shadow:0 0 8px rgba(255,190,80,.25);}',
    '.s7-theme-lucky .s7-win-pop{height:38px;margin-top:10px;position:relative;z-index:2;}',
    '.s7-theme-lucky .s7-win-pop span{display:inline-block;padding:6px 20px;border-radius:11px;font-size:14px;font-weight:800;',
    '  color:#4a1004;background:linear-gradient(180deg,#fff2c6,#ffd166 50%,#e0a52c);',
    '  border:1px solid #ffeec2;box-shadow:0 8px 20px rgba(120,20,20,.5),inset 0 1px 0 #fff;}',
    '.s7-theme-lucky .s7-win-pop.s7-idle span{display:block;width:100%;box-sizing:border-box;padding:7px 10px;text-align:center;font-size:12.5px;font-weight:700;',
    '  color:#ffe6a8;background:linear-gradient(180deg,#7d1220,#4a0a13);border:1px solid rgba(242,193,78,.5);',
    '  box-shadow:inset 0 1px 0 rgba(255,232,170,.2);}',
    '.s7-theme-lucky .s7-hud{position:relative;z-index:2;gap:8px;margin:10px 0 9px;}',
    '.s7-theme-lucky .s7-stat{background:linear-gradient(180deg,rgba(255,222,150,.13),rgba(255,222,150,.04));',
    '  border:1px solid rgba(242,193,78,.4);border-radius:11px;padding:7px 12px;box-shadow:inset 0 1px 0 rgba(255,236,180,.16);}',
    '.s7-theme-lucky .s7-stat span{font-size:8px;letter-spacing:.16em;color:rgba(255,236,196,.62);font-weight:800;}',
    '.s7-theme-lucky .s7-stat strong{font-size:17px;font-weight:800;color:#fff6e2;font-variant-numeric:tabular-nums;}',
    '.s7-theme-lucky .s7-stat.s7-win strong{color:#ffdf95;}',
    '.s7-theme-lucky .s7-betrow{position:relative;z-index:2;gap:6px;padding:5px 6px;border-radius:13px;margin-bottom:10px;',
    '  background:linear-gradient(180deg,#7d1220,#4a0a13);border:1px solid rgba(242,193,78,.45);',
    '  box-shadow:inset 0 1px 0 rgba(255,232,170,.18),0 6px 14px rgba(0,0,0,.35);}',
    '.s7-theme-lucky .s7-step{width:40px;height:40px;border-radius:10px;font-size:19px;font-weight:800;color:#4a1004;',
    '  background:linear-gradient(180deg,#ffe9b0,#e8bb56 60%,#c99733);border:1px solid #ffe6a8;',
    '  box-shadow:inset 0 1px 0 #fff,0 3px 8px rgba(0,0,0,.35);}',
    '.s7-theme-lucky .s7-step:disabled{opacity:.45;}',
    '.s7-theme-lucky .s7-bet{flex:1 1 auto;display:flex;flex-direction:row;align-items:baseline;justify-content:center;gap:7px;direction:inherit;}',
    '.s7-theme-lucky .s7-bet span{order:1;font-size:9px;letter-spacing:.1em;color:rgba(255,236,196,.72);font-weight:800;}',
    '.s7-theme-lucky .s7-bet em{order:2;font-size:19px;font-weight:900;color:#ffe6a8;font-style:normal;font-variant-numeric:tabular-nums;}',
    '.s7-theme-lucky .s7-bet strong{display:none;}',
    '.s7-theme-lucky .s7-spin:before{content:"";position:absolute;left:7%;right:7%;top:5px;height:40%;border-radius:50%;background:linear-gradient(180deg,rgba(255,255,255,.55),rgba(255,255,255,0));pointer-events:none;}',
    '.s7-theme-lucky .lk-actions{position:relative;z-index:2;display:flex;align-items:center;gap:8px;direction:ltr;}',
    '.s7-theme-lucky .s7-spin{position:relative;overflow:hidden;flex:1 1 auto;height:74px;border-radius:37px;font-size:21px;font-weight:900;letter-spacing:.02em;color:#fff;',
    '  background:radial-gradient(130% 120% at 50% 4%,#7ee38f 0%,#35b158 34%,#178f3f 62%,#0b6b2c 100%);',
    '  border:2px solid #9ff0b0;text-shadow:0 2px 4px rgba(0,0,0,.5);',
    '  box-shadow:0 12px 24px rgba(0,0,0,.45),0 0 26px rgba(60,220,120,.32),inset 0 4px 0 rgba(255,255,255,.42),inset 0 -8px 14px rgba(0,0,0,.35);}',
    '.s7-theme-lucky .s7-spin:disabled{background:radial-gradient(130% 120% at 50% 4%,#9aa8a0,#6b7d72 70%,#55655b);border-color:#b8c4bb;',
    '  box-shadow:inset 0 2px 0 rgba(255,255,255,.25),0 8px 18px rgba(0,0,0,.4);}',
    '.s7-theme-lucky .lk-side{flex:0 0 auto;width:74px;height:60px;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;',
    '  font-size:10.5px;font-weight:800;border:1px solid rgba(255,255,255,.45);',
    '  box-shadow:0 8px 16px rgba(0,0,0,.4),inset 0 2px 0 rgba(255,255,255,.5);}',
    '.s7-theme-lucky .lk-fast{color:#4a1004;background:linear-gradient(180deg,#ffe9b0,#e8bb56 55%,#c99733);}',
    '.s7-theme-lucky .lk-auto{color:#f2fbff;background:linear-gradient(180deg,#79c9f7,#2b7fd4 55%,#1a5fa8);text-shadow:0 1px 2px rgba(0,0,0,.35);}',
    '.s7-theme-lucky .lk-side.lk-on{box-shadow:0 0 0 2px #ffe08a,0 0 18px rgba(255,214,120,.85),inset 0 2px 0 rgba(255,255,255,.6);}',
    '.s7-theme-lucky .lk-bolt{width:11px;height:15px;background:#4a1004;clip-path:polygon(58% 0,0 62%,42% 62%,30% 100%,100% 34%,52% 34%);}',
    '.s7-theme-lucky .lk-loop{width:14px;height:14px;border-radius:50%;border:2px solid currentColor;border-top-color:transparent;border-right-color:transparent;}',
    '.s7-theme-lucky .s7-pay{position:relative;z-index:2;border-top:1px solid rgba(242,193,78,.28);margin-top:12px;}',
    '.s7-theme-lucky .s7-pay summary{color:rgba(255,236,196,.75);font-weight:800;letter-spacing:.1em;font-size:10px;}',
    '.s7-theme-lucky .s7-pay-grid{color:rgba(255,244,222,.85);}',
    '.s7-theme-lucky .s7-pay-grid b{color:#ffe6a8;}',
    '.s7-theme-lucky .s7-note{display:none;}',
    '.s7-theme-lucky .s7-line{stroke:#ffe08a;stroke-width:4;filter:drop-shadow(0 0 9px rgba(255,190,80,.95));}',
    '.s7-theme-lucky .s7-coin{background:radial-gradient(circle at 35% 30%,#fff6cf,#efc45f 60%,#a9791c);}'
  ].join('\n');

  /* -------------------------------------------------------------------- game */

  function createSlotsGame(options) {
    var opts = options || {};
    var mount = opts.mount;
    if (!mount) throw new Error('createSlotsGame needs a mount element');
    var doc = mount.ownerDocument || document;
    ensureStyles(doc);
    var themeName = opts.theme && THEMES[opts.theme] ? opts.theme : '';
    if (themeName && !doc.getElementById('s7-style-' + themeName)) {
      var themeStyle = doc.createElement('style');
      themeStyle.id = 's7-style-' + themeName;
      themeStyle.textContent = THEMES[themeName];
      doc.head.appendChild(themeStyle);
    }

    var api = opts.api || createDemoApi(opts.balance);
    var sound = new Sound(opts.sound !== false);
    var reduced = !!opts.reducedMotion;
    var STR = mergeStrings(opts.strings);
    var onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : function () {};

    var state = {
      balance: 0,
      jackpot: JACKPOT_START,
      betIndex: 1,
      spinning: false,
      grid: null,
      lastWin: 0
    };

    function stake() { return BET_LEVELS[state.betIndex] * LINES.length; }
    function lineBet() { return BET_LEVELS[state.betIndex]; }

    var root = el('div', 's7-root' + (themeName ? ' s7-theme-' + themeName : ''));
    var machine = el('div', 's7-machine');
    root.appendChild(machine);

    var top = el('div', 's7-top');
    var jackpotBox = el('div', 's7-jackpot');
    jackpotBox.appendChild(el('span', 's7-jp-label', STR.jackpot));
    var jackpotValue = el('span', 's7-jp-value', fmt(JACKPOT_START));
    jackpotBox.appendChild(jackpotValue);
    var soundBtn = el('button', 's7-sound');
    soundBtn.type = 'button';
    soundBtn.setAttribute('aria-label', STR.soundOn);
    soundBtn.innerHTML = sound.on ? SPEAKER_ON : SPEAKER_OFF;
    soundBtn.setAttribute('aria-pressed', String(sound.on));
    top.appendChild(jackpotBox);
    top.appendChild(soundBtn);
    machine.appendChild(top);

    var win = el('div', 's7-window');
    var gridEl = el('div', 's7-grid');
    var reels = [];
    for (var i = 0; i < 3; i++) {
      var reel = el('div', 's7-reel');
      var strip = el('div', 's7-strip');
      reel.appendChild(strip);
      gridEl.appendChild(reel);
      reels.push({ reel: reel, strip: strip });
    }
    win.appendChild(gridEl);

    var linesBox = el('div', 's7-lines');
    var lineSvg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    lineSvg.setAttribute('viewBox', '0 0 3 3');
    lineSvg.setAttribute('preserveAspectRatio', 'none');
    linesBox.appendChild(lineSvg);
    win.appendChild(linesBox);

    var winPop = el('div', 's7-win-pop');
    var winPopText = el('span', '', '');
    winPop.appendChild(winPopText);
    machine.appendChild(win);
    machine.appendChild(winPop);

    var hud = el('div', 's7-hud');
    var balStat = el('div', 's7-stat');
    balStat.appendChild(el('span', '', STR.balance));
    var balValue = el('strong', '', '0');
    balStat.appendChild(balValue);
    var winStat = el('div', 's7-stat s7-win');
    winStat.appendChild(el('span', '', STR.win));
    var winValue = el('strong', '', '0');
    winStat.appendChild(winValue);
    hud.appendChild(balStat);
    hud.appendChild(winStat);
    machine.appendChild(hud);

    var betRow = el('div', 's7-betrow');
    var betDown = el('button', 's7-step', '−');
    betDown.type = 'button';
    betDown.setAttribute('aria-label', STR.lowerBet);
    var betBox = el('div', 's7-bet');
    betBox.appendChild(el('span', '', STR.bet));
    var betValue = el('strong', '', '2');
    var stakeValue = el('em', '', '');
    betBox.appendChild(betValue);
    betBox.appendChild(stakeValue);
    var betUp = el('button', 's7-step', '+');
    betUp.type = 'button';
    betUp.setAttribute('aria-label', STR.raiseBet);
    betRow.appendChild(betDown);
    betRow.appendChild(betBox);
    betRow.appendChild(betUp);
    machine.appendChild(betRow);

    var spinBtn = el('button', 's7-spin', STR.spin);
    spinBtn.type = 'button';
    machine.appendChild(spinBtn);

    var pay = el('details', 's7-pay');
    var paySummary = el('summary', '', STR.paytable);
    pay.appendChild(paySummary);
    var payGrid = el('div', 's7-pay-grid');
    SYMBOLS.forEach(function (sym) {
      var row = el('div');
      var art = el('span');
      art.innerHTML = symbolMarkup(sym.id);
      row.appendChild(art.firstChild);
      row.appendChild(el('span', '', sym.name));
      row.appendChild(el('b', '', '×' + PAYS[sym.id]));
      payGrid.appendChild(row);
    });
    var pairRow = el('div');
    pairRow.appendChild(el('span', '', STR.pairSeven));
    pairRow.appendChild(el('b', '', '×' + PAIR_SEVEN));
    payGrid.appendChild(pairRow);
    pay.appendChild(payGrid);
    machine.appendChild(pay);

    var note = el('div', 's7-note', STR.note);
    machine.appendChild(note);

    mount.appendChild(root);

    /* ---------------------------------------------- lucky chrome (velvet/gold) */
    var LK = themeName === 'lucky';
    var lkUpdate = null;
    var lkNextAuto = null;
    var lkAutoLeft = 0;
    var lkFastOn = !!opts.fastSpin;
    var lkAutoTimer = null;
    var lkCoinsValue = null;
    if (LK) {
      var lkStrip = el('div', 'lk-topstrip');
      var lkCoinsChip = el('div', 'lk-chip');
      lkCoinsChip.appendChild(el('i', 'lk-coin'));
      lkCoinsChip.appendChild(el('span', '', STR.coins));
      lkCoinsValue = el('strong', '', '0');
      lkCoinsChip.appendChild(lkCoinsValue);
      var lkGemChip = el('div', 'lk-chip');
      lkGemChip.appendChild(el('i', 'lk-gem'));
      lkGemChip.appendChild(el('span', '', STR.diamonds));
      lkGemChip.appendChild(el('strong', '', fmt(typeof opts.diamonds === 'number' ? opts.diamonds : 30000)));
      lkStrip.appendChild(lkCoinsChip);
      lkStrip.appendChild(lkGemChip);
      machine.insertBefore(lkStrip, top);

      var lkMeters = el('div', 'lk-meters');
      var lkJpBar = el('div', 'lk-bar lk-jpbar');
      lkJpBar.appendChild(el('i', ''));
      lkMeters.appendChild(lkJpBar);
      var lkXpRow = el('div', 'lk-xprow');
      lkXpRow.appendChild(el('b', '', STR.level + ' ' + (typeof opts.level === 'number' ? opts.level : 43)));
      var lkXpBar = el('div', 'lk-bar lk-xpbar');
      lkXpBar.appendChild(el('i', ''));
      lkXpRow.appendChild(lkXpBar);
      var lkXpCfg = opts.xp || { cur: 4300, max: 6000 };
      lkXpRow.appendChild(el('em', '', fmt(lkXpCfg.cur) + ' / ' + fmt(lkXpCfg.max)));
      lkMeters.appendChild(lkXpRow);
      machine.insertBefore(lkMeters, win);

      var lkTitle = el('div', 'lk-title');
      lkTitle.innerHTML = '<span>' + STR.title + '</span>';
      machine.insertBefore(lkTitle, win);

      var lkFrame = el('div', 'lk-frame');
      machine.insertBefore(lkFrame, win);
      lkFrame.appendChild(win);
      ['l', 'r'].forEach(function (side) {
        var col = el('div', 'lk-nums lk-nums-' + side);
        ['4', '2', '1', '3', '5'].forEach(function (n) { col.appendChild(el('b', '', n)); });
        lkFrame.appendChild(col);
      });

      var lkActions = el('div', 'lk-actions');
      machine.insertBefore(lkActions, spinBtn);
      lkActions.appendChild(spinBtn);
      var lkFastBtn = el('button', 'lk-side lk-fast');
      lkFastBtn.type = 'button';
      lkFastBtn.innerHTML = '<i class="lk-bolt"></i><span>' + STR.fast + '</span>';
      var lkAutoBtn = el('button', 'lk-side lk-auto');
      lkAutoBtn.type = 'button';
      lkAutoBtn.innerHTML = '<i class="lk-loop"></i><span>' + STR.auto + '</span>';
      lkActions.insertBefore(lkFastBtn, spinBtn);
      lkActions.appendChild(lkAutoBtn);

      lkUpdate = function () {
        if (lkCoinsValue) lkCoinsValue.textContent = fmt(state.balance);
        var target = Math.max(JACKPOT_START * 2, Math.ceil((state.jackpot + 1) / JACKPOT_START) * JACKPOT_START);
        var pct = Math.max(8, Math.min(100, state.jackpot / target * 100));
        if (lkJpBar.firstChild) lkJpBar.firstChild.style.width = pct + '%';
        lkFastBtn.classList.toggle('lk-on', lkFastOn);
        lkFastBtn.setAttribute('aria-pressed', String(lkFastOn));
        lkAutoBtn.classList.toggle('lk-on', lkAutoLeft > 0);
        lkAutoBtn.setAttribute('aria-pressed', String(lkAutoLeft > 0));
        lkAutoBtn.querySelector('span').textContent = lkAutoLeft > 0 ? STR.auto + ' ' + lkAutoLeft : STR.auto;
      };

      lkFastBtn.addEventListener('click', function () {
        lkFastOn = !lkFastOn;
        sound.click();
        lkUpdate();
      });

      lkAutoBtn.addEventListener('click', function () {
        sound.click();
        if (lkAutoLeft > 0) {
          lkAutoLeft = 0;
          if (lkAutoTimer) { clearTimeout(lkAutoTimer); lkAutoTimer = null; }
          lkUpdate();
          return;
        }
        lkAutoLeft = 10;
        lkUpdate();
        if (!state.spinning) spin();
      });

      lkNextAuto = function () {
        if (lkAutoLeft <= 0) return;
        lkAutoLeft--;
        lkUpdate();
        if (lkAutoLeft <= 0) return;
        if (state.balance < stake()) { lkAutoLeft = 0; lkUpdate(); return; }
        lkAutoTimer = setTimeout(function () {
          lkAutoTimer = null;
          if (!state.spinning) spin();
        }, lkFastOn ? 260 : 800);
      };

      lkUpdate();
    }

    /* ------------------------------------------------------------- rendering */

    function cellMarkup(id) {
      return '<div class="s7-cell" data-symbol="' + id + '">' + symbolMarkup(id) + '</div>';
    }

    function renderStatic() {
      if (!state.grid) state.grid = randomGrid(Math.random);
      reels.forEach(function (r, c) {
        var html = '';
        for (var row = 0; row < 3; row++) html += cellMarkup(state.grid[c][row]);
        r.strip.style.transition = 'none';
        r.strip.style.transform = 'translateY(0)';
        r.strip.innerHTML = html;
      });
    }

    function cellHeight() {
      var h = reels[0].reel.getBoundingClientRect().height;
      return h > 0 ? h / 3 : 88;
    }

    function fitCells() {
      var w = reels[0].reel.getBoundingClientRect().width;
      if (w > 0) root.style.setProperty('--s7-cell', w + 'px');
    }

    function updateHud() {
      balValue.textContent = fmt(state.balance);
      jackpotValue.textContent = fmt(state.jackpot);
      betValue.textContent = BET_LEVELS[state.betIndex];
      stakeValue.textContent = STR.total + fmt(stake());
      betDown.disabled = state.spinning || state.betIndex === 0;
      betUp.disabled = state.spinning || state.betIndex === BET_LEVELS.length - 1;
      spinBtn.disabled = state.spinning || state.balance < stake();
      spinBtn.textContent = state.spinning ? STR.spinning : (state.balance < stake() ? STR.noCredits : STR.spin);
      if (lkUpdate) lkUpdate();
    }

    function clearLines() {
      while (lineSvg.firstChild) lineSvg.removeChild(lineSvg.firstChild);
    }

    function drawLine(line) {
      var poly = doc.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      poly.setAttribute('points', line.cells.map(function (cell) {
        return (cell[0] + 0.5) + ',' + (cell[1] + 0.5);
      }).join(' '));
      poly.setAttribute('class', 's7-line s7-on');
      poly.setAttribute('vector-effect', 'non-scaling-stroke');
      lineSvg.appendChild(poly);
    }

    function showPop(text) {
      winPopText.textContent = text;
      winPop.classList.remove('s7-idle');
      winPop.classList.add('s7-show');
    }

    function showIdleText(text) {
      winPopText.textContent = text;
      winPop.classList.add('s7-show', 's7-idle');
    }

    function hidePop() { winPop.classList.remove('s7-show'); }

    function coins(count) {
      if (reduced) return;
      var rect = win.getBoundingClientRect();
      for (var i = 0; i < count; i++) {
        var coin = el('div', 's7-coin');
        var startX = rect.width * (0.3 + Math.random() * 0.4);
        coin.style.left = startX + 'px';
        coin.style.top = (rect.height * 0.45) + 'px';
        win.appendChild(coin);
        var dx = (Math.random() - 0.5) * rect.width * 0.9;
        var dy = -60 - Math.random() * 90;
        if (coin.animate) {
          var anim = coin.animate([
            { transform: 'translate(0,0) scale(.6)', opacity: 1 },
            { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1)', opacity: 1, offset: 0.45 },
            { transform: 'translate(' + dx * 1.2 + 'px,' + (rect.height * 0.7) + 'px) scale(.8)', opacity: 0 }
          ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.4,1)' });
          anim.onfinish = (function (node) {
            return function () { if (node.parentNode) node.parentNode.removeChild(node); };
          })(coin);
        } else {
          win.removeChild(coin);
        }
      }
    }

    function countUp(target, from) {
      var node = winValue;
      var start = from || 0;
      if (reduced || !global.requestAnimationFrame) { node.textContent = fmt(target); return; }
      var t0 = null;
      function step(ts) {
        if (!t0) t0 = ts;
        var p = Math.min(1, (ts - t0) / 650);
        node.textContent = fmt(start + (target - start) * p);
        if (p < 1) global.requestAnimationFrame(step);
      }
      global.requestAnimationFrame(step);
    }

    /* ------------------------------------------------------------------ spin */

    function spinReels(grid, done) {
      var h = cellHeight();
      var pending = reels.length;
      var tickTimers = [];

      reels.forEach(function (r, c) {
        var strip = r.strip;
        var html = '';
        var row;
        for (row = 0; row < 3; row++) {
          html += cellMarkup(state.grid ? state.grid[c][row] : weightedPick(Math.random));
        }
        for (row = 0; row < 12; row++) html += cellMarkup(weightedPick(Math.random));
        for (row = 0; row < 3; row++) html += cellMarkup(grid[c][row]);
        strip.innerHTML = html;
        strip.style.transition = 'none';
        strip.style.transform = 'translateY(0)';

        var distance = 15 * h;
        var duration = reduced ? 0 : Math.round((620 + c * 200) * (LK && lkFastOn ? 0.5 : 1));
        var delay = reduced ? 0 : Math.round(c * 90 * (LK && lkFastOn ? 0.5 : 1));

        r.reel.classList.add('s7-spinning');

        var timer = setTimeout(function () {
          // force layout so the transition starts from the top
          void strip.offsetHeight;
          strip.style.transition = duration ? 'transform ' + duration + 'ms cubic-bezier(.16,.72,.16,1)' : 'none';
          strip.style.transform = 'translateY(' + (-distance) + 'px)';

          var ticks = 0;
          var tick = setInterval(function () {
            ticks++;
            if (ticks > 10) { clearInterval(tick); return; }
            sound.tick(760 + c * 90 + ticks * 12);
          }, Math.max(60, duration / 11));
          tickTimers.push(tick);

          setTimeout(function () {
            clearInterval(tick);
            strip.style.transition = 'none';
            strip.style.transform = 'translateY(' + (-distance) + 'px)';
            r.reel.classList.remove('s7-spinning');
            r.reel.classList.add('s7-landed');
            setTimeout(function () { r.reel.classList.remove('s7-landed'); }, 240);
            sound.stop();
            pending--;
            if (pending === 0) done();
          }, duration + 30);
        }, delay);
        tickTimers.push(timer);
      });
    }

    function settle(result, bet, fromBalance) {
      state.grid = result.grid;
      var totalWin = typeof result.totalWin === 'number' ? result.totalWin : 0;
      state.lastWin = totalWin;
      if (typeof result.balance === 'number') state.balance = result.balance;
      if (typeof result.jackpot === 'number') state.jackpot = result.jackpot;

      clearLines();
      updateHud();

      var wins = (result.wins && result.wins.length) ? result.wins
        : (result.grid ? evaluate(result.grid, bet).wins : []);
      if (wins.length) {
        var idx = 0;
        var cycle = setInterval(function () {
          clearLines();
          drawLine(wins[idx % wins.length]);
          idx++;
          if (idx >= wins.length) clearInterval(cycle);
        }, reduced ? 200 : 520);
        wins.forEach(function (line, i) {
          setTimeout(function () { drawLine(line); }, reduced ? 0 : i * 90);
        });
        showPop(STR.winPrefix + fmt(totalWin));
        countUp(totalWin, 0);
        coins(totalWin > 400 ? 26 : 14);
        sound.win(totalWin >= stake() * 8);
      } else {
        winValue.textContent = '0';
        showIdleText(STR.noWin);
        setTimeout(function () { if (!state.spinning) showIdleText(STR.idle); }, 1700);
        sound.tone(320, 0.1, 'sine', 0.05);
      }

      if (result.jackpotWon) {
        showPop(STR.bigWin + ' ' + fmt(totalWin));
        coins(40);
        sound.jackpot();
        onEvent({ type: 'jackpot', amount: totalWin, balance: state.balance });
      } else if (totalWin > 0) {
        onEvent({ type: 'win', amount: totalWin, balance: state.balance });
      }

      onEvent({ type: 'balance', balance: state.balance, jackpot: state.jackpot });
      state.spinning = false;
      updateHud();
      if (typeof opts.onBalance === 'function') opts.onBalance(state.balance);
      if (lkNextAuto) lkNextAuto();
    }

    function fail(err) {
      state.spinning = false;
      updateHud();
      showPop(err && err.code === 'INSUFFICIENT_FUNDS' ? STR.noCredits : STR.tryAgain);
      setTimeout(hidePop, 1400);
      sound.error();
      onEvent({ type: 'error', message: (err && err.message) || 'spin failed' });
    }

    function spin() {
      if (state.spinning) return;
      if (state.balance < stake()) {
        showPop(STR.noCredits);
        setTimeout(hidePop, 1200);
        sound.error();
        return;
      }
      state.spinning = true;
      if (LK) showIdleText(STR.idle); else hidePop();
      clearLines();
      winValue.textContent = '0';
      updateHud();
      sound.start();
      var bet = lineBet();
      var idempotencyKey = 'spin-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      var request = { bet: bet, lines: LINES.length, stake: stake(), idempotencyKey: idempotencyKey };
      var started = Date.now();
      var minSpin = reduced ? 200 : (LK && lkFastOn ? 640 : 1100);

      var result;
      try {
        result = api.spin(request);
      } catch (e) {
        fail(e);
        return;
      }
      Promise.resolve(result).then(function (res) {
        var wait = Math.max(0, minSpin - (Date.now() - started));
        setTimeout(function () {
          spinReels(res.grid, function () {
            setTimeout(function () { settle(res, bet); }, 160);
          });
        }, wait);
      }).catch(fail);
    }

    /* -------------------------------------------------------------- controls */

    spinBtn.addEventListener('click', function () { sound.click(); spin(); });

    betDown.addEventListener('click', function () {
      if (state.spinning || state.betIndex === 0) return;
      state.betIndex--;
      sound.click();
      updateHud();
    });

    betUp.addEventListener('click', function () {
      if (state.spinning || state.betIndex === BET_LEVELS.length - 1) return;
      state.betIndex++;
      sound.click();
      updateHud();
    });

    soundBtn.addEventListener('click', function () {
      sound.on = !sound.on;
      soundBtn.innerHTML = sound.on ? SPEAKER_ON : SPEAKER_OFF;
    soundBtn.setAttribute('aria-pressed', String(sound.on));
      soundBtn.setAttribute('aria-label', sound.on ? STR.soundOn : STR.soundOff);
      if (sound.on) sound.click();
      onEvent({ type: 'sound', on: sound.on });
    });

    root.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        spin();
      }
    });

    var resizeTimer = null;
    function onResize() {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        fitCells();
        if (!state.spinning) renderStatic();
      }, 80);
    }
    global.addEventListener('resize', onResize);
    if (global.ResizeObserver) {
      try { new global.ResizeObserver(onResize).observe(mount); } catch (e) {}
    }

    /* ------------------------------------------------------------------ boot */

    fitCells();
    renderStatic();
    updateHud();
    showIdleText(STR.idle);

    var session = api.session ? api.session() : Promise.resolve({ balance: 0, jackpot: JACKPOT_START });
    Promise.resolve(session).then(function (s) {
      if (s && typeof s.balance === 'number') state.balance = s.balance;
      if (s && typeof s.jackpot === 'number') state.jackpot = s.jackpot;
      updateHud();
    }).catch(function () { updateHud(); });

    return {
      version: VERSION,
      spin: spin,
      setApi: function (next) { api = next; },
      setStrings: function (next) { STR = mergeStrings(next); },
      setFast: function (on) { lkFastOn = !!on; if (lkUpdate) lkUpdate(); },
      autoSpin: function (count) { lkAutoLeft = count | 0; if (lkUpdate) lkUpdate(); if (!state.spinning && lkAutoLeft > 0) spin(); },
      setBalance: function (value) { state.balance = value; updateHud(); },
      setBet: function (index) {
        state.betIndex = Math.max(0, Math.min(BET_LEVELS.length - 1, index));
        updateHud();
      },
      state: function () {
        return {
          balance: state.balance, jackpot: state.jackpot, bet: lineBet(),
          stake: stake(), spinning: state.spinning, lastWin: state.lastWin, grid: state.grid
        };
      },
      destroy: function () {
        global.removeEventListener('resize', onResize);
        if (root.parentNode) root.parentNode.removeChild(root);
      }
    };
  }

  global.Slots777 = {
    version: VERSION,
    createSlotsGame: createSlotsGame,
    createDemoApi: createDemoApi,
    strings: STRINGS,
    paytable: PAYS,
    lines: LINES,
    betLevels: BET_LEVELS
  };
})(typeof window !== 'undefined' ? window : this);
