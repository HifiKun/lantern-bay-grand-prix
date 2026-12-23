// Lantern Bay Grand Prix — an original sunset kart racer.
// Eight karts race three laps of a lantern-lit coastal circuit rendered with a
// pseudo-3D segment road. Systems: grid start + countdown, rival AI with lane
// changes and rubber-banding, item boxes (Ember Chili boost, Tide Bubble shield,
// Moon Peel trap), boost pads, lantern tokens, drift-charge mini-boosts, off-road
// slowdown, kart bumps, lap/position tracking, minimap, pause and a podium finish.

import { KartAudio } from './audio.js';
import {
  project, drawSky, drawSegment, drawSprite, drawItemBox, drawToken, drawPeel, drawKart, roundRect,
} from './render.js';

const W = 960;
const H = 540;
const SEG_LEN = 200;
const RUMBLE = 3;
const ROAD_W = 2100;
const LANES = 3;
const DRAW_DIST = 110;
const CAM_H = 1150;
const CAM_DEPTH = 0.84;
const PLAYER_Z = CAM_H * CAM_DEPTH;
const MAX_SPEED = SEG_LEN * 60;
const TOTAL_LAPS = 3;
const CENTRIFUGAL = 0.31;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new KartAudio();

function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.width = W;
  canvas.height = H;
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  canvas.style.left = `${Math.floor((window.innerWidth - W * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((window.innerHeight - H * scale) / 2)}px`;
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ---------- small helpers ----------
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const overlap = (x1, w1, x2, w2, pct = 1) => {
  const half = (w1 * pct) / 2;
  return !(x1 + half < x2 - (w2 * pct) / 2 || x1 - half > x2 + (w2 * pct) / 2);
};
function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
let seed = 20261222;
function rnd() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}

// ---------- track building ----------
const segments = [];
function lastY() {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}
function addSegment(curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    sprites: [],
    cars: [],
    items: [],
    pad: false,
    p1: { world: { y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    color: Math.floor(n / RUMBLE) % 2,
  });
}
function addRoad(enter, hold, leave, curve, hill) {
  const startY = lastY();
  const endY = startY + hill * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment((curve * n) / enter, lerp(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(curve, lerp(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(curve * (1 - n / leave), lerp(startY, endY, (enter + hold + n) / total));
}
function addSprite(segIndex, type, offset) {
  segments[((segIndex % segments.length) + segments.length) % segments.length].sprites.push({ type, offset });
}

function buildTrack() {
  segments.length = 0;
  // A named circuit: Festival Straight, Lantern S-bends, the Harbor Climb,
  // Moon Gate sweeper, the Market hairpins and the home run past the pier.
  addRoad(25, 25, 25, 0, 0); // Festival Straight (start/finish)
  addRoad(30, 30, 30, 2, 6); // gentle right, rising
  addRoad(30, 30, 30, -3, -4); // Lantern S-bend left
  addRoad(30, 30, 30, 3, 10); // Harbor Climb
  addRoad(25, 25, 25, 0, -8); // crest and drop toward the sea
  addRoad(35, 35, 35, -4, 0); // Moon Gate sweeper
  addRoad(25, 25, 25, 1, 4);
  addRoad(30, 30, 30, 5, -6); // Market hairpin right
  addRoad(30, 30, 30, -5, 2); // Market hairpin left
  addRoad(25, 25, 25, 0, -2); // pier home run
  addRoad(30, 30, 30, 2, 0);
  addRoad(25, 25, 25, -1, 0);
  const total = segments.length;
  for (let i = 0; i < total; i++) {
    const seg = segments[i];
    // Lantern poles line both verges; palms, stalls and rocks fill the coast.
    if (i % 6 === 0) addSprite(i, 'lantern', -1.7);
    if (i % 6 === 3) addSprite(i, 'lantern', 1.7);
    if (i % 11 === 5) addSprite(i, 'palm', i % 22 === 5 ? -2.6 : 2.6);
    if (i % 17 === 8) addSprite(i, 'stall', i % 34 === 8 ? -2.9 : 2.9);
    if (i % 13 === 4) addSprite(i, 'rock', i % 26 === 4 ? 2.4 : -2.4);
    if (i % 23 === 10) addSprite(i, 'banner', 0);
    seg.color = Math.floor(i / RUMBLE) % 2;
  }
  // Start gantry + chequered line.
  addSprite(2, 'gantry', 0);
  segments[0].startLine = true;
  segments[1].startLine = true;
  // Item boxes in rows of three, boost pads and lantern tokens.
  for (const base of [70, 190, 320, 450, 580]) {
    for (const off of [-0.55, 0, 0.55]) {
      segments[base % total].items.push({ kind: 'box', offset: off, taken: 0 });
    }
  }
  for (const base of [130, 390, 640]) segments[base % total].pad = true;
  for (let i = 40; i < total; i += 18) {
    segments[i].items.push({ kind: 'token', offset: ((i / 18) % 3 - 1) * 0.55, taken: 0 });
  }
  return total * SEG_LEN;
}
const TRACK_LEN = buildTrack();
function findSegment(z) {
  return segments[Math.floor(z / SEG_LEN) % segments.length];
}
function increaseZ(z, dz) {
  let n = z + dz;
  while (n >= TRACK_LEN) n -= TRACK_LEN;
  while (n < 0) n += TRACK_LEN;
  return n;
}

// ---------- racers ----------
const RACERS = [
  { name: 'YOU', body: '#ffcf3f', helmet: '#e63b5f', scarf: '#fff3d6' },
  { name: 'MIRA', body: '#3fa7ff', helmet: '#123a6d', scarf: '#bfe6ff' },
  { name: 'JUNO', body: '#ff7a45', helmet: '#5b2a86', scarf: '#ffe0c2' },
  { name: 'SABLE', body: '#8b5cf6', helmet: '#1d1430', scarf: '#e4d7ff' },
  { name: 'PICO', body: '#2fd68f', helmet: '#0d5c3a', scarf: '#d2ffe9' },
  { name: 'WREN', body: '#ff5fa2', helmet: '#6d123a', scarf: '#ffd7e9' },
  { name: 'OTTO', body: '#f2f2f2', helmet: '#c0392b', scarf: '#333' },
  { name: 'LUX', body: '#22d3ee', helmet: '#7c2d12', scarf: '#fff7cc' },
];
const ITEMS = [
  { id: 'chili', label: 'EMBER CHILI', hint: 'SPACE: fiery boost' },
  { id: 'bubble', label: 'TIDE BUBBLE', hint: 'SPACE: shield bubble' },
  { id: 'peel', label: 'MOON PEEL', hint: 'SPACE: drop a slippery peel' },
];

const game = {
  mode: 'title', // title | countdown | race | paused | finish
  time: 0,
  raceTime: 0,
  countdown: 0,
  countShown: 4,
  position: 8,
  lap: 1,
  lapStart: 0,
  bestLap: Infinity,
  lastLap: 0,
  tokens: 0,
  message: '',
  messageT: 0,
  shake: 0,
  finishPlace: 0,
  confetti: [],
  peels: [],
  particles: [],
};

const player = {
  x: 0.45, z: 0, total: 0, speed: 0, steerVis: 0,
  item: null, boostT: 0, shieldT: 0, spinT: 0,
  drift: 0, drifting: false, finished: false,
};
let rivals = [];

function resetRace() {
  seed = 20261222;
  for (const seg of segments) for (const it of seg.items) it.taken = 0;
  game.mode = 'countdown';
  game.raceTime = 0;
  game.countdown = 3.6;
  game.countShown = 4;
  game.lap = 1;
  game.lapStart = 0;
  game.bestLap = Infinity;
  game.lastLap = 0;
  game.tokens = 0;
  game.message = '';
  game.messageT = 0;
  game.finishPlace = 0;
  game.peels = [];
  game.particles = [];
  game.confetti = [];
  player.x = 0.45;
  player.z = 0;
  player.total = 0;
  player.speed = 0;
  player.item = null;
  player.boostT = 0;
  player.shieldT = 0;
  player.spinT = 0;
  player.drift = 0;
  player.drifting = false;
  player.finished = false;
  // Grid: two karts per row, player at the back-right with room to charge.
  rivals = RACERS.slice(1).map((r, i) => {
    const row = Math.floor(i / 2);
    const ahead = (5 - row) * SEG_LEN * 1.7 + (i % 2) * SEG_LEN * 0.8;
    return {
      ...r,
      x: i % 2 === 0 ? -0.45 : 0.45,
      z: ahead,
      total: ahead,
      speed: 0,
      skill: 0.9 + rnd() * 0.085,
      lane: i % 2 === 0 ? -0.45 : 0.45,
      laneT: rnd() * 4,
      spinT: 0,
      finished: false,
      finishTime: 0,
      wobble: rnd() * Math.PI * 2,
    };
  });
  updateStandings();
  say('Lantern Bay Grand Prix. Three laps, eight karts. Good luck!');
}
function say(text) {
  statusEl.textContent = text;
}
function banner(text, secs = 2.2) {
  game.message = text;
  game.messageT = secs;
}
function standings() {
  const all = [
    { name: 'YOU', total: player.total, isPlayer: true, finished: player.finished },
    ...rivals.map((r) => ({ name: r.name, total: r.total, isPlayer: false, finished: r.finished, body: r.body })),
  ];
  all.sort((a, b) => b.total - a.total);
  return all;
}
function updateStandings() {
  const all = standings();
  game.position = all.findIndex((r) => r.isPlayer) + 1;
}

// ---------- input ----------
const keys = {};
let pointerSteer = 0;
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  keys[e.key.toLowerCase()] = true;
  audio.ensure();
  if (e.key === 'Enter' && (game.mode === 'title' || game.mode === 'finish')) resetRace();
  if (e.key === ' ' && game.mode === 'title') resetRace();
  else if (e.key === ' ') useItem();
  if (e.key.toLowerCase() === 'p' && (game.mode === 'race' || game.mode === 'paused')) {
    game.mode = game.mode === 'race' ? 'paused' : 'race';
  }
  if (e.key.toLowerCase() === 'r' && game.mode !== 'title') resetRace();
  if (e.key.toLowerCase() === 'm') banner(audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON', 1);
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('pointerdown', (e) => {
  audio.ensure();
  if (game.mode === 'title' || game.mode === 'finish') { resetRace(); return; }
  const rect = canvas.getBoundingClientRect();
  const nx = (e.clientX - rect.left) / rect.width;
  pointerSteer = nx < 0.42 ? -1 : nx > 0.58 ? 1 : 0;
  if (pointerSteer === 0) useItem();
});
canvas.addEventListener('pointerup', () => { pointerSteer = 0; });
canvas.addEventListener('pointerleave', () => { pointerSteer = 0; });

function useItem() {
  if (game.mode !== 'race' || !player.item || player.spinT > 0) return;
  const item = player.item;
  player.item = null;
  if (item.id === 'chili') {
    player.boostT = Math.max(player.boostT, 2.4);
    banner('EMBER CHILI BOOST!');
    audio.boost();
  } else if (item.id === 'bubble') {
    player.shieldT = 9;
    banner('TIDE BUBBLE UP!');
    audio.pickup();
  } else if (item.id === 'peel') {
    game.peels.push({ z: increaseZ(player.z, -SEG_LEN * 2), total: player.total - SEG_LEN * 2, x: player.x, life: 25 });
    banner('MOON PEEL DROPPED!');
    audio.tone(500, 0.2, 'triangle', 0.1, 0, 900);
  }
}

// ---------- simulation ----------
function spawnParticles(x, y, color, n, spread = 90) {
  for (let i = 0; i < n; i++) {
    game.particles.push({
      x, y,
      vx: (rnd() - 0.5) * spread,
      vy: -rnd() * 70 - 10,
      life: 0.5 + rnd() * 0.5,
      color,
      size: 2 + rnd() * 4,
    });
  }
}

function updatePlayer(dt) {
  const seg = findSegment(player.z + PLAYER_Z);
  const speedPct = player.speed / MAX_SPEED;
  const dx = dt * 2.1 * speedPct;
  const startZ = player.z;
  let steer = pointerSteer;
  if (keys['arrowleft'] || keys['a']) steer = -1;
  if (keys['arrowright'] || keys['d']) steer = 1;
  player.steerVis = lerp(player.steerVis, steer, Math.min(1, dt * 10));

  const wantDrift = (keys['shift'] || keys['x']) && steer !== 0 && speedPct > 0.45 && player.spinT <= 0;
  if (wantDrift) {
    player.drifting = true;
    player.drift = clamp(player.drift + dt * 0.55, 0, 1);
    player.x += steer * dx * 1.45;
    spawnParticles(W / 2 + steer * 46, H - 92, '#ffd9a0', 2, 60);
  } else {
    if (player.drifting && player.drift > 0.45) {
      player.boostT = Math.max(player.boostT, 0.7 + player.drift);
      banner('DRIFT BOOST!', 1.1);
      audio.boost();
    }
    player.drifting = false;
    player.drift = Math.max(0, player.drift - dt * 1.6);
    player.x += steer * dx;
  }
  // Centrifugal push on curves.
  player.x -= dx * speedPct * seg.curve * CENTRIFUGAL;

  const boosting = player.boostT > 0;
  const maxSpeed = MAX_SPEED * (boosting ? 1.32 : 1);
  const accel = MAX_SPEED / 4.2;
  if (player.spinT > 0) {
    player.spinT -= dt;
    player.speed = Math.max(MAX_SPEED * 0.12, player.speed - MAX_SPEED * dt * 1.4);
  } else if (keys['arrowup'] || keys['w'] || game.mode === 'race') {
    // Gentle auto-accelerate keeps the race flowing; Down brakes hard.
    player.speed += accel * dt * (keys['arrowup'] || keys['w'] ? 1 : 0.72);
  }
  if (keys['arrowdown'] || keys['s']) player.speed -= MAX_SPEED * dt * 1.15;
  if (boosting) {
    player.boostT -= dt;
    player.speed += MAX_SPEED * dt * 0.9;
    spawnParticles(W / 2 + (rnd() - 0.5) * 50, H - 78, rnd() > 0.5 ? '#ff8a3d' : '#ffd23f', 3, 40);
  }
  // Off-road verge slows the kart and kicks up sand.
  if (Math.abs(player.x) > 1) {
    if (player.speed > MAX_SPEED * 0.34 && !boosting) player.speed -= MAX_SPEED * dt * 0.85;
    if (speedPct > 0.25) spawnParticles(W / 2 + (rnd() - 0.5) * 90, H - 84, '#e8c98a', 2, 120);
  }
  player.x = clamp(player.x, -2.15, 2.15);
  player.speed = clamp(player.speed, 0, maxSpeed);
  if (player.shieldT > 0) player.shieldT -= dt;

  const dz = player.speed * dt;
  player.z = increaseZ(player.z, dz);
  player.total += dz;
  const newLap = Math.floor(player.total / TRACK_LEN) + 1;
  if (newLap !== game.lap && !player.finished) {
    const lapTime = game.raceTime - game.lapStart;
    game.lastLap = lapTime;
    game.bestLap = Math.min(game.bestLap, lapTime);
    game.lapStart = game.raceTime;
    game.lap = newLap;
    if (game.lap === TOTAL_LAPS) { banner('FINAL LAP!', 2.6); audio.fanfare(); }
    else if (game.lap <= TOTAL_LAPS) banner(`LAP ${game.lap}  ·  ${fmtTime(lapTime)}`);
    say(`Lap ${Math.min(game.lap, TOTAL_LAPS)} of ${TOTAL_LAPS}, position ${game.position}.`);
  }
  if (!player.finished && player.total >= TRACK_LEN * TOTAL_LAPS) finishRace();

  // Item boxes, tokens and boost pads on the segment just crossed.
  const crossed = findSegment(player.z + PLAYER_Z);
  if (crossed !== seg || startZ !== player.z) {
    for (const it of crossed.items) {
      if (it.taken > 0) continue;
      if (!overlap(player.x, 0.62, it.offset, 0.5, 1)) continue;
      if (it.kind === 'box' && !player.item) {
        it.taken = 6;
        // Trailing karts draw stronger items.
        const pool = game.position >= 6 ? [ITEMS[0], ITEMS[0], ITEMS[1]] : ITEMS;
        player.item = pool[Math.floor(rnd() * pool.length)];
        banner(`${player.item.label}!`, 1.6);
        audio.pickup();
        spawnParticles(W / 2, H - 150, '#ffe66d', 16);
      } else if (it.kind === 'token') {
        it.taken = 999;
        game.tokens++;
        if (game.tokens % 5 === 0) {
          player.boostT = Math.max(player.boostT, 1.1);
          banner('5 TOKENS — LANTERN BOOST!', 1.4);
          audio.boost();
        } else audio.coin();
        spawnParticles(W / 2, H - 140, '#ffd23f', 8);
      }
    }
    if (crossed.pad && Math.abs(player.x) < 0.9 && player.boostT < 0.4) {
      player.boostT = 1.5;
      banner('BOOST PAD!', 1);
      audio.boost();
    }
  }
  // Rival bumps.
  for (const r of rivals) {
    const dzR = r.total - player.total;
    if (Math.abs(dzR) < SEG_LEN * 0.85 && overlap(player.x, 0.66, r.x, 0.66, 0.9)) {
      if (player.shieldT > 0) {
        r.spinT = Math.max(r.spinT, 1.2);
        banner(`BUBBLE BUMPED ${r.name}!`, 1.2);
      } else if (player.speed > r.speed) {
        player.speed = r.speed * 0.92;
        game.shake = 0.35;
        audio.bump();
        spawnParticles(W / 2, H - 110, '#ffffff', 10);
      }
      player.x += (player.x < r.x ? -1 : 1) * dt * 1.4;
    }
  }
  // Moon peels.
  for (const peel of game.peels) {
    if (Math.abs(peel.total - player.total) < SEG_LEN * 0.6 && overlap(player.x, 0.6, peel.x, 0.4, 1) && peel.life > 24.4) {
      // Freshly dropped peels behind the player never hit their owner.
      continue;
    }
    if (Math.abs(peel.total - player.total) < SEG_LEN * 0.6 && overlap(player.x, 0.6, peel.x, 0.4, 1)) {
      if (player.shieldT > 0) {
        player.shieldT = 0;
        peel.life = 0;
        banner('BUBBLE SAVED YOU!', 1.4);
      } else if (player.spinT <= 0) {
        player.spinT = 1.5;
        peel.life = 0;
        banner('MOON PEEL SPIN!', 1.6);
        audio.spin();
        game.shake = 0.5;
      }
    }
  }
}

function updateRivals(dt) {
  for (const r of rivals) {
    const seg = findSegment(r.z + PLAYER_Z);
    r.laneT -= dt;
    if (r.laneT <= 0) {
      r.laneT = 2 + rnd() * 4;
      r.lane = [-0.58, 0, 0.58][Math.floor(rnd() * 3)];
    }
    // Avoid peels and the player when close.
    for (const peel of game.peels) {
      const ahead = peel.total - r.total;
      if (ahead > 0 && ahead < SEG_LEN * 5 && Math.abs(peel.x - r.x) < 0.4) {
        r.lane = peel.x > 0 ? -0.58 : 0.58;
      }
    }
    const curveSlow = 1 - Math.min(0.22, Math.abs(seg.curve) * 0.035);
    // Rubber-banding keeps the pack honest but beatable.
    const gap = r.total - player.total;
    const rubber = gap > TRACK_LEN * 0.35 ? 0.94 : gap < -TRACK_LEN * 0.35 ? 1.045 : 1;
    let target = MAX_SPEED * r.skill * curveSlow * rubber;
    if (r.spinT > 0) {
      r.spinT -= dt;
      target = MAX_SPEED * 0.16;
    }
    r.speed += clamp(target - r.speed, -MAX_SPEED * dt * 0.8, MAX_SPEED * dt * 0.32);
    r.x = lerp(r.x, r.lane, Math.min(1, dt * 0.8));
    r.x -= (r.speed / MAX_SPEED) * seg.curve * dt * 0.16;
    r.x = clamp(r.x, -0.85, 0.85);
    const dz = r.speed * dt;
    r.z = increaseZ(r.z, dz);
    r.total += dz;
    r.wobble += dt * 6;
    for (const peel of game.peels) {
      if (Math.abs(peel.total - r.total) < SEG_LEN * 0.6 && overlap(r.x, 0.6, peel.x, 0.4, 1) && r.spinT <= 0) {
        r.spinT = 1.8;
        peel.life = 0;
        banner(`${r.name} HIT A MOON PEEL!`, 1.6);
        audio.spin();
      }
    }
    if (!r.finished && r.total >= TRACK_LEN * TOTAL_LAPS) {
      r.finished = true;
      r.finishTime = game.raceTime;
    }
  }
}

function finishRace() {
  player.finished = true;
  updateStandings();
  game.finishPlace = game.position;
  game.mode = 'finish';
  audio.fanfare();
  for (let i = 0; i < 130; i++) {
    game.confetti.push({
      x: rnd() * W, y: -20 - rnd() * 220,
      vx: (rnd() - 0.5) * 60, vy: 90 + rnd() * 130,
      rot: rnd() * Math.PI, color: ['#ffd23f', '#ff5fa2', '#22d3ee', '#2fd68f', '#ff7a45'][i % 5],
    });
  }
  say(`Finished in position ${game.finishPlace} of 8 in ${fmtTime(game.raceTime)}.`);
}

function update(dt) {
  game.time += dt;
  if (game.messageT > 0) game.messageT -= dt;
  if (game.shake > 0) game.shake -= dt;
  for (const seg of segments) for (const it of seg.items) if (it.taken > 0 && it.taken < 900) it.taken -= dt;
  game.peels = game.peels.filter((p) => (p.life -= dt) > 0);
  game.particles = game.particles.filter((p) => {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
    return p.life > 0;
  });
  if (game.mode === 'countdown') {
    game.countdown -= dt;
    const shown = Math.ceil(game.countdown);
    if (shown !== game.countShown && shown >= 0) {
      game.countShown = shown;
      audio.countBeep(shown === 0);
    }
    if (game.countdown <= 0) {
      game.mode = 'race';
      banner('GO!', 1.2);
      say('Go! Lap 1 of 3.');
    }
  } else if (game.mode === 'race') {
    game.raceTime += dt;
    updatePlayer(dt);
    updateRivals(dt);
    updateStandings();
  } else if (game.mode === 'finish') {
    player.speed = Math.max(0, player.speed - MAX_SPEED * dt * 0.4);
    player.z = increaseZ(player.z, player.speed * dt);
    for (const c of game.confetti) {
      c.x += c.vx * dt; c.y += c.vy * dt; c.rot += dt * 4;
      if (c.y > H + 20) c.y = -20;
    }
  }
  audio.setEngine(player.speed / MAX_SPEED, game.mode === 'race');
}

// ---------- rendering ----------
let skyShift = 0;
function renderWorld() {
  const baseSeg = findSegment(player.z);
  const basePct = (player.z % SEG_LEN) / SEG_LEN;
  const playerSeg = findSegment(player.z + PLAYER_Z);
  const playerPct = ((player.z + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);
  skyShift = lerp(skyShift, playerSeg.curve, 0.04);
  drawSky(ctx, W, H, game.time, skyShift);

  let maxY = H;
  let x = 0;
  let dxCurve = -(baseSeg.curve * basePct);
  const drawn = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segments[(baseSeg.index + n) % segments.length];
    const looped = seg.index < baseSeg.index;
    const fog = Math.pow(n / DRAW_DIST, 2) * 0.55;
    seg.fog = fog;
    seg.clip = maxY;
    const camZ = player.z - (looped ? TRACK_LEN : 0);
    project(seg.p1, player.x * ROAD_W - x, playerY + CAM_H, camZ);
    project(seg.p2, player.x * ROAD_W - x - dxCurve, playerY + CAM_H, camZ);
    x += dxCurve;
    dxCurve += seg.curve;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
      seg.hidden = true;
      continue;
    }
    seg.hidden = false;
    drawn.push(seg);
    drawSegment(ctx, W,
      seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w,
      seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w,
      seg.color, seg.startLine, seg.pad);
    if (fog > 0.02) {
      ctx.fillStyle = `rgba(255,166,110,${fog})`;
      ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y);
    }
    maxY = seg.p1.screen.y;
  }
  // Far-to-near: scenery, items, peels and rival karts with clipping.
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    const scale = seg.p1.screen.scale;
    for (const sprite of seg.sprites) {
      const sx = seg.p1.screen.x + scale * sprite.offset * ROAD_W * (W / 2);
      drawSprite(ctx, sprite.type, sx, seg.p1.screen.y, scale * 54, game.time);
    }
    for (const it of seg.items) {
      if (it.taken > 0) continue;
      const ix = seg.p1.screen.x + scale * it.offset * ROAD_W * (W / 2);
      if (it.kind === 'box') drawItemBox(ctx, ix, seg.p1.screen.y, scale * 54, game.time);
      else drawToken(ctx, ix, seg.p1.screen.y, scale * 54, game.time);
    }
    for (const peel of game.peels) {
      const peelSeg = findSegment(peel.z);
      if (peelSeg !== seg) continue;
      const px = seg.p1.screen.x + scale * peel.x * ROAD_W * (W / 2);
      drawPeel(ctx, px, seg.p1.screen.y, scale * 54);
    }
    for (const r of rivals) {
      const rel = r.total - player.total;
      if (rel < -SEG_LEN * 2 || rel > SEG_LEN * DRAW_DIST) continue;
      const rSeg = findSegment(r.z);
      if (rSeg !== seg) continue;
      const pct = (r.z % SEG_LEN) / SEG_LEN;
      const rx = lerp(seg.p1.screen.x, seg.p2.screen.x, pct)
        + scale * r.x * ROAD_W * (W / 2);
      const ry = lerp(seg.p1.screen.y, seg.p2.screen.y, pct);
      const size = scale * 380 * (W / 2);
      if (ry < seg.clip + size * 0.4 || size < 5) {
        drawKart(ctx, rx, ry, size, r, {
          bounce: Math.sin(r.wobble) * size * 0.012,
          spin: r.spinT > 0 ? r.spinT : 0,
          number: rivals.indexOf(r) + 2,
          label: rel > SEG_LEN * 3 && rel < SEG_LEN * 55 ? r.name : null,
        });
      }
    }
  }
  // Player kart, big in the foreground.
  const speedPct = player.speed / MAX_SPEED;
  const bounce = Math.sin(game.time * 22) * 1.6 * speedPct;
  const shakeX = game.shake > 0 ? (rnd() - 0.5) * 14 * game.shake : 0;
  if (game.mode !== 'finish') {
    drawKart(ctx, W / 2 + shakeX, H - 34 + bounce, 172, RACERS[0], {
      tilt: player.steerVis,
      boost: player.boostT > 0,
      shield: player.shieldT > 0,
      spin: player.spinT > 0 ? player.spinT : 0,
      number: 1,
    });
  }
  for (const p of game.particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Speed lines while boosting.
  if (player.boostT > 0) {
    ctx.strokeStyle = 'rgba(255,240,200,0.4)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + game.time * 2;
      const r1 = 300 + (i % 3) * 60;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1 * 0.62);
      ctx.lineTo(W / 2 + Math.cos(a) * (r1 + 70), H / 2 + Math.sin(a) * (r1 + 70) * 0.62);
      ctx.stroke();
    }
  }
}

function panel(x, y, w, h) {
  roundRect(ctx, x, y, w, h, 14, 'rgba(24,14,52,0.72)');
  ctx.strokeStyle = 'rgba(255,210,120,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.stroke();
}
function text(str, x, y, size, color = '#fff7e0', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawMinimap() {
  const mx = W - 150;
  const my = 92;
  panel(mx - 8, my - 26, 134, 168);
  text('LANTERN BAY', mx + 59, my - 8, 11, '#ffd98a', 'center');
  // Stylised circuit outline; dots ride it by race progress.
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const t = (i / 60) * Math.PI * 2;
    const r = 1 + 0.22 * Math.sin(t * 3 + 0.6);
    pts.push([mx + 59 + Math.cos(t) * 44 * r, my + 62 + Math.sin(t) * 52 * r]);
  }
  ctx.strokeStyle = 'rgba(255,247,224,0.85)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath(); ctx.stroke();
  const dot = (total, color, big) => {
    const frac = ((total % TRACK_LEN) + TRACK_LEN) % TRACK_LEN / TRACK_LEN;
    const idx = Math.floor(frac * 60) % 60;
    const [px, py] = pts[idx];
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(px, py, big ? 6 : 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#241445';
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  for (const r of rivals) dot(r.total, r.body, false);
  dot(player.total, '#ffcf3f', true);
}

function drawHUD() {
  // Position + lap, top left.
  panel(16, 14, 196, 92);
  text(`${game.position}`, 34, 72, 52, '#ffd23f');
  text(`/ 8`, 86, 72, 24, '#fff7e0');
  text(`LAP ${Math.min(game.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 34, 96, 17, '#7ef0dd');
  text(fmtTime(game.raceTime), 128, 96, 16, '#fff7e0', 'left', 700);
  // Standings ticker.
  panel(16, 116, 150, 196);
  text('STANDINGS', 30, 140, 12, '#ffd98a');
  standings().forEach((r, i) => {
    const y = 164 + i * 19;
    ctx.fillStyle = r.isPlayer ? '#ffd23f' : (r.body || '#ccc');
    ctx.beginPath(); ctx.arc(36, y - 5, 6, 0, Math.PI * 2); ctx.fill();
    text(`${i + 1}. ${r.name}`, 50, y, 14, r.isPlayer ? '#ffd23f' : '#fff7e0', 'left', r.isPlayer ? 900 : 700);
  });
  // Item slot + tokens, top centre-right.
  panel(W - 316, 14, 300, 62);
  if (player.item) {
    text(player.item.label, W - 300, 42, 19, '#7ef0dd');
    text(player.item.hint, W - 300, 64, 12.5, '#fff7e0', 'left', 600);
  } else {
    text('ITEM SLOT EMPTY', W - 300, 42, 17, 'rgba(255,247,224,0.65)');
    text('Drive through a teal ? box', W - 300, 64, 12.5, 'rgba(255,247,224,0.7)', 'left', 600);
  }
  text(`● ${game.tokens}`, W - 52, 48, 20, '#ffd23f', 'right');
  drawMinimap();
  // Speedometer + drift meter, bottom right.
  const kmh = Math.round((player.speed / MAX_SPEED) * 148);
  panel(W - 196, H - 104, 180, 88);
  text(`${kmh}`, W - 112, H - 52, 42, player.boostT > 0 ? '#ff8a3d' : '#fff7e0', 'right');
  text('km/h', W - 34, H - 52, 15, '#ffd98a', 'right', 700);
  roundRect(ctx, W - 180, H - 40, 148, 12, 6, 'rgba(255,255,255,0.18)');
  if (player.drift > 0.02) {
    roundRect(ctx, W - 180, H - 40, 148 * player.drift, 12, 6,
      player.drift > 0.45 ? '#ff8a3d' : '#22d3ee');
  }
  text('DRIFT CHARGE', W - 180, H - 17, 10, '#7ef0dd', 'left', 800);
  // Banner message.
  if (game.messageT > 0 && game.message) {
    const alpha = clamp(game.messageT, 0, 1);
    ctx.globalAlpha = alpha;
    text(game.message, W / 2, 128, 34, '#ffd23f', 'center', 900);
    ctx.globalAlpha = 1;
  }
  if (player.shieldT > 0) text('🫧', W / 2 + 104, H - 118, 26, '#bfefff', 'center');
}

function drawTitle() {
  ctx.fillStyle = 'rgba(24,12,54,0.34)';
  ctx.fillRect(0, 0, W, H);
  text('LANTERN BAY', W / 2, 78, 60, '#ffd23f', 'center', 900);
  text('GRAND PRIX', W / 2, 120, 38, '#fff7e0', 'center', 900);
  text('Eight karts · three laps · one lantern-lit coastal circuit at sunset', W / 2, 148, 17, '#ffe9c4', 'center', 650);
  panel(W / 2 - 330, 164, 660, 112);
  text('HOW TO RACE', W / 2, 190, 15, '#7ef0dd', 'center');
  text('← → / A D  steer        ↑ / W  accelerate        ↓ / S  brake', W / 2, 216, 16, '#fff7e0', 'center', 650);
  text('SPACE  use item        SHIFT + steer  drift, release for a boost', W / 2, 240, 16, '#fff7e0', 'center', 650);
  text('Grab ? boxes: Ember Chili · Tide Bubble · Moon Peel — 5 tokens = boost', W / 2, 264, 15, '#ffd98a', 'center', 650);
  const pulse = 0.75 + Math.sin(game.time * 4) * 0.25;
  roundRect(ctx, W / 2 - 252, 288, 504, 44, 22, 'rgba(24,14,52,0.78)');
  ctx.globalAlpha = pulse;
  text('PRESS ENTER OR CLICK TO RACE', W / 2, 318, 24, '#ffd23f', 'center', 900);
  ctx.globalAlpha = 1;
  text('Rivals: MIRA · JUNO · SABLE · PICO · WREN · OTTO · LUX', W / 2, 506, 14, 'rgba(255,247,224,0.85)', 'center', 650);
}

function drawCountdown() {
  drawHUD();
  const n = Math.ceil(game.countdown);
  const label = n > 0 ? `${n}` : 'GO!';
  const frac = game.countdown - Math.floor(game.countdown);
  const size = 92 + (1 - frac) * 26;
  ctx.globalAlpha = 0.55 + frac * 0.45;
  text(label, W / 2, 236, size, n > 0 ? '#fff7e0' : '#2fd68f', 'center', 900);
  ctx.globalAlpha = 1;
  // Start lights.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = n <= 3 - i ? '#e63b5f' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(W / 2 - 44 + i * 44, 292, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#241445';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function drawFinish() {
  for (const c of game.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(24,12,54,0.45)';
  ctx.fillRect(0, 0, W, H);
  const place = game.finishPlace;
  const headline = place === 1 ? '🏆 YOU WIN THE LANTERN BAY GP!' : `FINISHED ${place}${['st', 'nd', 'rd'][place - 1] || 'th'} OF 8`;
  text(headline, W / 2, 92, 40, '#ffd23f', 'center', 900);
  text(`Time ${fmtTime(game.raceTime)}   ·   Best lap ${fmtTime(game.bestLap)}   ·   Tokens ● ${game.tokens}`,
    W / 2, 126, 17, '#fff7e0', 'center', 700);
  // Podium with the top three karts.
  const order = standings();
  const podium = [
    { rank: 2, x: W / 2 - 190, h: 84 },
    { rank: 1, x: W / 2, h: 118 },
    { rank: 3, x: W / 2 + 190, h: 68 },
  ];
  for (const step of podium) {
    const racer = RACERS.find((r) => r.name === order[step.rank - 1].name) || RACERS[0];
    roundRect(ctx, step.x - 82, 392 - step.h, 164, step.h, 8, step.rank === 1 ? '#c9930a' : '#5b4a8a');
    text(`${step.rank}`, step.x, 392 - step.h + 38, 32, '#fff7e0', 'center', 900);
    text(order[step.rank - 1].name, step.x, 392 - 10, 16, '#fff7e0', 'center', 800);
    drawKart(ctx, step.x, 392 - step.h - 6, step.rank === 1 ? 118 : 96, racer,
      { number: RACERS.indexOf(racer) + 1 });
  }
  // Full classification.
  panel(W / 2 - 190, 408, 380, 96);
  order.forEach((r, i) => {
    const col = i < 4 ? 0 : 1;
    const row = i % 4;
    text(`${i + 1}. ${r.name}`, W / 2 - 160 + col * 190, 436 + row * 19, 15,
      r.isPlayer ? '#ffd23f' : '#fff7e0', 'left', r.isPlayer ? 900 : 700);
  });
  const pulse = 0.75 + Math.sin(game.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  text('PRESS ENTER TO RACE AGAIN', W / 2, 532, 19, '#ffd23f', 'center', 900);
  ctx.globalAlpha = 1;
}

function draw() {
  renderWorld();
  if (game.mode === 'title') drawTitle();
  else if (game.mode === 'countdown') drawCountdown();
  else if (game.mode === 'race') drawHUD();
  else if (game.mode === 'paused') {
    drawHUD();
    ctx.fillStyle = 'rgba(24,12,54,0.55)';
    ctx.fillRect(0, 0, W, H);
    text('PAUSED', W / 2, H / 2, 48, '#fff7e0', 'center', 900);
    text('P to resume · R to restart', W / 2, H / 2 + 36, 17, '#ffd98a', 'center', 650);
  } else if (game.mode === 'finish') drawFinish();
}

// ---------- screenshot staging (?shot=start|play|end) ----------
// Each scene is the real game state driven to a representative moment, then
// drawn once: the start grid under the title, a mid-race fight for position,
// and the podium finish.
function stageShot(name) {
  resetRace();
  if (name === 'start') {
    game.mode = 'title';
    game.time = 2.4;
    player.speed = 0;
    player.x = 0;
    draw();
    return;
  }
  game.mode = 'race';
  game.countdown = 0;
  if (name === 'play') {
    // Lap 2, chasing the pack through the Lantern S-bends with a chili lit.
    player.total = TRACK_LEN * 1.42;
    player.z = player.total % TRACK_LEN;
    player.x = -0.28;
    player.speed = MAX_SPEED * 1.08;
    player.boostT = 1.6;
    player.item = ITEMS[1];
    player.steerVis = -0.7;
    game.lap = 2;
    game.raceTime = 74.3;
    game.tokens = 7;
    banner('LAP 2 — CHASING SABLE!', 3);
    const gaps = [SEG_LEN * 16, SEG_LEN * 9, SEG_LEN * 4.5, -SEG_LEN * 6, -SEG_LEN * 13, -SEG_LEN * 22, -SEG_LEN * 31];
    rivals.forEach((r, i) => {
      r.total = player.total + gaps[i];
      r.z = ((r.total % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
      r.x = [-0.5, 0.42, -0.12, 0.55, -0.55, 0.1, -0.3][i];
      r.speed = MAX_SPEED * 0.93;
    });
    updateStandings();
    game.position = 4;
    game.time = 9.2;
    draw();
    return;
  }
  // end: player crosses first, podium + classification.
  player.total = TRACK_LEN * TOTAL_LAPS + SEG_LEN * 4;
  player.z = (player.total % TRACK_LEN);
  player.x = 0.1;
  player.speed = MAX_SPEED * 0.4;
  game.raceTime = 168.4;
  game.bestLap = 54.2;
  game.tokens = 11;
  game.lap = TOTAL_LAPS;
  rivals.forEach((r, i) => {
    r.total = player.total - SEG_LEN * (7 + i * 9);
    r.z = ((r.total % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
    r.x = [-0.45, 0.4, -0.1, 0.55, -0.55, 0.15, -0.3][i];
    r.speed = MAX_SPEED * 0.8;
  });
  player.finished = true;
  game.finishPlace = 1;
  game.position = 1;
  game.mode = 'finish';
  seed = 777;
  for (let i = 0; i < 130; i++) {
    game.confetti.push({
      x: rnd() * W, y: rnd() * H * 0.75,
      vx: 0, vy: 0, rot: rnd() * Math.PI,
      color: ['#ffd23f', '#ff5fa2', '#22d3ee', '#2fd68f', '#ff7a45'][i % 5],
    });
  }
  game.time = 5.6;
  draw();
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  stageShot(shot);
} else {
  resetRace();
  game.mode = 'title';
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (game.mode !== 'paused') update(dt);
    else game.time += dt;
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
