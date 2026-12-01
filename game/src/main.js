// Emberwild — game loop and rules: movement, gathering, crafting,
// eating, wolves, day/night, win/lose. Rendering lives in render.js,
// the world in world.js.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, DAY_LENGTH_S, DAYS_TO_WIN, PLAYER, RECIPES, FOOD, WOLF } from './config.js';
import { createWorld, spawnWolf, addParticles, addFloat, updateParticles, updateWolves, updateNodes, updateWeather } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawWorld, drawHUD, drawScreen } from './render.js';
import { applyShot } from './shots.js';
import { hashSeed } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seedText = params.get('seed') || 'emberwild-1';

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr; canvas.height = VIEW_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resize();
window.addEventListener('resize', resize);

const input = createInput(canvas);
const audio = createAudio();

function freshPlayer() {
  return { x: 1300, y: 950, radius: PLAYER.radius, hp: PLAYER.maxHp, hunger: PLAYER.maxHunger, stamina: PLAYER.maxStamina, maxHp: PLAYER.maxHp, maxHunger: PLAYER.maxHunger, maxStamina: PLAYER.maxStamina, attackCd: 0, invuln: 0, faceX: 1, faceY: 0 };
}

const state = {
  screen: 'title',
  day: 1, time: 0.1,
  player: freshPlayer(),
  inv: { wood: 0, stone: 0, berry: 0, meat: 0, cooked: 0, spear: 0, torch: 0 },
  world: createWorld(hashSeed(seedText)),
  kills: 0, gathered: 0,
  bestDay: Number(localStorage.getItem('emberwild-best') || 0),
  gather: null, hint: '', banner: '', bannerSub: '', bannerT: 0,
  wolfTimer: 20, shake: 0, elapsed: 0,
};

function setBanner(text, sub) {
  state.banner = text; state.bannerSub = sub || ''; state.bannerT = 0;
}

function startGame() {
  state.screen = 'playing';
  state.day = 1; state.time = 0.1;
  state.player = freshPlayer();
  state.inv = { wood: 0, stone: 0, berry: 0, meat: 0, cooked: 0, spear: 0, torch: 0 };
  state.world = createWorld(hashSeed(seedText + '-' + Date.now()));
  state.kills = 0; state.gathered = 0; state.gather = null;
  state.wolfTimer = 26;
  setBanner('Day 1', 'Gather wood, stone and berries before dark');
  audio.unlock(); audio.dawn();
}

function endGame(win) {
  state.screen = win ? 'win' : 'over';
  state.bestDay = Math.max(state.bestDay, state.day);
  localStorage.setItem('emberwild-best', String(state.bestDay));
  if (win) audio.win(); else audio.lose();
}

function nearestNode(maxDist) {
  let best = null, bd = maxDist;
  for (const n of state.world.nodes) {
    if (!n.alive) continue;
    const d = Math.hypot(n.x - state.player.x, n.y - state.player.y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

function nearestWolf(maxDist) {
  let best = null, bd = maxDist;
  for (const w of state.world.wolves) {
    const d = Math.hypot(w.x - state.player.x, w.y - state.player.y);
    if (d < bd) { bd = d; best = w; }
  }
  return best;
}

function tryGather(dt) {
  const p = state.player;
  const wolf = nearestWolf(96);
  const node = nearestNode(86);
  const want = input.mouse.down || input.down('e');
  if (wolf && (input.consumeClick() || input.mouse.down)) {
    // Attack the wolf.
    if (p.attackCd <= 0) {
      p.attackCd = PLAYER.attackCooldown;
      const dmg = PLAYER.attackDamage + (state.inv.spear > 0 ? 18 : 0);
      wolf.hp -= dmg; wolf.flash = 0.15;
      addParticles(state.world, wolf.x, wolf.y, '#ff5a4a', 8, 110);
      audio.hit();
      if (wolf.hp <= 0) {
        state.world.wolves = state.world.wolves.filter((w) => w !== wolf);
        state.kills++;
        state.world.drops.push({ x: wolf.x, y: wolf.y, kind: 'meat' });
        addFloat(state.world, wolf.x, wolf.y - 20, '+1 meat', '#ffb02e');
        addParticles(state.world, wolf.x, wolf.y, '#6a6f78', 14, 130);
        audio.wolfDie();
      }
    }
    state.gather = null;
    return;
  }
  if (node && want) {
    if (!state.gather || state.gather.target !== node) state.gather = { target: node, progress: 0 };
    state.gather.progress += dt / 0.55;
    if (Math.random() < dt * 6) addParticles(state.world, node.x, node.y - 10, node.kind === 'tree' ? '#7a5a34' : node.kind === 'rock' ? '#9a9da4' : '#d84a6a', 2, 50);
    if (state.gather.progress >= 1) {
      node.hp--;
      const amount = 1;
      state.inv[node.yield] += amount; state.gathered += amount;
      addFloat(state.world, node.x, node.y - 30, `+1 ${node.yield}`, '#ffe9a8');
      audio.chop();
      state.gather.progress = 0;
      if (node.hp <= 0) {
        node.alive = false; node.regrow = 25;
        addParticles(state.world, node.x, node.y, '#ffffff', 10, 90);
        state.gather = null;
      }
    }
    return;
  }
  state.gather = null;
}

function tryCraft(id) {
  const r = RECIPES[id];
  if (!r) return;
  const inv = state.inv;
  if (inv.wood < r.wood || inv.stone < r.stone) {
    state.hint = `Need ${r.wood} wood${r.stone ? ` and ${r.stone} stone` : ''} for ${r.name}`;
    return;
  }
  inv.wood -= r.wood; inv.stone -= r.stone;
  const p = state.player;
  if (id === 'campfire') {
    state.world.campfires.push({ x: p.x + p.faceX * 44, y: p.y + p.faceY * 44, lit: true });
    addFloat(state.world, p.x, p.y - 30, 'Campfire built!', '#ff9a2a');
  } else if (id === 'wall') {
    state.world.walls.push({ x: p.x + p.faceX * 52, y: p.y + p.faceY * 52, hp: 40 });
    addFloat(state.world, p.x, p.y - 30, 'Palisade raised!', '#c9a86a');
  } else if (id === 'spear') {
    inv.spear = 1;
    addFloat(state.world, p.x, p.y - 30, 'Spear crafted!', '#cfd6dd');
  } else if (id === 'torch') {
    inv.torch = 1;
    addFloat(state.world, p.x, p.y - 30, 'Torch lit!', '#ff9a2a');
  }
  audio.craft();
  state.hint = `${r.name}: ${r.hint}`;
}

function tryEat() {
  const p = state.player, inv = state.inv;
  if (inv.cooked > 0) { inv.cooked--; p.hunger = Math.min(p.maxHunger, p.hunger + FOOD.cookedBerry.hunger); p.hp = Math.min(p.maxHp, p.hp + FOOD.cookedBerry.hp); addFloat(state.world, p.x, p.y - 28, '+cooked meal', '#8fd08a'); }
  else if (inv.berry > 0) { inv.berry--; p.hunger = Math.min(p.maxHunger, p.hunger + FOOD.berry.hunger); p.hp = Math.min(p.maxHp, p.hp + FOOD.berry.hp); addFloat(state.world, p.x, p.y - 28, '+berries', '#8fd08a'); }
  else if (inv.meat > 0) { inv.meat--; p.hunger = Math.min(p.maxHunger, p.hunger + FOOD.meat.hunger); addFloat(state.world, p.x, p.y - 28, '+raw meat', '#8fd08a'); }
  else { state.hint = 'Nothing to eat — gather berries from bushes'; return; }
  audio.eat();
}

function tryCook() {
  const p = state.player, inv = state.inv;
  const nearFire = state.world.campfires.some((f) => f.lit && Math.hypot(f.x - p.x, f.y - p.y) < 120);
  if (!nearFire) { state.hint = 'Stand by a lit campfire to cook (C)'; return; }
  if (inv.meat > 0) { inv.meat--; inv.cooked++; addFloat(state.world, p.x, p.y - 28, 'Cooked meat!', '#ffb02e'); }
  else if (inv.berry > 0) { inv.berry--; inv.cooked++; addFloat(state.world, p.x, p.y - 28, 'Cooked berries!', '#ffb02e'); }
  else { state.hint = 'Nothing to cook — bring berries or meat to the fire'; return; }
  audio.craft();
}

function update(dt) {
  state.elapsed += dt;
  if (state.bannerT < 1) state.bannerT += dt * 0.5;
  else if (state.elapsed > 4) state.banner = '';
  updateParticles(state.world, dt);
  if (state.screen !== 'playing') return;

  const p = state.player;
  p.attackCd -= dt; p.invuln -= dt;
  // Clock.
  const prevTime = state.time;
  state.time += dt / DAY_LENGTH_S;
  if (state.time >= 1) {
    state.time -= 1;
    state.day++;
    if (state.day > DAYS_TO_WIN) { endGame(true); return; }
    setBanner(`Day ${state.day}`, state.day === 2 ? 'Wolves grow bolder — build a fire' : 'Keep gathering, keep the fire lit');
    audio.dawn();
  }
  const night = state.time > 0.58 && state.time < 0.96;
  if (prevTime <= 0.58 && state.time > 0.58) {
    setBanner('Night falls', 'Wolves hunt — stay in the firelight');
    audio.howl();
  }
  // Movement.
  let mx = (input.down('d', 'ArrowRight') ? 1 : 0) - (input.down('a', 'ArrowLeft') ? 1 : 0);
  let my = (input.down('s', 'ArrowDown') ? 1 : 0) - (input.down('w', 'ArrowUp') ? 1 : 0);
  const mag = Math.hypot(mx, my);
  if (mag > 0) { mx /= mag; my /= mag; p.faceX = mx; p.faceY = my; }
  const sprint = input.down('Shift') && p.stamina > 1 && mag > 0;
  const speed = sprint ? PLAYER.sprintSpeed : PLAYER.speed;
  p.x = Math.max(30, Math.min(WORLD_W - 30, p.x + mx * speed * dt));
  p.y = Math.max(30, Math.min(WORLD_H - 30, p.y + my * speed * dt));
  p.stamina = Math.max(0, Math.min(p.maxStamina, p.stamina + (sprint ? -26 * dt : 16 * dt)));
  // Hunger / health.
  p.hunger -= (night ? PLAYER.hungerNightPerSec : PLAYER.hungerPerSec) * dt;
  if (p.hunger <= 0) { p.hunger = 0; p.hp -= PLAYER.starveDps * dt; }
  else if (p.hunger > 70 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + PLAYER.regenPerSec * dt);
  if (p.hp <= 0) { p.hp = 0; endGame(false); return; }
  // Drops pickup.
  for (const d of [...state.world.drops]) {
    if (Math.hypot(d.x - p.x, d.y - p.y) < 34) {
      state.inv[d.kind]++; state.world.drops = state.world.drops.filter((x) => x !== d);
      addFloat(state.world, p.x, p.y - 28, `+1 ${d.kind}`, '#ffe9a8'); audio.pickup();
    }
  }
  // Gather / fight, craft, eat, cook.
  tryGather(dt);
  if (input.wasPressed('1')) tryCraft('campfire');
  if (input.wasPressed('2')) tryCraft('spear');
  if (input.wasPressed('3')) tryCraft('wall');
  if (input.wasPressed('4')) tryCraft('torch');
  if (input.wasPressed('q')) tryEat();
  if (input.wasPressed('c')) tryCook();
  // Wolves.
  state.wolfTimer -= dt;
  const cap = 1 + state.day;
  if (state.wolfTimer <= 0 && state.world.wolves.length < cap) {
    spawnWolf(state.world, p, night);
    state.wolfTimer = night ? 11 : 20;
    if (night) audio.howl();
  }
  const dmg = updateWolves(state.world, p, dt, night, () => { state.shake = 6; audio.hurt(); });
  if (dmg > 0 && p.invuln <= 0) {
    p.hp -= dmg; p.invuln = 0.7;
    addFloat(state.world, p.x, p.y - 30, `-${dmg} HP`, '#ff5a4a');
    if (p.hp <= 0) { p.hp = 0; endGame(false); return; }
  }
  updateNodes(state.world, dt);
  updateWeather(state.world, dt, state.time);
  audio.setRain(state.world.rain > 0.5);
  // Hint: nearest useful thing.
  const node = nearestNode(90);
  const wolfNear = nearestWolf(220);
  if (wolfNear) state.hint = 'Wolf close — click it to strike, or run to the firelight';
  else if (node) state.hint = `Hold Click / E: gather ${node.kind} (${node.yield})`;
  else if (state.world.campfires.length === 0 && state.time > 0.4) state.hint = 'Dusk is coming — craft a campfire [1] before night';
  else if (state.hint && state.elapsed % 1 < dt) state.hint = '';
  if (statusEl) statusEl.textContent = `Day ${state.day}, HP ${Math.ceil(p.hp)}, hunger ${Math.ceil(p.hunger)}, wood ${state.inv.wood}, stone ${state.inv.stone}`;
}

function draw() {
  const p = state.player;
  const cam = {
    x: Math.max(0, Math.min(WORLD_W - VIEW_W, p.x - VIEW_W / 2 + (state.shake ? (Math.random() - 0.5) * state.shake : 0))),
    y: Math.max(0, Math.min(WORLD_H - VIEW_H, p.y - VIEW_H / 2 + (state.shake ? (Math.random() - 0.5) * state.shake : 0))),
  };
  state.shake = Math.max(0, state.shake - 0.5);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.screen === 'title') drawScreen(ctx, state, 'title');
  else if (state.screen === 'over') drawScreen(ctx, state, 'over');
  else if (state.screen === 'win') drawScreen(ctx, state, 'win');
  else if (state.screen === 'paused') { drawWorld(ctx, state, cam, state.time); drawHUD(ctx, state, state.time); drawScreen(ctx, state, 'paused'); }
  else { drawWorld(ctx, state, cam, state.time); drawHUD(ctx, state, state.time); }
  // Mouse world position for gather targeting.
  input.mouse.worldX = input.mouse.x + cam.x;
  input.mouse.worldY = input.mouse.y + cam.y;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // Global keys.
  if (input.wasPressed('p', 'Escape') && state.screen === 'playing') state.screen = 'paused';
  else if (input.wasPressed('p', 'Escape') && state.screen === 'paused') state.screen = 'playing';
  if (input.wasPressed('m')) audio.toggleMute();
  if ((state.screen === 'title' || state.screen === 'over' || state.screen === 'win') && (input.consumeClick() || input.wasPressed('Enter', 'r'))) {
    audio.unlock(); startGame();
  }
  update(dt);
  draw();
  input.endFrame();
  requestAnimationFrame(frame);
}

if (shot) {
  applyShot(state, shot, seedText);
} else {
  setBanner('Emberwild', 'Survive five days in the Ashen Vale');
}
window.__emberwild = {
  state,
  startGame,
  version: 'emberwild-1.0',
};
requestAnimationFrame(frame);
