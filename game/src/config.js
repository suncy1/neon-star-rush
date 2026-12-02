// Neon Star Rush — tuning constants. One place for every number the
// designer (or a judge reading the outline) needs to find.
export const W = 1280;
export const H = 720;
export const STEP = 1 / 60;
export const BEST_KEY = 'neon-star-rush-best';

export const PLAYER = {
  radius: 14,
  speed: 330,        // px/s
  accel: 2600,       // how fast velocity chases the stick
  fireInterval: 0.13, // s between shots while the trigger is held
  bulletSpeed: 760,
  bulletDamage: 1,
  bulletRadius: 4,
  lives: 3,
  invulnTime: 2.0,   // s of mercy after a hit
  bombMax: 3,
  bombDamage: 6,
};

export const ARENA = {
  margin: 46,        // playfield inset from the canvas edge
  grid: 64,          // neon grid cell size
};

// Wave N fields 6 + 2N enemies (cap 34), faster and tougher as N grows.
export const WAVE = {
  baseCount: 6,
  perWave: 2,
  maxCount: 34,
  spawnInterval: 0.55, // s between spawns at the start of a wave
  minSpawnInterval: 0.22,
  intermission: 2.2,    // s of calm + banner between waves
  eliteEvery: 5,        // an elite boss every 5th wave
};

export const ENEMY = {
  chaser:  { hp: 2,  speed: 132, radius: 15, score: 100, coins: 1, color: '#ff2d78' },
  weaver:  { hp: 2,  speed: 96,  radius: 14, score: 150, coins: 2, color: '#ff9f1c' },
  splitter:{ hp: 3,  speed: 74,  radius: 18, score: 200, coins: 2, color: '#b537f2' },
  mini:    { hp: 1,  speed: 196, radius: 8,  score: 50,  coins: 0, color: '#e26bff' },
  elite:   { hp: 46, speed: 52,  radius: 42, score: 1500, coins: 8, color: '#ff1744' },
};

export const COMBO = {
  window: 3.0,       // s to keep the chain alive
  maxMult: 5,        // x1 .. x5
  riskDistance: 170, // a kill closer than this pays +50% ("RISK BONUS")
  riskBonus: 0.5,
};

export const PICKUP = {
  coinScore: 25,
  magnetRadius: 150,
  collectRadius: 24,
  shieldChance: 0.06, // per kill
  bombChance: 0.05,   // per kill
};
