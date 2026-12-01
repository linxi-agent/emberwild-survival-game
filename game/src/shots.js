// Emberwild — deterministic screenshot scenes for ?shot=.
// Each scene presets a real playable state (never a fake image): the
// renderer draws exactly what a player would see at that moment.
import { createWorld, spawnWolf } from './world.js';
import { hashSeed } from './random.js';

export function applyShot(state, shot, seedText) {
  const seed = hashSeed(seedText || 'emberwild-1');
  state.world = createWorld(seed);
  state.player.x = 1300; state.player.y = 950;
  state.inv = { wood: 9, stone: 6, berry: 4, meat: 1, cooked: 2, spear: 1, torch: 0 };
  state.kills = 2; state.gathered = 14;
  if (shot === 'start') {
    state.screen = 'title';
    state.day = 1; state.time = 0.12;
    return;
  }
  if (shot === 'night') {
    state.screen = 'playing';
    state.day = 2; state.time = 0.82;
    state.world.campfires.push({ x: 1230, y: 890, lit: true });
    state.world.campfires.push({ x: 1420, y: 1030, lit: true });
    state.world.walls.push({ x: 1180, y: 980, hp: 40 });
    const w1 = spawnWolf(state.world, state.player, true); w1.x = 1150; w1.y = 820;
    const w2 = spawnWolf(state.world, state.player, true); w2.x = 1480; w2.y = 880;
    const w3 = spawnWolf(state.world, state.player, true); w3.x = 1380; w3.y = 1120;
    state.player.hp = 72; state.player.hunger = 48;
    state.hint = 'Night falls — stay in the firelight!';
    return;
  }
  if (shot === 'over') {
    state.screen = 'over';
    state.day = 3; state.time = 0.9;
    state.kills = 5; state.gathered = 31;
    state.bestDay = 3;
    return;
  }
  // Default 'day': midday gathering, campfire built, wolf prowling at range.
  state.screen = 'playing';
  state.day = 1; state.time = 0.3;
  state.world.campfires.push({ x: 1230, y: 890, lit: true });
  const w = spawnWolf(state.world, state.player, false); w.x = 1520; w.y = 800;
  const tree = state.world.nodes.filter((n) => n.kind === 'tree' && n.alive)
    .sort((a, b) => Math.hypot(a.x - 1300, a.y - 950) - Math.hypot(b.x - 1300, b.y - 950))[0];
  if (tree) {
    state.player.x = tree.x - 60; state.player.y = tree.y + 30;
    state.gather = { target: tree, progress: 0.45 };
  }
  state.hint = 'Chopping wood — 5 wood + 3 stone builds a campfire [1]';
}
