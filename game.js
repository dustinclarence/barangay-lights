/* Barangay Lights – Web Edition
   Dustin Clarence Costo (BSIT401B) – Game Development
   A faithful HTML5 port of the Unity project (Assets/Scripts + Assets/Editor/BLBuilder.cs).
   Same levels, same rules, same numbers. World units match Unity (x: left/right, z: up/down). */
(() => {
  'use strict';

  // ---------- level data (copied from BLBuilder.Levels) ----------
  const LEVELS = [
    { name: 'Street 1 - Purok Uno', time: 120,
      posts: [[-15, 4], [0, 4], [15, 4]], tools: ['Fuse', 'Wire', 'Fuse'],
      toolSpots: [[-20, -5], [-6, -6], [8, -5]], toolNames: ['Fuse', 'Wire', 'Fuse'],
      hazards: [[-8, 0], [7, 1]], coins: [[-22, 2], [-3, -2], [20, -3]] },
    { name: 'Street 2 - Purok Dos', time: 110,
      posts: [[-18, -4], [-6, 5], [6, -4], [18, 5]], tools: ['Wire', 'Fuse', 'Wire', 'Fuse'],
      toolSpots: [[-24, 5], [-12, 6], [0, -6], [12, 6]], toolNames: ['Wire', 'Fuse', 'Wire', 'Fuse'],
      hazards: [[-12, -1], [0, 1], [12, -1]], coins: [[-20, 0], [3, 3], [22, 0]] },
    { name: 'Street 3 - Barangay Hall', time: 100,
      posts: [[-20, 0], [-10, 6], [0, -5], [10, 6], [20, 0]], tools: ['Fuse', 'Wire', 'Fuse', 'Wire', 'Fuse'],
      toolSpots: [[-24, -6], [-16, 7], [-4, -7], [5, 7], [15, -6]], toolNames: ['Fuse', 'Wire', 'Fuse', 'Wire', 'Fuse'],
      hazards: [[-15, 2], [-5, 1], [5, 0], [15, 3]], coins: [[-25, 4], [0, 4], [24, -4]] },
  ];
  const MILESTONES = {
    1: { ver: 'v0.1 Week 15', levels: 1, tools: false, hazards: false, coins: false, menu: false },
    2: { ver: 'v0.2 Week 16', levels: 2, tools: true, hazards: true, coins: false, menu: false },
    3: { ver: 'v1.0 Final', levels: 3, tools: true, hazards: true, coins: true, menu: true },
    4: { ver: 'Endless', levels: Infinity, tools: true, hazards: true, coins: true, menu: true, endless: true },
  };

  // ---------- constants (from the C# scripts) ----------
  const SPEED = 6, FIX_RANGE = 2.2, MAX_TOOLS = 2, HEARTS = 3, HURT_CD = 1.5;
  const PLAYER_R = 0.5, BOUND_X = 32 - PLAYER_R, BOUND_Z = 11.3 - PLAYER_R;
  const PICK_R = { Fuse: 0.3 + PLAYER_R, Wire: 0.45 + PLAYER_R }, COIN_R = 0.35 + PLAYER_R;
  const HAZ_HALF = 1.25 + PLAYER_R; // 2.5 m live-wire pad

  // ---------- Endless Mode (milestone 4 only): levels generated forever, harder each time ----------
  const PUROKS = ['Purok Uno', 'Purok Dos', 'Purok Tres', 'Purok Kwatro', 'Purok Singko', 'Purok Sais', 'Purok Siyete', 'Barangay Hall', 'Plaza', 'Palengke', 'Riverside', 'Sitio Pag-asa'];
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let q = Math.imul(a ^ (a >>> 15), 1 | a); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; }; }
  function genLevel(n) { // same n always gives the same street, so records are fair
    const r = rng(n * 7919 + 17), rr = (a, b) => a + (b - a) * r();
    const posts = [], tools = [], toolSpots = [], toolNames = [], hazards = [], coins = [];
    const np = Math.min(3 + Math.floor((n - 1) / 2), 9), gap = 48 / (np - 1);
    for (let k = 0; k < np; k++) {
      const x = -24 + gap * k, z = Math.round(rr(-7, 7) * 2) / 2, tool = r() < 0.5 ? 'Fuse' : 'Wire';
      posts.push([x, z]); tools.push(tool);
      let tx, tz, tries = 0;
      do { tx = Math.max(-26, x - rr(2.5, Math.max(3, gap - 1.5))); tz = rr(-8.5, 8.5); tries++; }
      while (tries < 80 && (Math.hypot(tx - x, tz - z) < 2.6 || toolSpots.some(s => Math.hypot(s[0] - tx, s[1] - tz) < 2) || posts.some(p => Math.hypot(p[0] - tx, p[1] - tz) < 2.6)));
      toolSpots.push([tx, tz]); toolNames.push(tool);
    }
    const nh = Math.min(2 + Math.floor(n * 0.7), 12), band = new Map();
    for (let tries = 0; hazards.length < nh && tries < 5000; tries++) {
      const x = rr(-22, 27), z = rr(-8, 8), moving = n >= 5 && r() < Math.min(0.6, 0.15 + n * 0.02);
      const amp = moving ? Math.min(3, 1 + n * 0.08) : 0, b = Math.floor((x + 32) / 4);
      if ((band.get(b) || 0) >= 2) continue;                       // never more than 2 per column: a path always exists
      if (Math.hypot(x + 28, z) < 6) continue;                      // safe start
      if (posts.some(p => Math.abs(p[0] - x) < 4.8 && Math.abs(p[1] - z) < 4.8 + amp)) continue;
      if (toolSpots.some(p => Math.abs(p[0] - x) < 3.4 && Math.abs(p[1] - z) < 3.4 + amp)) continue;
      if (hazards.some(h => Math.abs(h.x - x) < 3.6 && Math.abs(h.z - z) < 3.6 + amp + h.amp)) continue;
      band.set(b, (band.get(b) || 0) + 1);
      hazards.push({ x, z, amp, speed: moving ? 0.7 + 1.9 * (1 - Math.exp(-n / 25)) : 0, phase: r() * 6.28 });
    }
    const nc = Math.min(3 + Math.floor(n / 3), 8);
    for (let tries = 0; coins.length < nc && tries < 3000; tries++) {
      const x = rr(-27, 27), z = rr(-9, 9);
      if (hazards.some(h => Math.abs(h.x - x) < 3 && Math.abs(h.z - z) < 3 + h.amp)) continue;
      if (posts.some(p => Math.hypot(p[0] - x, p[1] - z) < 1.5) || coins.some(c => Math.hypot(c[0] - x, c[1] - z) < 3) || toolSpots.some(s => Math.hypot(s[0] - x, s[1] - z) < 1.5)) continue;
      coins.push([x, z]);
    }
    const time = Math.round((8 + np * 1.4) * (1.8 + 1.4 * Math.exp(-(n - 1) / 18))); // generous early, tighter every level, never below 1.8x a perfect run
    return { name: 'Level ' + n + ' - ' + PUROKS[(n - 1) % PUROKS.length], time, posts, tools, toolSpots, toolNames, hazards, coins, n };
  }
  window.__genLevel = genLevel;

  const params = new URLSearchParams(location.search);
  const EMBED_MODE = params.get('embed') === '1';
  const M = MILESTONES[params.get('m')] ? +params.get('m') : 3;
  const MS = MILESTONES[M];

  // ---------- DOM ----------
  const cv = document.getElementById('game'), ctx = cv.getContext('2d');
  const hudEl = document.getElementById('hud'), msgEl = document.getElementById('msg');
  const overlay = document.getElementById('overlay');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COARSE = matchMedia('(pointer: coarse)').matches;
  const light = document.createElement('canvas'), lctx = light.getContext('2d');
  let W = 0, H = 0, DPR = 1, SCALE = 30;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, COARSE ? 1.75 : 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = light.width = Math.round(W * DPR); cv.height = light.height = Math.round(H * DPR);
    SCALE = Math.min(H / 30, Math.max(W / 36, 19));
  }
  addEventListener('resize', resize);

  // ---------- input ----------
  const keys = new Set(); let touchDir = { x: 0, z: 0 };
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!e.repeat) onKey(k);
    keys.add(k);
  });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());
  const dpad = document.querySelector('.dpad'), dirBtns = [...document.querySelectorAll('[data-dir]')];
  let padId = null;
  function padAim(e) {
    const r = dpad.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < r.width * 0.12) touchDir = { x: 0, z: 0 };
    else { const o = Math.round(Math.atan2(-dy, dx) / (Math.PI / 4)) * Math.PI / 4; touchDir = { x: Math.round(Math.cos(o)), z: Math.round(Math.sin(o)) }; }
    dirBtns.forEach(b => { const [x, z] = b.dataset.dir.split(',').map(Number); b.classList.toggle('down', (x && x === touchDir.x) || (z && z === touchDir.z)); });
  }
  function padEnd(e) { if (e.pointerId !== padId) return; padId = null; touchDir = { x: 0, z: 0 }; dirBtns.forEach(b => b.classList.remove('down')); }
  if (dpad) {
    dpad.addEventListener('pointerdown', e => { e.preventDefault(); if (padId !== null) return; padId = e.pointerId; try { dpad.setPointerCapture(padId); } catch (_) {} padAim(e); });
    dpad.addEventListener('pointermove', e => { if (e.pointerId === padId) { e.preventDefault(); padAim(e); } });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => dpad.addEventListener(n, padEnd));
    dpad.addEventListener('contextmenu', e => e.preventDefault());
  }
  document.querySelectorAll('[data-key]').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('down'); onKey(b.dataset.key); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => b.addEventListener(n, () => b.classList.remove('down')));
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (typeof setPaused === 'function' && G && !G.over && scene === 'level') setPaused(true); keys.clear(); padId = null; touchDir = { x: 0, z: 0 }; dirBtns.forEach(b => b.classList.remove('down')); } });

  // ---------- state ----------
  let scene = MS.menu ? 'menu' : 'level';
  let G = null, levelIndex = 0, t = 0;

  let runScore = 0;
  function startLevel(i, keepRun) {
    if (MS.endless && !keepRun) runScore = 0;
    levelIndex = i; const L = MS.endless ? genLevel(i + 1) : LEVELS[i];
    const isLast = i + 1 >= MS.levels;
    G = {
      L, name: L.name, timeLeft: L.time, hearts: HEARTS, coins: 0, tools: [], next: 0, over: false, won: false,
      hurtCd: 0, msg: '', msgTime: 0, isLast, flash: 0,
      player: { x: -28, z: 0, fx: 1, fz: 0, step: 0 },
      posts: L.posts.map((p, k) => ({ x: p[0], z: p[1], order: k + 1, tool: L.tools[k], fixed: false, glow: 0 })),
      pickups: MS.tools ? L.toolSpots.map((p, k) => ({ x: p[0], z: p[1], name: L.toolNames[k], alive: true })) : [],
      hazards: MS.hazards ? L.hazards.map(p => Array.isArray(p) ? { x: p[0], z: p[1] } : { x: p.x, z: p.z, z0: p.z, amp: p.amp, speed: p.speed, phase: p.phase }) : [],
      coinList: MS.coins ? L.coins.map(p => ({ x: p[0], z: p[1], alive: true })) : [],
      cam: { x: -28, z: 0 },
    };
    paused = false; if (pauseBtn) pauseBtn.setAttribute('aria-pressed', 'false');
    clampCam(); scene = 'level'; hideOverlay(); fx = []; shake = 0; hudHtml = ''; hudHearts = HEARTS;
    say(MS.endless ? L.name + ': ' + L.posts.length + ' posts, ' + L.time + 's. Fix them in order!' : L.name + ': fix the posts in order (1, 2, 3...) before the storm!', 4);
  }

  // ---------- sound (Web Audio, procedural; no effect on rules) ----------
  const store = { get(k, d) { try { const v = localStorage.getItem('bl.' + k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } }, set(k, v) { try { localStorage.setItem('bl.' + k, JSON.stringify(v)); } catch (_) {} } };
  let muted = store.get('muted', false), AC = null, master = null;
  function audio() {
    if (AC) return AC;
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createDynamicsCompressor(); const g = AC.createGain(); g.gain.value = 0.5; master.connect(g); g.connect(AC.destination); } catch (_) { AC = null; }
    return AC;
  }
  function tone(freq, dur, type, vol, when, slide) {
    if (muted || !audio()) return;
    if (AC.state !== 'running') { try { const p = AC.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) {} }
    const t0 = AC.currentTime + (when || 0), o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  const sfx = {
    pick: () => { tone(660, 0.09, 'triangle', 0.18); tone(990, 0.12, 'triangle', 0.14, 0.06); },
    coin: () => { tone(1320, 0.07, 'square', 0.07); tone(1760, 0.14, 'square', 0.06, 0.06); },
    fix: () => [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, i * 0.07)),
    nope: () => tone(180, 0.16, 'sawtooth', 0.07, 0, 140),
    hurt: () => { tone(110, 0.28, 'sawtooth', 0.2, 0, 55); tone(2200, 0.08, 'square', 0.05); },
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, 'triangle', 0.15, i * 0.09)),
    lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'sine', 0.16, i * 0.13)),
    ui: () => tone(880, 0.05, 'sine', 0.08),
  };
  function wakeAudio() { if (AC && AC.state !== 'running' && !muted) { try { const p = AC.resume(); if (p && p.catch) p.catch(() => {}); } catch (_) {} } }
  ['pointerdown', 'keydown', 'touchend'].forEach(n => addEventListener(n, wakeAudio, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wakeAudio(); });
  const soundBtn = document.getElementById('sound');
  function syncSound() { if (soundBtn) { soundBtn.setAttribute('aria-pressed', String(!muted)); soundBtn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off'); } }
  if (soundBtn) soundBtn.addEventListener('click', () => { muted = !muted; store.set('muted', muted); syncSound(); sfx.ui(); });
  syncSound();

  // ---------- visual effects only (no effect on rules) ----------
  let fx = [], shake = 0;
  function burst(x, z, col, n, speed, up) {
    if (reduceMotion) n = Math.ceil(n / 3);
    for (let i = 0; i < n && fx.length < 220; i++) { const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8); fx.push({ x, z: z + (up || 0), vx: Math.cos(a) * s, vz: Math.sin(a) * s + speed * 0.5, life: 0.5 + Math.random() * 0.5, max: 1, col, r: 0.06 + Math.random() * 0.08 }); }
  }
  function ring(x, z, col) { fx.push({ ring: true, x, z, life: 0.6, max: 0.6, col }); }
  function stepFx(dt) {
    shake = Math.max(0, shake - dt * 3);
    for (const p of fx) { p.life -= dt; if (!p.ring) { p.x += p.vx * dt; p.z += p.vz * dt; p.vz -= 9 * dt; p.vx *= 0.98; } }
    fx = fx.filter(p => p.life > 0);
  }
  function drawFx() {
    if (!fx.length) return;
    ctx.globalCompositeOperation = 'lighter';
    for (const p of fx) {
      const k = Math.max(0, p.life / p.max);
      if (p.ring) { const R = (1 - k) * 3.2 * SCALE; ctx.strokeStyle = p.col.replace('A', (k * 0.9).toFixed(2)); ctx.lineWidth = Math.max(1.5, SCALE * 0.12 * k); ctx.beginPath(); ctx.ellipse(sx(p.x), sy(p.z), R, R * 0.55, 0, 0, 7); ctx.stroke(); }
      else { ctx.fillStyle = p.col.replace('A', Math.min(1, k * 1.4).toFixed(2)); ctx.beginPath(); ctx.arc(sx(p.x), sy(p.z), Math.max(1, p.r * SCALE * (0.5 + k)), 0, 7); ctx.fill(); }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function say(s, sec) { if (!G) return; G.msg = s; G.msgTime = sec; msgEl.textContent = s; msgEl.classList.toggle('show', !!s); }

  function onKey(k) {
    if (scene === 'menu') { if (k === 'enter' || k === '1') startLevel(MS.endless ? Math.max(0, store.get('endless.unlocked', 1) - 1) : 0); return; }
    if (!G) return;
    if (G.over) {
      if (k === 'r') startLevel(levelIndex);
      else if (k === 'n' && G.won && !G.isLast) startLevel(levelIndex + 1, true);
      else if (k === 'm') { if (MS.menu) showMenu(); else startLevel(0); }
      return;
    }
    if (paused) { if (k === 'p' || k === 'escape') setPaused(false); else if (k === 'r') { setPaused(false); startLevel(levelIndex); } else if (k === 'm') { setPaused(false); if (MS.menu) showMenu(); else startLevel(0); } return; }
    if (k === 'p' || k === 'escape') { if (!G.frozen) setPaused(true); return; }
    if (k === 'e') tryFixNearby();
  }
  let paused = false;
  const pauseBtn = document.getElementById('pause');
  function setPaused(v) {
    if (!G || G.over || G.frozen || scene !== 'level') v = false;
    if (v === paused) return; paused = v; sfx.ui();
    if (pauseBtn) pauseBtn.setAttribute('aria-pressed', String(paused));
    keys.clear(); touchDir = { x: 0, z: 0 };
    if (paused) showOverlay('PAUSED', 'The storm timer is stopped.', '', [['P', 'Resume'], ['R', 'Restart street'], ['M', MS.menu ? 'Main menu' : 'Restart']], '');
    else { hideOverlay(); last = performance.now(); }
  }
  if (pauseBtn) pauseBtn.addEventListener('click', () => { if (paused) setPaused(false); else if (G && !G.over && scene === 'level') setPaused(true); });

  function tryFixNearby() {
    for (const p of G.posts) if (!p.fixed && Math.hypot(p.x - G.player.x, p.z - G.player.z) < FIX_RANGE) { tryFix(p); return; }
  }
  function tryFix(p) {
    const nextPost = G.posts[G.next];
    if (p !== nextPost) { sfx.nope(); say('Fix post ' + (G.next + 1) + ' first! Power flows in order.', 2); return; }
    if (MS.tools && !G.tools.includes(p.tool)) { sfx.nope(); say('Post ' + p.order + ' needs a ' + p.tool + '.', 2); return; }
    if (MS.tools) G.tools.splice(G.tools.indexOf(p.tool), 1);
    p.fixed = true; G.next++;
    sfx.fix(); burst(p.x, p.z, 'rgba(255,214,110,A)', 26, 6, 2.8); ring(p.x, p.z, 'rgba(255,200,90,A)');
    if (G.next >= G.posts.length) win();
    else say('Post ' + p.order + ' is ON! Next: post ' + (G.next + 1) + '.', 2);
  }
  function tryPick(item) {
    if (G.tools.length >= MAX_TOOLS) { sfx.nope(); say('Your hands are full (2 tools max).', 1.5); return false; }
    G.tools.push(item.name); sfx.pick(); burst(item.x, item.z, item.name === 'Fuse' ? 'rgba(80,240,240,A)' : 'rgba(255,150,40,A)', 14, 4); say('Picked up a ' + item.name + '.', 1.5); return true;
  }
  function hurt() {
    if (G.hurtCd > 0 || G.over) return;
    G.hurtCd = HURT_CD; G.hearts--; G.flash = 1;
    sfx.hurt(); shake = reduceMotion ? 0 : 1; burst(G.player.x, G.player.z, 'rgba(255,90,60,A)', 18, 5, 1);
    if (navigator.vibrate && COARSE) try { navigator.vibrate(60); } catch (_) {}
    say('Ouch! Live wire! Hearts left: ' + G.hearts, 1.5);
    if (G.hearts <= 0) lose('You were hurt by live wires too many times.');
  }
  function win() {
    G.won = G.over = true;
    if (MS.endless) return endlessWin();
    for (let i = 0; i < 6; i++) burst(-25 + i * 10, 0, 'rgba(255,220,120,A)', 16, 7, 2);
    sfx.win();
    const bestKey = 'best.m' + M + '.s' + levelIndex, prev = store.get(bestKey, 0), now = Math.ceil(G.timeLeft);
    if (now > prev) store.set(bestKey, now);
    const tl = 'Time left: ' + now + 's' + (prev ? (now > prev ? '   ·   New best!' : '   ·   Best: ' + prev + 's') : '') + (MS.coins ? '   ·   Coins: ' + G.coins : '');
    showOverlay('STREET LIGHTS ON!', G.name + ' has power again!', tl,
      G.isLast ? (MS.menu ? [['M', 'Main menu'], ['R', 'Replay street']] : [['R', 'Replay']]) : [['N', 'Next street'], ['R', 'Replay'], ['M', MS.menu ? 'Menu' : 'Restart']],
      G.isLast && M === 3 ? 'You restored power to the whole barangay!' : '');
  }
  function lose(why) {
    G.over = true; sfx.lose();
    if (MS.endless) return endlessLose(why);
    showOverlay('BLACKOUT', why, '', [['R', 'Try again'], ['M', MS.menu ? 'Menu' : 'Restart']], '');
  }

  // ---------- overlay ----------
  function showOverlay(title, line, sub, actions, extra) {
    say('', 0); hudEl.classList.add('hide');
    overlay.className = 'overlay show ' + (paused ? 'pause' : G && G.won ? 'win' : 'lose');
    overlay.innerHTML = `<div class="card"><p class="eyebrow">${MS.ver} · ${G ? G.name : ''}</p><h2>${title}</h2><p class="line">${line}</p>${extra ? `<p class="line strong">${extra}</p>` : ''}${sub ? `<p class="sub">${sub}</p>` : ''}<div class="actions">${actions.map(([k, l]) => `<button data-k="${k.toLowerCase()}"><kbd>${k}</kbd>${l}</button>`).join('')}</div></div>`;
    overlay.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { sfx.ui(); onKey(b.dataset.k); }));
    const first = overlay.querySelector('button'); if (first) first.focus({ preventScroll: true });
  }
  function hideOverlay() { overlay.className = 'overlay'; overlay.innerHTML = ''; hudEl.classList.remove('hide'); }
  function showMenu() {
    if (MS.endless) return endlessMenu();
    paused = false; scene = 'menu'; G = null; say('', 0); hudEl.classList.add('hide');
    overlay.className = 'overlay show menu';
    overlay.innerHTML = `<div class="card menu-card"><p class="eyebrow">Game Development · ${MS.ver}</p><h1>BARANGAY<br><span>LIGHTS</span></h1>
      <p class="story">A typhoon knocked out the power in the barangay. You are <b>Ayo</b>, a young volunteer lineman. Fix the power posts <b>in order</b> before the next storm arrives. Watch out for live wires!</p>
      <ul class="controls"><li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / arrows<span>Move</span></li><li><kbd>E</kbd><span>Fix a post</span></li><li><span class="dot fuse"></span><span class="dot wire"></span><span>Carry up to 2 tools (Fuse / Wire)</span></li></ul>
      <div class="actions"><button data-k="enter" class="primary"><kbd>Enter</kbd>Start game</button></div>
      <p class="credit">Game Development Project – Dustin Clarence Costo, BSIT401B</p></div>`;
    overlay.querySelector('button').addEventListener('click', () => { audio(); sfx.ui(); onKey('enter'); });
    overlay.querySelector('button').focus({ preventScroll: true });
  }

  // ---------- Endless Mode: score, records, level select ----------
  function levelScore() {
    const mult = 1 + (G.L.n - 1) * 0.1;
    return Math.round((G.posts.length * 100 + Math.ceil(G.timeLeft) * 10 + Math.max(0, G.hearts) * 150 + G.coins * 50) * mult);
  }
  function endlessWin() {
    for (let i = 0; i < 6; i++) burst(-25 + i * 10, 0, 'rgba(255,220,120,A)', 16, 7, 2);
    sfx.win();
    const n = G.L.n, s = levelScore(); runScore += s;
    const key = 'endless.best.' + n, prev = store.get(key, 0); if (s > prev) store.set(key, s);
    if (n + 1 > store.get('endless.unlocked', 1)) store.set('endless.unlocked', n + 1);
    const bestRun = store.get('endless.bestRun', 0); if (runScore > bestRun) store.set('endless.bestRun', runScore);
    showOverlay('LEVEL ' + n + ' CLEAR!', '+' + s.toLocaleString() + ' points' + (s > prev ? (prev ? ' · New level record!' : '') : ' · Level record: ' + prev.toLocaleString()),
      'Run score: ' + runScore.toLocaleString() + (runScore > bestRun ? ' · New high score!' : ' · High score: ' + bestRun.toLocaleString()),
      [['N', 'Level ' + (n + 1)], ['R', 'Replay'], ['M', 'Levels']], 'Level ' + (n + 1) + ' is unlocked.');
  }
  function endlessLose(why) {
    const bestRun = store.get('endless.bestRun', 0);
    showOverlay('BLACKOUT', why, 'Run score: ' + runScore.toLocaleString() + ' · High score: ' + Math.max(bestRun, runScore).toLocaleString(), [['R', 'Try level ' + G.L.n + ' again'], ['M', 'Levels']], '');
  }
  function endlessMenu() {
    paused = false; scene = 'menu'; G = null; say('', 0); hudEl.classList.add('hide');
    const unlocked = store.get('endless.unlocked', 1), bestRun = store.get('endless.bestRun', 0);
    let tiles = '';
    for (let n = 1; n <= unlocked + 1; n++) {
      const best = store.get('endless.best.' + n, 0), locked = n > unlocked;
      tiles += `<button class="lvl${locked ? ' locked' : ''}${n === unlocked ? ' current' : ''}" data-n="${n}" ${locked ? 'disabled aria-label="Level ' + n + ' locked"' : ''}><b>${n}</b><span>${locked ? 'Locked' : best ? best.toLocaleString() : 'New'}</span></button>`;
    }
    overlay.className = 'overlay show menu';
    overlay.innerHTML = `<div class="card menu-card endless-card"><p class="eyebrow">Barangay Lights · Endless Mode</p><h1>ENDLESS<br><span>LIGHTS</span></h1>
      <p class="story">The storms never stop. Every level adds more posts, more live wires and less time, forever. Clear levels in a row to build your <b>run score</b>.</p>
      <div class="records"><div><span>High score</span><b>${bestRun.toLocaleString()}</b></div><div><span>Levels unlocked</span><b>${unlocked}</b></div></div>
      <div class="actions"><button data-k="enter" class="primary"><kbd>Enter</kbd>${unlocked > 1 ? 'Continue: Level ' + unlocked : 'Start Level 1'}</button></div>
      <p class="pick">Or replay any level (best score shown):</p>
      <div class="levels" role="list">${tiles}</div>
      <p class="credit">Points: 100 per post, 10 per second left, 150 per heart, 50 per coin, ×1.1 more each level.</p></div>`;
    overlay.querySelector('[data-k="enter"]').addEventListener('click', () => { audio(); sfx.ui(); onKey('enter'); });
    overlay.querySelectorAll('.lvl:not(.locked)').forEach(b => b.addEventListener('click', () => { audio(); sfx.ui(); startLevel(+b.dataset.n - 1); }));
    overlay.querySelector('[data-k="enter"]').focus({ preventScroll: true });
    const cur = overlay.querySelector('.lvl.current'); if (cur) cur.scrollIntoView({ block: 'nearest' });
  }

  // ---------- phones: landscape only ----------
  const portraitMQ = matchMedia('(pointer: coarse) and (orientation: portrait)');
  function goLandscape() { // Android Chrome: fullscreen + lock; iPhone ignores this and shows the rotate screen
    if (!COARSE || EMBED_MODE) return;
    try {
      const el = document.documentElement, fs = el.requestFullscreen || el.webkitRequestFullscreen;
      const lock = () => { try { const p = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (p && p.catch) p.catch(() => {}); } catch (_) {} };
      if (fs && !document.fullscreenElement && !document.webkitFullscreenElement) { const p = fs.call(el); if (p && p.then) p.then(lock, () => {}); else lock(); } else lock();
    } catch (_) {}
  }
  function onOrient() { if (portraitMQ.matches && G && !G.over && scene === 'level') setPaused(true); }
  if (portraitMQ.addEventListener) portraitMQ.addEventListener('change', onOrient); else if (portraitMQ.addListener) portraitMQ.addListener(onOrient);
  addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('.overlay button, .pad, #game')) goLandscape(); }, { passive: true });

  // ---------- update ----------
  function update(dt) {
    t += dt;
    if (!G || scene !== 'level' || paused) return;
    stepFx(dt);
    for (const p of G.posts) p.glow = Math.min(1, p.glow + (p.fixed ? dt * 2.5 : 0));
    G.flash = Math.max(0, G.flash - dt * 2.5);
    if (G.msgTime > 0) { G.msgTime -= dt; if (G.msgTime <= 0 && !G.over) say('', 0); }
    if (G.over || G.frozen) return;
    G.timeLeft -= dt; G.hurtCd -= dt; G.age = (G.age || 0) + dt;
    if (G.timeLeft <= 0) { G.timeLeft = 0; lose('The storm arrived before the street was fixed.'); return; }

    let x = 0, z = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) z += 1;
    if (keys.has('s') || keys.has('arrowdown')) z -= 1;
    if (touchDir.x || touchDir.z) { x = touchDir.x; z = touchDir.z; }
    const len = Math.hypot(x, z);
    const P = G.player; G.lastMove = Math.max(0, (G.lastMove || 0) - dt);
    if (len > 0) {
      x /= Math.max(1, len); z /= Math.max(1, len);
      P.x = Math.max(-BOUND_X, Math.min(BOUND_X, P.x + x * SPEED * dt));
      P.z = Math.max(-BOUND_Z, Math.min(BOUND_Z, P.z + z * SPEED * dt));
      G.lastMove = 0.12; P.fx += (x - P.fx) * 0.3; P.fz += (z - P.fz) * 0.3; P.step += dt * 10;
    }
    for (const it of G.pickups) if (it.alive && Math.hypot(it.x - P.x, it.z - P.z) < PICK_R[it.name]) { if (!it.inside && tryPick(it)) it.alive = false; it.inside = true; } else it.inside = false;
    for (const c of G.coinList) if (c.alive && Math.hypot(c.x - P.x, c.z - P.z) < COIN_R) { c.alive = false; G.coins++; sfx.coin(); burst(c.x, c.z, 'rgba(255,210,60,A)', 12, 4.5); ring(c.x, c.z, 'rgba(255,210,60,A)'); }
    for (const h of G.hazards) if (h.amp) h.z = h.z0 + Math.sin(G.age * h.speed + h.phase) * h.amp;
    for (const h of G.hazards) if (Math.abs(h.x - P.x) < HAZ_HALF && Math.abs(h.z - P.z) < HAZ_HALF) hurt();

    G.cam.x += (P.x - G.cam.x) * Math.min(1, dt * 5);
    G.cam.z += (P.z - G.cam.z) * Math.min(1, dt * 5);
    clampCam();
    renderHud();
  }

  function clampCam() {
    const hw = W / 2 / SCALE, hh = H / 2 / SCALE;
    G.cam.x = hw >= 33 ? 0 : Math.max(-33 + hw, Math.min(33 - hw, G.cam.x));
    G.cam.z = hh >= 17 ? 1 : Math.max(-17 + hh, Math.min(18 - hh, G.cam.z));
  }
  let hudHtml = '', hudHearts = HEARTS;
  function renderHud() {
    const tl = Math.ceil(Math.max(0, G.timeLeft));
    const hv = Math.max(0, G.hearts), HS = '<svg class="h%" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 14.2 1.9 8.3C.2 6.6.6 3.3 3.3 2.4c1.8-.6 3.5.2 4.7 1.8 1.2-1.6 2.9-2.4 4.7-1.8 2.7.9 3.1 4.2 1.4 5.9z"/></svg>';
    const hearts = MS.hazards ? `<div class="stat"><span class="k">Hearts</span><span class="v hearts" aria-label="${hv} of ${HEARTS} hearts">${Array.from({ length: HEARTS }, (_, i) => HS.replace('%', i < hv ? ' on' : (i === hv && hudHearts > hv ? ' lost' : ''))).join('')}</span></div>` : '';
    const tools = MS.tools ? `<div class="stat"><span class="k">Tools</span><span class="v">${G.tools.length ? G.tools.map(n => `<em class="chip ${n.toLowerCase()}">${n}</em>`).join('') : '<em class="chip none">none</em>'}</span></div>` : '';
    const score = MS.endless ? `<div class="stat"><span class="k">Score</span><span class="v">${runScore}</span></div>` : '';
    const coins = MS.coins ? `<div class="stat"><span class="k">Coins</span><span class="v">${G.coins}</span></div>` : '';
    const html = `<div class="hud-top"><b>${G.name}</b><span class="ver">${MS.ver}</span></div>
      <div class="storm ${tl <= 20 ? 'danger' : ''}"><span class="k">Storm in</span><span class="v">${tl}s</span><span class="bar"><i style="width:${Math.round((G.timeLeft / G.L.time) * 200) / 2}%"></i></span></div>
      <div class="stat"><span class="k">Posts fixed</span><span class="v">${G.next}/${G.posts.length}</span></div>${hearts}${tools}${coins}${score}`;
    if (html !== hudHtml) { hudEl.innerHTML = hudHtml = html; }
    hudHearts = hv;
  }

  // ---------- rendering ----------
  const HOUSE = ['#e0993a', '#3c74c7', '#c95050', '#4fa86a'];
  function sx(x) { return W / 2 + (x - G.cam.x) * SCALE; }
  function sy(z) { return H / 2 - (z - G.cam.z) * SCALE; }
  const rain = Array.from({ length: 160 }, () => ({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.8 }));

  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#070a14'; ctx.fillRect(0, 0, W, H);
    if (!G) { drawMenuBg(); return; }
    const sk = shake * shake * SCALE * 0.35; if (sk) ctx.setTransform(DPR, 0, 0, DPR, (Math.random() - 0.5) * sk * DPR, (Math.random() - 0.5) * sk * DPR);
    // ground
    rect(-32, 11, 64, 22, '#2c2e35');
    rect(-32, 11.5, 64, 3, '#5f6168'); rect(-32, -8.5, 64, 3, '#5f6168');
    ctx.strokeStyle = 'rgba(255,214,120,.35)'; ctx.lineWidth = Math.max(1, SCALE * 0.08); ctx.setLineDash([SCALE * 1.6, SCALE * 1.2]);
    ctx.beginPath(); ctx.moveTo(sx(-32), sy(0)); ctx.lineTo(sx(32), sy(0)); ctx.stroke(); ctx.setLineDash([]);
    // houses north (behind) and south (front)
    for (let i = 0; i < 8; i++) house(-28 + i * 8, 14, HOUSE[i % 4]);
    decor(12.3, 1);
    // hazards
    for (const h of G.hazards) {
      const k = (Math.sin(t * 4 * Math.PI) + 1) / 2;
      ctx.fillStyle = `rgb(255,${Math.round(40 + 190 * k)},40)`;
      rect(h.x - 1.25, h.z + 1.25, 2.5, 2.5, null, true);
      ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 2; zig(h.x - 1.1, h.z, h.x + 1.1, h.z);
    }
    // coins + tools
    for (const c of G.coinList) if (c.alive) { const w = Math.abs(Math.cos(t * Math.PI)) * 0.35 + 0.05; ellipse(c.x, c.z, w, 0.35, '#ffcc22', '#a87900'); }
    for (const it of G.pickups) if (it.alive) tool(it);
    // wires + posts
    ctx.strokeStyle = '#111'; ctx.lineWidth = Math.max(1, SCALE * 0.07);
    for (let i = 0; i + 1 < G.posts.length; i++) { const a = G.posts[i], b = G.posts[i + 1]; ctx.beginPath(); ctx.moveTo(sx(a.x), sy(a.z) - SCALE * 2.6); ctx.quadraticCurveTo((sx(a.x) + sx(b.x)) / 2, (sy(a.z) + sy(b.z)) / 2 - SCALE * 2.0, sx(b.x), sy(b.z) - SCALE * 2.6); ctx.stroke(); }
    const items = [...G.posts.map(p => ({ z: p.z, f: () => post(p) })), { z: G.player.z, f: player }];
    items.sort((a, b) => b.z - a.z).forEach(o => o.f());
    for (let i = 0; i < 8; i++) house(-24 + i * 8, -14, HOUSE[(i + 2) % 4]);
    decor(-12.2, 0);
    lighting();
    drawFx();
    for (const a of labels) drawLabel(...a); labels = [];
    if (!reduceMotion) drawRain();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (G.flash > 0) { ctx.fillStyle = `rgba(255,40,40,${G.flash * 0.28})`; ctx.fillRect(0, 0, W, H); }
  }

  function rect(x, z, w, d, fill, noFill) { if (fill) ctx.fillStyle = fill; ctx.fillRect(sx(x), sy(z), w * SCALE, d * SCALE); }
  function ellipse(x, z, rx, rz, fill, stroke) { ctx.beginPath(); ctx.ellipse(sx(x), sy(z), rx * SCALE, rz * SCALE, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); } }
  function zig(x1, z, x2) { ctx.beginPath(); const n = 6; for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, dz = (i % 2 ? 0.35 : -0.35) * (0.6 + 0.4 * Math.sin(t * 20 + i)); i ? ctx.lineTo(sx(x), sy(z + dz)) : ctx.moveTo(sx(x), sy(z + dz)); } ctx.stroke(); }
  function house(x, z, col) {
    const X = sx(x - 3), Y = sy(z + 2), w = 6 * SCALE, d = 4 * SCALE, h = 1.4 * SCALE;
    ctx.fillStyle = shade(col, -0.35); ctx.fillRect(X, Y + d - h * 0.2, w, h * 0.6);
    ctx.fillStyle = col; ctx.fillRect(X, Y - h, w, d);
    ctx.fillStyle = shade(col, 0.15); ctx.beginPath(); ctx.moveTo(X - 4, Y - h); ctx.lineTo(X + w / 2, Y - h - SCALE * 1.1); ctx.lineTo(X + w + 4, Y - h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = G && G.won ? '#ffd77a' : '#1b2233';
    for (let i = 0; i < 2; i++) ctx.fillRect(X + w * (0.22 + i * 0.4), Y - h + d * 0.3, w * 0.16, d * 0.28);
  }
  function shade(hex, a) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const f = v => Math.max(0, Math.min(255, Math.round(a < 0 ? v * (1 + a) : v + (255 - v) * a))); return `rgb(${f(r)},${f(g)},${f(b)})`; }
  function tool(it) {
    const bob = Math.sin(t * 3 + it.x) * 0.12, X = sx(it.x), Y = sy(it.z + bob);
    ctx.save(); ctx.translate(X, Y); ctx.rotate(t * Math.PI / 2);
    if (it.name === 'Fuse') { ctx.fillStyle = '#33e6e6'; ctx.beginPath(); ctx.arc(0, 0, SCALE * 0.32, 0, 7); ctx.fill(); ctx.fillStyle = '#0a5c5c'; ctx.fillRect(-SCALE * 0.08, -SCALE * 0.2, SCALE * 0.16, SCALE * 0.4); }
    else { ctx.fillStyle = '#ff8a1a'; ctx.fillRect(-SCALE * 0.42, -SCALE * 0.42, SCALE * 0.84, SCALE * 0.84); ctx.strokeStyle = '#5a2a00'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, SCALE * 0.22, 0, 7); ctx.stroke(); }
    ctx.restore();
    label(it.name, it.x, it.z - 0.9, 'rgba(255,255,255,.75)', 0.38);
  }
  function post(p) {
    const X = sx(p.x), Y = sy(p.z), top = Y - SCALE * 2.7;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(X, Y, SCALE * 0.4, SCALE * 0.16, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#735a40'; ctx.fillRect(X - SCALE * 0.12, top, SCALE * 0.24, Y - top);
    ctx.fillStyle = '#5a4632'; ctx.fillRect(X - SCALE * 0.6, top + SCALE * 0.15, SCALE * 1.2, SCALE * 0.12);
    const on = p.fixed;
    ctx.beginPath(); ctx.arc(X, top - SCALE * 0.15, SCALE * 0.26, 0, 7); ctx.fillStyle = on ? '#ffe680' : '#333'; ctx.fill();
    const isNext = G.posts[G.next] === p && !G.over;
    const txt = on ? p.order + ' ON' : p.order + (MS.tools ? ' (' + p.tool + ')' : '');
    label(txt, p.x, p.z + 3.55, on ? '#ffe14d' : (isNext ? '#fff' : 'rgba(255,255,255,.7)'), 0.5, isNext);
  }
  let labels = [];
  function label(...a) { labels.push(a); }
  function drawLabel(s, x, z, col, size, ring) {
    ctx.font = `700 ${Math.round(SCALE * size)}px Figtree, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const X = sx(x), Y = sy(z), w = ctx.measureText(s).width + SCALE * 0.5, h = SCALE * size * 1.6;
    ctx.fillStyle = 'rgba(8,10,20,.72)'; roundRect(X - w / 2, Y - h / 2, w, h, h / 2); ctx.fill();
    if (ring) { ctx.strokeStyle = `rgba(255,214,90,${0.55 + 0.45 * Math.sin(t * 5)})`; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = col; ctx.fillText(s, X, Y + 1);
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function player() {
    const P = G.player, X = sx(P.x), Y = sy(P.z), S = SCALE;
    const moving = G.lastMove > 0, sw = moving ? Math.sin(P.step) : 0;
    const bob = moving ? Math.abs(Math.sin(P.step)) * S * 0.08 : Math.sin(t * 2.2) * S * 0.025;
    const face = P.fx >= 0 ? 1 : -1;
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(X, Y, S * 0.5, S * 0.2, 0, 0, 7); ctx.fill();
    // legs
    ctx.strokeStyle = '#21324f'; ctx.lineCap = 'round'; ctx.lineWidth = S * 0.2;
    ctx.beginPath(); ctx.moveTo(X - S * 0.16, Y - S * 0.55 - bob); ctx.lineTo(X - S * 0.16 + sw * S * 0.2, Y - S * 0.08);
    ctx.moveTo(X + S * 0.16, Y - S * 0.55 - bob); ctx.lineTo(X + S * 0.16 - sw * S * 0.2, Y - S * 0.08); ctx.stroke();
    // body (blue coverall) with reflective stripe
    ctx.fillStyle = '#1a80ff'; roundRect(X - S * 0.42, Y - S * 1.45 - bob, S * 0.84, S * 1.0, S * 0.36); ctx.fill();
    ctx.fillStyle = 'rgba(255,230,120,.85)'; ctx.fillRect(X - S * 0.42, Y - S * 0.86 - bob, S * 0.84, S * 0.09);
    // arms swing opposite to legs
    ctx.strokeStyle = '#1569d6'; ctx.lineWidth = S * 0.16;
    ctx.beginPath(); ctx.moveTo(X - S * 0.42, Y - S * 1.2 - bob); ctx.lineTo(X - S * 0.5 - sw * S * 0.16, Y - S * 0.8 - bob);
    ctx.moveTo(X + S * 0.42, Y - S * 1.2 - bob); ctx.lineTo(X + S * 0.5 + sw * S * 0.16, Y - S * 0.8 - bob); ctx.stroke();
    // head + hard hat with brim toward facing direction
    ctx.fillStyle = '#c98b5e'; ctx.beginPath(); ctx.arc(X, Y - S * 1.62 - bob, S * 0.27, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd21f'; ctx.beginPath(); ctx.ellipse(X, Y - S * 1.74 - bob, S * 0.32, S * 0.24, 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(X - S * 0.34 + (face > 0 ? S * 0.08 : -S * 0.08), Y - S * 1.76 - bob, S * 0.68, S * 0.07);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X + P.fx * S * 0.12, Y - S * 1.6 - bob - P.fz * S * 0.05, S * 0.05, 0, 7); ctx.fill();
    ctx.lineCap = 'butt';
  }
  // neighbourhood details outside the walkable area (decoration only)
  function decor(z, row) {
    for (let i = 0; i < 9; i++) {
      const x = (row ? -32 : -28) + i * 8, X = sx(x), Y = sy(z), S = SCALE;
      if (i % 3 === 0) { // banana plant
        ctx.fillStyle = '#3d2a1a'; ctx.fillRect(X - S * 0.06, Y - S * 0.9, S * 0.12, S * 0.9);
        ctx.fillStyle = i % 2 ? '#2f7d45' : '#3a8f52';
        for (let k = 0; k < 4; k++) { const a = -Math.PI / 2 + (k - 1.5) * 0.7 + Math.sin(t * 1.3 + i + k) * 0.06; ctx.beginPath(); ctx.ellipse(X + Math.cos(a) * S * 0.45, Y - S * 0.95 + Math.sin(a) * S * 0.35, S * 0.5, S * 0.14, a, 0, 7); ctx.fill(); }
      } else if (i % 3 === 1) { // clay pot with flowers
        ctx.fillStyle = '#a5532f'; ctx.beginPath(); ctx.moveTo(X - S * 0.3, Y - S * 0.4); ctx.lineTo(X + S * 0.3, Y - S * 0.4); ctx.lineTo(X + S * 0.22, Y); ctx.lineTo(X - S * 0.22, Y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#2f7d45'; ctx.beginPath(); ctx.arc(X, Y - S * 0.55, S * 0.3, 0, 7); ctx.fill();
        ctx.fillStyle = ['#ff6b8a', '#ffd34d', '#ffffff'][i % 3 === 1 && i % 2 ? 0 : 1]; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(X + (k - 1) * S * 0.16, Y - S * 0.66 - (k % 2) * S * 0.08, S * 0.07, 0, 7); ctx.fill(); }
      } else { // bamboo fence
        ctx.fillStyle = '#9c8452'; for (let k = -2; k <= 2; k++) ctx.fillRect(X + k * S * 0.18 - S * 0.04, Y - S * 0.7, S * 0.08, S * 0.7);
        ctx.fillRect(X - S * 0.45, Y - S * 0.5, S * 0.9, S * 0.06);
      }
    }
  }
  function lighting() {
    // darkness layer with light holes (headlamp, fixed posts, sparks, all lamps when won)
    lctx.setTransform(DPR, 0, 0, DPR, 0, 0); lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, W, H); lctx.fillStyle = G.won ? 'rgba(10,14,32,.22)' : 'rgba(6,9,24,.62)'; lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'destination-out';
    const hole = (x, z, r, a) => { const X = sx(x), Y = sy(z), R = r * SCALE; const g = lctx.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); lctx.fillStyle = g; lctx.fillRect(X - R, Y - R, R * 2, R * 2); };
    hole(G.player.x, G.player.z, 5.5, 0.85);
    for (const p of G.posts) if (p.glow > 0) hole(p.x, p.z + 1, 7 * p.glow, 0.95);
    for (const h of G.hazards) hole(h.x, h.z, 3, 0.5 + 0.3 * Math.sin(t * 12));
    if (G.won) for (let i = 0; i < 6; i++) hole(-25 + i * 10, 0, 9, 0.9);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(light, 0, 0); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    // warm glow additive
    ctx.globalCompositeOperation = 'lighter';
    const glow = (x, z, r, c) => { const X = sx(x), Y = sy(z), R = r * SCALE; const g = ctx.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(X - R, Y - R, R * 2, R * 2); };
    for (const p of G.posts) if (p.glow > 0) glow(p.x, p.z + 2.6, 2.4 * p.glow, 'rgba(255,200,90,.55)');
    for (const it of G.pickups) if (it.alive) glow(it.x, it.z, 1.3, it.name === 'Fuse' ? 'rgba(51,230,230,.35)' : 'rgba(255,138,26,.35)');
    for (const c of G.coinList) if (c.alive) glow(c.x, c.z, 1, 'rgba(255,204,34,.3)');
    for (const h of G.hazards) glow(h.x, h.z, 2.2, `rgba(255,40,30,${0.25 + 0.15 * Math.sin(t * 12)})`);
    ctx.globalCompositeOperation = 'source-over';
  }
  function drawRain() {
    ctx.strokeStyle = 'rgba(170,190,255,.22)'; ctx.lineWidth = 1; ctx.beginPath();
    for (const r of rain) { r.y += 0.018 * r.s; r.x -= 0.004 * r.s; if (r.y > 1) { r.y = 0; r.x = Math.random() * 1.1; } const X = r.x * W, Y = r.y * H; ctx.moveTo(X, Y); ctx.lineTo(X - 4 * r.s, Y + 14 * r.s); }
    ctx.stroke();
  }
  function drawMenuBg() {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.35, 0, W * 0.5, H * 0.35, Math.max(W, H) * 0.7);
    g.addColorStop(0, '#16224a'); g.addColorStop(1, '#05070f'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (!reduceMotion) drawRain();
  }

  // ---------- loop ----------
  let last = performance.now();
  function frame(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); draw(); requestAnimationFrame(frame); }

  resize();
  const EMBED = EMBED_MODE;
  if (EMBED) {
    // preview on the home page: a still scene from Street 3 (no input, no timer)
    startLevel(2); say('', 0);
    G.posts.slice(0, 2).forEach(p => { p.fixed = true; p.glow = 1; }); G.next = 2; G.frozen = true;
    G.player.x = -3; G.player.z = -3.6; G.cam.x = -3; G.cam.z = 0; clampCam(); renderHud();
  } else if (MS.menu) showMenu(); else startLevel(0);
  requestAnimationFrame(frame);

  // test hook (used by the automated playtest; harmless for players)
  window.__BL = { get state() { return G; }, get paused() { return paused; }, get run() { return runScore; }, startLevel, onKey, update, MILESTONE: M };
})();
