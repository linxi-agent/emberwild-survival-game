// Emberwild — tuning, recipes and world constants. One job: numbers, no logic.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2600;
export const WORLD_H = 1900;
export const DAY_LENGTH_S = 80; // one full day/night cycle
export const DAYS_TO_WIN = 5;
export const NIGHT_START = 0.58; // fraction of the day when dusk falls
export const NIGHT_END = 0.96;

export const PLAYER = {
  radius: 16,
  speed: 205,
  sprintSpeed: 300,
  maxHp: 100,
  maxHunger: 100,
  maxStamina: 100,
  hungerPerSec: 0.55,
  hungerNightPerSec: 0.35,
  starveDps: 2.2,
  regenPerSec: 1.6, // only while well fed
  attackRange: 62,
  attackDamage: 22,
  attackCooldown: 0.38,
};

export const RECIPES = {
  campfire: { wood: 5, stone: 3, name: 'Campfire', key: '1', hint: 'Light + safety at night, cooks food' },
  spear: { wood: 3, stone: 2, name: 'Spear', key: '2', hint: '+damage, +reach vs wolves' },
  wall: { wood: 4, stone: 0, name: 'Palisade', key: '3', hint: 'Blocks wolves for a while' },
  torch: { wood: 2, stone: 0, name: 'Torch', key: '4', hint: 'Carried light at night' },
};

export const FOOD = {
  berry: { hunger: 26, hp: 4 },
  cookedBerry: { hunger: 48, hp: 10 },
  meat: { hunger: 18, hp: 0 },
  cookedMeat: { hunger: 55, hp: 14 },
};

export const WOLF = {
  radius: 15,
  hp: 42,
  speedDay: 118,
  speedNight: 168,
  damage: 9,
  attackCooldown: 0.9,
  fearRadius: 170, // wolves will not enter a lit campfire's glow
};

export const COLORS = {
  grassA: '#4d7a3d',
  grassB: '#557f42',
  grassC: '#436e35',
  dirt: '#7a5c3e',
  pine: '#2c5a2e',
  pineDark: '#1e4423',
  trunk: '#6b4a2b',
  rock: '#8a8d94',
  rockDark: '#6e7178',
  berryBush: '#3d6b2f',
  berry: '#d84a6a',
  water: '#3f7fa8',
  hudBg: 'rgba(12, 20, 12, 0.72)',
  hudBorder: '#c9a86a',
  text: '#f2ead8',
};
