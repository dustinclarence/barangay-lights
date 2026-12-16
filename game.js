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
  };

  // ---------- constants (from the C# scripts) ----------
  const SPEED = 6, FIX_RANGE = 2.2, MAX_TOOLS = 2, HEARTS = 3, HURT_CD = 1.5;
  const PLAYER_R = 0.5, BOUND_X = 32 - PLAYER_R, BOUND_Z = 11.3 - PLAYER_R;
  const PICK_R = { Fuse: 0.3 + PLAYER_R, Wire: 0.45 + PLAYER_R }, COIN_R = 0.35 + PLAYER_R;
  const HAZ_HALF = 1.25 + PLAYER_R; // 2.5 m live-wire pad

  const params = new URLSearchParams(location.search);
  const M = MILESTONES[params.get('m')] ? +params.get('m') : 3;
  const MS = MILESTONES[M];

  // ---------- DOM ----------
  const cv = document.getElementById('game'), ctx = cv.getContext('2d');
  const hudEl = document.getElementById('hud'), msgEl = document.getElementById('msg');
  const overlay = document.getElementById('overlay');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const light = document.createElement('canvas'), lctx = light.getContext('2d');
  let W = 0, H = 0, DPR = 1, SCALE = 30;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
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
  document.querySelectorAll('[data-dir]').forEach(b => {
    const [x, z] = b.dataset.dir.split(',').map(Number);
    const on = e => { e.preventDefault(); touchDir = { x, z }; b.classList.add('down'); };
    const off = e => { e.preventDefault(); touchDir = { x: 0, z: 0 }; b.classList.remove('down'); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
  });
  document.querySelectorAll('[data-key]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); onKey(b.dataset.key); }));

  // ---------- state ----------
  let scene = MS.menu ? 'menu' : 'level';
  let G = null, levelIndex = 0, t = 0;

  function startLevel(i) {
    levelIndex = i; const L = LEVELS[i];
    const isLast = i + 1 >= MS.levels;
    G = {
      L, name: L.name, timeLeft: L.time, hearts: HEARTS, coins: 0, tools: [], next: 0, over: false, won: false,
      hurtCd: 0, msg: '', msgTime: 0, isLast, flash: 0,
      player: { x: -28, z: 0, fx: 1, fz: 0, step: 0 },
      posts: L.posts.map((p, k) => ({ x: p[0], z: p[1], order: k + 1, tool: L.tools[k], fixed: false, glow: 0 })),
      pickups: MS.tools ? L.toolSpots.map((p, k) => ({ x: p[0], z: p[1], name: L.toolNames[k], alive: true })) : [],
      hazards: MS.hazards ? L.hazards.map(p => ({ x: p[0], z: p[1] })) : [],
      coinList: MS.coins ? L.coins.map(p => ({ x: p[0], z: p[1], alive: true })) : [],
      cam: { x: -28, z: 0 },
    };
    clampCam(); scene = 'level'; hideOverlay();
    say(L.name + ': fix the posts in order (1, 2, 3...) before the storm!', 4);
  }

  function say(s, sec) { if (!G) return; G.msg = s; G.msgTime = sec; msgEl.textContent = s; msgEl.classList.toggle('show', !!s); }

  function onKey(k) {
    if (scene === 'menu') { if (k === 'enter' || k === '1') startLevel(0); return; }
    if (!G) return;
    if (G.over) {
      if (k === 'r') startLevel(levelIndex);
      else if (k === 'n' && G.won && !G.isLast) startLevel(levelIndex + 1);
      else if (k === 'm') { if (MS.menu) showMenu(); else startLevel(0); }
      return;
    }
    if (k === 'e') tryFixNearby();
  }

  function tryFixNearby() {
    for (const p of G.posts) if (!p.fixed && Math.hypot(p.x - G.player.x, p.z - G.player.z) < FIX_RANGE) { tryFix(p); return; }
  }
  function tryFix(p) {
    const nextPost = G.posts[G.next];
    if (p !== nextPost) { say('Fix post ' + (G.next + 1) + ' first! Power flows in order.', 2); return; }
    if (MS.tools && !G.tools.includes(p.tool)) { say('Post ' + p.order + ' needs a ' + p.tool + '.', 2); return; }
    if (MS.tools) G.tools.splice(G.tools.indexOf(p.tool), 1);
    p.fixed = true; G.next++;
    if (G.next >= G.posts.length) win();
    else say('Post ' + p.order + ' is ON! Next: post ' + (G.next + 1) + '.', 2);
  }
  function tryPick(item) {
    if (G.tools.length >= MAX_TOOLS) { say('Your hands are full (2 tools max).', 1.5); return false; }
    G.tools.push(item.name); say('Picked up a ' + item.name + '.', 1.5); return true;
  }
  function hurt() {
    if (G.hurtCd > 0 || G.over) return;
    G.hurtCd = HURT_CD; G.hearts--; G.flash = 1;
    say('Ouch! Live wire! Hearts left: ' + G.hearts, 1.5);
    if (G.hearts <= 0) lose('You were hurt by live wires too many times.');
  }
  function win() {
    G.won = G.over = true;
    const tl = 'Time left: ' + Math.ceil(G.timeLeft) + 's' + (MS.coins ? '   ·   Coins: ' + G.coins : '');
    showOverlay('STREET LIGHTS ON!', G.name + ' has power again!', tl,
      G.isLast ? (MS.menu ? [['M', 'Main menu'], ['R', 'Replay street']] : [['R', 'Replay']]) : [['N', 'Next street'], ['R', 'Replay'], ['M', MS.menu ? 'Menu' : 'Restart']],
      G.isLast && M === 3 ? 'You restored power to the whole barangay!' : '');
  }
  function lose(why) {
    G.over = true;
    showOverlay('BLACKOUT', why, '', [['R', 'Try again'], ['M', MS.menu ? 'Menu' : 'Restart']], '');
  }

  // ---------- overlay ----------
  function showOverlay(title, line, sub, actions, extra) {
    say('', 0); hudEl.classList.add('hide');
    overlay.className = 'overlay show ' + (G && G.won ? 'win' : 'lose');
    overlay.innerHTML = `<div class="card"><p class="eyebrow">${MS.ver} · ${G ? G.name : ''}</p><h2>${title}</h2><p class="line">${line}</p>${extra ? `<p class="line strong">${extra}</p>` : ''}${sub ? `<p class="sub">${sub}</p>` : ''}<div class="actions">${actions.map(([k, l]) => `<button data-k="${k.toLowerCase()}"><kbd>${k}</kbd>${l}</button>`).join('')}</div></div>`;
    overlay.querySelectorAll('button').forEach(b => b.addEventListener('click', () => onKey(b.dataset.k)));
    const first = overlay.querySelector('button'); if (first) first.focus({ preventScroll: true });
  }
  function hideOverlay() { overlay.className = 'overlay'; overlay.innerHTML = ''; hudEl.classList.remove('hide'); }
  function showMenu() {
    scene = 'menu'; G = null; say('', 0); hudEl.classList.add('hide');
    overlay.className = 'overlay show menu';
    overlay.innerHTML = `<div class="card menu-card"><p class="eyebrow">Game Development · ${MS.ver}</p><h1>BARANGAY<br><span>LIGHTS</span></h1>
      <p class="story">A typhoon knocked out the power in the barangay. You are <b>Ayo</b>, a young volunteer lineman. Fix the power posts <b>in order</b> before the next storm arrives. Watch out for live wires!</p>
      <ul class="controls"><li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / arrows<span>Move</span></li><li><kbd>E</kbd><span>Fix a post</span></li><li><span class="dot fuse"></span><span class="dot wire"></span><span>Carry up to 2 tools (Fuse / Wire)</span></li></ul>
      <div class="actions"><button data-k="enter" class="primary"><kbd>Enter</kbd>Start game</button></div>
      <p class="credit">Game Development Project – Dustin Clarence Costo, BSIT401B</p></div>`;
    overlay.querySelector('button').addEventListener('click', () => onKey('enter'));
    overlay.querySelector('button').focus({ preventScroll: true });
  }

  // ---------- update ----------
  function update(dt) {
    t += dt;
    if (!G || scene !== 'level') return;
    for (const p of G.posts) p.glow = Math.min(1, p.glow + (p.fixed ? dt * 2.5 : 0));
    G.flash = Math.max(0, G.flash - dt * 2.5);
    if (G.msgTime > 0) { G.msgTime -= dt; if (G.msgTime <= 0 && !G.over) say('', 0); }
    if (G.over || G.frozen) return;
    G.timeLeft -= dt; G.hurtCd -= dt;
    if (G.timeLeft <= 0) { G.timeLeft = 0; lose('The storm arrived before the street was fixed.'); return; }

    let x = 0, z = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) z += 1;
    if (keys.has('s') || keys.has('arrowdown')) z -= 1;
    if (touchDir.x || touchDir.z) { x = touchDir.x; z = touchDir.z; }
    const len = Math.hypot(x, z);
    const P = G.player;
    if (len > 0) {
      x /= Math.max(1, len); z /= Math.max(1, len);
      P.x = Math.max(-BOUND_X, Math.min(BOUND_X, P.x + x * SPEED * dt));
      P.z = Math.max(-BOUND_Z, Math.min(BOUND_Z, P.z + z * SPEED * dt));
      P.fx += (x - P.fx) * 0.3; P.fz += (z - P.fz) * 0.3; P.step += dt * 10;
    }
    for (const it of G.pickups) if (it.alive && Math.hypot(it.x - P.x, it.z - P.z) < PICK_R[it.name]) { if (!it.inside && tryPick(it)) it.alive = false; it.inside = true; } else it.inside = false;
    for (const c of G.coinList) if (c.alive && Math.hypot(c.x - P.x, c.z - P.z) < COIN_R) { c.alive = false; G.coins++; }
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
  function renderHud() {
    const tl = Math.ceil(Math.max(0, G.timeLeft));
    const hearts = MS.hazards ? `<div class="stat"><span class="k">Hearts</span><span class="v hearts">${'<i class="h on"></i>'.repeat(Math.max(0, G.hearts))}${'<i class="h"></i>'.repeat(HEARTS - Math.max(0, G.hearts))}</span></div>` : '';
    const tools = MS.tools ? `<div class="stat"><span class="k">Tools</span><span class="v">${G.tools.length ? G.tools.map(n => `<em class="chip ${n.toLowerCase()}">${n}</em>`).join('') : '<em class="chip none">none</em>'}</span></div>` : '';
    const coins = MS.coins ? `<div class="stat"><span class="k">Coins</span><span class="v">${G.coins}</span></div>` : '';
    hudEl.innerHTML = `<div class="hud-top"><b>${G.name}</b><span class="ver">${MS.ver}</span></div>
      <div class="storm ${tl <= 20 ? 'danger' : ''}"><span class="k">Storm in</span><span class="v">${tl}s</span><span class="bar"><i style="width:${(G.timeLeft / G.L.time) * 100}%"></i></span></div>
      <div class="stat"><span class="k">Posts fixed</span><span class="v">${G.next}/${G.posts.length}</span></div>${hearts}${tools}${coins}`;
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
    // ground
    rect(-32, 11, 64, 22, '#2c2e35');
    rect(-32, 11.5, 64, 3, '#5f6168'); rect(-32, -8.5, 64, 3, '#5f6168');
    ctx.strokeStyle = 'rgba(255,214,120,.35)'; ctx.lineWidth = Math.max(1, SCALE * 0.08); ctx.setLineDash([SCALE * 1.6, SCALE * 1.2]);
    ctx.beginPath(); ctx.moveTo(sx(-32), sy(0)); ctx.lineTo(sx(32), sy(0)); ctx.stroke(); ctx.setLineDash([]);
    // houses north (behind) and south (front)
    for (let i = 0; i < 8; i++) house(-28 + i * 8, 14, HOUSE[i % 4]);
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
    lighting();
    for (const a of labels) drawLabel(...a); labels = [];
    if (!reduceMotion) drawRain();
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
    ctx.font = `700 ${Math.round(SCALE * size)}px Inter, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const X = sx(x), Y = sy(z), w = ctx.measureText(s).width + SCALE * 0.5, h = SCALE * size * 1.6;
    ctx.fillStyle = 'rgba(8,10,20,.72)'; roundRect(X - w / 2, Y - h / 2, w, h, h / 2); ctx.fill();
    if (ring) { ctx.strokeStyle = `rgba(255,214,90,${0.55 + 0.45 * Math.sin(t * 5)})`; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = col; ctx.fillText(s, X, Y + 1);
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function player() {
    const P = G.player, X = sx(P.x), Y = sy(P.z), bob = Math.abs(Math.sin(P.step)) * SCALE * 0.08;
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(X, Y, SCALE * 0.5, SCALE * 0.2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#1a80ff'; roundRect(X - SCALE * 0.42, Y - SCALE * 1.45 - bob, SCALE * 0.84, SCALE * 1.4, SCALE * 0.4); ctx.fill();
    ctx.fillStyle = '#ffd21f'; ctx.beginPath(); ctx.ellipse(X, Y - SCALE * 1.5 - bob, SCALE * 0.46, SCALE * 0.2, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(X - SCALE * 0.5, Y - SCALE * 1.52 - bob, SCALE, SCALE * 0.08);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(X + P.fx * SCALE * 0.18, Y - SCALE * 1.15 - bob - P.fz * SCALE * 0.06, SCALE * 0.07, 0, 7); ctx.fill();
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
  const EMBED = params.get('embed') === '1';
  if (EMBED) {
    // preview on the home page: a still scene from Street 3 (no input, no timer)
    startLevel(2); say('', 0);
    G.posts.slice(0, 2).forEach(p => { p.fixed = true; p.glow = 1; }); G.next = 2; G.frozen = true;
    G.player.x = -3; G.player.z = -3.6; G.cam.x = -3; G.cam.z = 0; clampCam(); renderHud();
  } else if (MS.menu) showMenu(); else startLevel(0);
  requestAnimationFrame(frame);

  // test hook (used by the automated playtest; harmless for players)
  window.__BL = { get state() { return G; }, startLevel, onKey, update, MILESTONE: M };
})();
