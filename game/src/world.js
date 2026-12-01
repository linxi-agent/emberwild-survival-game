// Emberwild — the world: terrain, resource nodes, wolves, campfires,
// palisades and particles. Generation is seeded; updates are pure-ish
// state changes the main loop calls each frame.
import { mulberry32, range } from './random.js';
import { WORLD_W, WORLD_H, WOLF } from './config.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const nodes = [];
  const kinds = [
    { kind: 'tree', n: 46, hp: 3, yield: 'wood', amount: 3, radius: 22 },
    { kind: 'rock', n: 26, hp: 3, yield: 'stone', amount: 3, radius: 20 },
    { kind: 'bush', n: 30, hp: 2, yield: 'berry', amount: 3, radius: 18 },
  ];
  for (const k of kinds) {
    for (let i = 0; i < k.n; i++) {
      nodes.push({
        kind: k.kind, x: range(rng, 90, WORLD_W - 90), y: range(rng, 90, WORLD_H - 90),
        hp: k.hp, maxHp: k.hp, yield: k.yield, amount: k.amount, radius: k.radius,
        sway: rng() * Math.PI * 2, alive: true, regrow: 0,
      });
    }
  }
  // A pond in the north-west, a clearing near the centre spawn.
  const pond = { x: 420, y: 340, rx: 210, ry: 130 };
  const flowers = [];
  for (let i = 0; i < 90; i++) flowers.push({ x: range(rng, 40, WORLD_W - 40), y: range(rng, 40, WORLD_H - 40), c: rng() });
  const grassTufts = [];
  for (let i = 0; i < 420; i++) grassTufts.push({ x: range(rng, 20, WORLD_W - 20), y: range(rng, 20, WORLD_H - 20), a: rng() * Math.PI });
  return {
    seed, nodes, pond, flowers, grassTufts,
    wolves: [], campfires: [], walls: [], particles: [], floats: [], drops: [],
    wolfId: 1, rain: 0, rainTimer: 18, fog: 0,
  };
}

export function spawnWolf(world, player, night) {
  const a = Math.random() * Math.PI * 2;
  const d = 520 + Math.random() * 260;
  const x = Math.max(40, Math.min(WORLD_W - 40, player.x + Math.cos(a) * d));
  const y = Math.max(40, Math.min(WORLD_H - 40, player.y + Math.sin(a) * d));
  const w = {
    id: world.wolfId++, x, y, hp: WOLF.hp, maxHp: WOLF.hp, radius: WOLF.radius,
    vx: 0, vy: 0, attackCd: 0, flash: 0, kind: night && Math.random() < 0.25 ? 'alpha' : 'wolf',
    state: 'hunt',
  };
  if (w.kind === 'alpha') { w.hp = 80; w.maxHp = 80; w.radius = 19; }
  world.wolves.push(w);
  return w;
}

export function addParticles(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (speed || 90) * (0.4 + Math.random() * 0.8);
    world.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, life: 0.5 + Math.random() * 0.4, max: 0.9, color, size: 2 + Math.random() * 3 });
  }
}

export function addFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, color: color || '#f2ead8', life: 1.1 });
}

export function updateParticles(world, dt) {
  for (const p of world.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.life -= dt; }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const f of world.floats) { f.y -= 34 * dt; f.life -= dt; }
  world.floats = world.floats.filter((f) => f.life > 0);
}

// Wolves chase the player, shy away from lit campfire glow, and chew
// palisades that stand in their way. Returns damage dealt to the player.
export function updateWolves(world, player, dt, night, onAttack) {
  let damage = 0;
  for (const w of world.wolves) {
    w.attackCd -= dt; w.flash -= dt;
    const dx = player.x - w.x, dy = player.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    // Campfire fear: a lit fire pushes wolves back out of its glow.
    let fearX = 0, fearY = 0;
    for (const f of world.campfires) {
      if (!f.lit) continue;
      const fx = w.x - f.x, fy = w.y - f.y, fd = Math.hypot(fx, fy);
      if (fd < WOLF.fearRadius && fd > 1) { fearX += (fx / fd) * 220; fearY += (fy / fd) * 220; }
    }
    const speed = (night ? WOLF.speedNight : WOLF.speedDay) * (w.kind === 'alpha' ? 1.12 : 1);
    let mx = (dx / dist) * speed + fearX;
    let my = (dy / dist) * speed + fearY;
    // Chew a wall instead of walking through it.
    for (const wall of world.walls) {
      if (wall.hp <= 0) continue;
      const wd = Math.hypot(w.x - wall.x, w.y - wall.y);
      if (wd < 46) {
        mx = 0; my = 0;
        if (w.attackCd <= 0) { wall.hp -= 8; w.attackCd = WOLF.attackCooldown; addParticles(world, wall.x, wall.y, '#c9a86a', 4, 60); }
      }
    }
    w.x += mx * dt; w.y += my * dt;
    w.x = Math.max(30, Math.min(WORLD_W - 30, w.x));
    w.y = Math.max(30, Math.min(WORLD_H - 30, w.y));
    if (dist < player.radius + w.radius + 4 && w.attackCd <= 0) {
      w.attackCd = WOLF.attackCooldown;
      damage += WOLF.damage;
      if (onAttack) onAttack(w);
    }
  }
  world.walls = world.walls.filter((w) => w.hp > 0);
  return damage;
}

export function updateNodes(world, dt) {
  for (const n of world.nodes) {
    if (!n.alive) {
      n.regrow -= dt;
      if (n.regrow <= 0) { n.alive = true; n.hp = n.maxHp; }
    }
  }
}

export function updateWeather(world, dt, time) {
  world.rainTimer -= dt;
  if (world.rainTimer <= 0) {
    world.rain = world.rain > 0.5 ? 0 : 1;
    world.rainTimer = 14 + Math.random() * 16;
  }
  // Fog rolls in at dusk and before dawn.
  const night = time > 0.55 && time < 0.97;
  world.fog = Math.max(0, Math.min(1, world.fog + (night ? dt * 0.08 : -dt * 0.12)));
}
