// Neon Star Rush — the world: player, enemies, bullets, pickups, waves,
// collisions and scoring. Pure rules, no drawing, no DOM. Fixed-step only.
import { W, H, STEP, PLAYER, ARENA, WAVE, ENEMY, COMBO, PICKUP } from './config.js';
import { createRandom } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_KILL = 1;
export const EVENT_HURT = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_COIN = 16;
export const EVENT_BOMB = 32;
export const EVENT_SHIELD = 64;
export const EVENT_ELITE = 128;

export function createWorld(seed) {
  const world = {
    rng: createRandom(seed),
    time: 0,
    state: 'title', // title | play | over
    player: null,
    enemies: [],
    bullets: [],       // player bullets
    enemyBullets: [],
    coins: [],
    pickups: [],       // shield / bomb drops
    particles: [],
    floaters: [],      // floating score text
    stars: [],
    wave: 0,
    waveState: 'idle', // idle | spawning | fighting | intermission
    spawnQueue: [],
    spawnTimer: 0,
    intermissionTimer: 0,
    banner: '',
    bannerTimer: 0,
    score: 0,
    coinsCollected: 0,
    lives: PLAYER.lives,
    bombs: 1,
    shield: false,
    combo: 0,
    comboTimer: 0,
    maxCombo: 0,
    kills: 0,
    shake: 0,
    flash: 0,
  };
  initStars(world);
  resetWorld(world);
  return world;
}

export function resetWorld(world) {
  world.time = 0;
  world.state = 'play';
  world.player = {
    x: W / 2, y: H / 2 + 80, vx: 0, vy: 0,
    aimX: W / 2, aimY: H / 2 - 100, angle: -Math.PI / 2,
    fireTimer: 0, invuln: 0, alive: true,
  };
  world.enemies = [];
  world.bullets = [];
  world.enemyBullets = [];
  world.coins = [];
  world.pickups = [];
  world.particles = [];
  world.floaters = [];
  world.wave = 0;
  world.waveState = 'idle';
  world.spawnQueue = [];
  world.spawnTimer = 0;
  world.intermissionTimer = 0;
  world.banner = '';
  world.bannerTimer = 0;
  world.score = 0;
  world.coinsCollected = 0;
  world.lives = PLAYER.lives;
  world.bombs = 1;
  world.shield = false;
  world.combo = 0;
  world.comboTimer = 0;
  world.maxCombo = 0;
  world.kills = 0;
  world.shake = 0;
  world.flash = 0;
}

function initStars(world) {
  const rng = createRandom(1337);
  for (let i = 0; i < 110; i++) {
    world.stars.push({
      x: rng.range(0, W), y: rng.range(0, H),
      size: rng.range(0.6, 2.2), tw: rng.range(0, Math.PI * 2),
      speed: rng.range(0.2, 1.0),
    });
  }
}

export function comboMult(world) {
  return 1 + Math.min(world.combo, 20) * (COMBO.maxMult - 1) / 20;
}

// ---- spawning ---------------------------------------------------------------

function edgeSpawn(world, margin) {
  const rng = world.rng;
  const side = rng.int(0, 3);
  const m = margin ?? 30;
  if (side === 0) return { x: rng.range(m, W - m), y: -m };
  if (side === 1) return { x: rng.range(m, W - m), y: H + m };
  if (side === 2) return { x: -m, y: rng.range(m, H - m) };
  return { x: W + m, y: rng.range(m, H - m) };
}

function makeEnemy(world, kind, x, y) {
  const def = ENEMY[kind];
  const w = world.wave;
  return {
    kind, x, y,
    hp: def.hp + (kind === 'elite' ? Math.floor(w * 1.5) : (w >= 6 ? 1 : 0)),
    maxHp: def.hp + (kind === 'elite' ? Math.floor(w * 1.5) : (w >= 6 ? 1 : 0)),
    speed: def.speed * (1 + Math.min(w, 12) * 0.035),
    radius: def.radius,
    score: def.score,
    coins: def.coins,
    color: def.color,
    angle: world.rng.angle(),
    strafeDir: world.rng.next() < 0.5 ? -1 : 1,
    fireTimer: world.rng.range(1.2, 2.4),
    burstTimer: 2.0,
    wobble: world.rng.range(0, Math.PI * 2),
    flash: 0,
    vx: 0, vy: 0,
  };
}

export function startWave(world, n) {
  world.wave = n;
  const count = Math.min(WAVE.baseCount + WAVE.perWave * n, WAVE.maxCount);
  const queue = [];
  for (let i = 0; i < count; i++) {
    const r = world.rng.next();
    let kind = 'chaser';
    if (n >= 2 && r < 0.30) kind = 'weaver';
    else if (n >= 3 && r < 0.48) kind = 'splitter';
    queue.push(kind);
  }
  if (n % WAVE.eliteEvery === 0) queue.push('elite');
  // Shuffle so kinds arrive mixed.
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(world.rng.next() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  world.spawnQueue = queue;
  world.spawnTimer = 0.2;
  world.waveState = 'spawning';
  world.banner = `WAVE ${n}`;
  world.bannerTimer = 2.0;
  return queue.includes('elite') ? EVENT_ELITE : EVENT_NONE;
}

// ---- combat -----------------------------------------------------------------

function firePlayerBullet(world) {
  const p = world.player;
  const a = Math.atan2(p.aimY - p.y, p.aimX - p.x);
  world.bullets.push({
    x: p.x + Math.cos(a) * 20, y: p.y + Math.sin(a) * 20,
    vx: Math.cos(a) * PLAYER.bulletSpeed, vy: Math.sin(a) * PLAYER.bulletSpeed,
    radius: PLAYER.bulletRadius, damage: PLAYER.bulletDamage, life: 1.2,
  });
}

function fireEnemyBullet(world, e, angle, speed) {
  world.enemyBullets.push({
    x: e.x + Math.cos(angle) * (e.radius + 4),
    y: e.y + Math.sin(angle) * (e.radius + 4),
    vx: Math.cos(angle) * (speed || 210),
    vy: Math.sin(angle) * (speed || 210),
    radius: 5, life: 4,
  });
}

export function useBomb(world) {
  if (world.bombs <= 0 || world.state !== 'play') return EVENT_NONE;
  world.bombs--;
  world.flash = 0.35;
  world.shake = 14;
  world.enemyBullets = [];
  for (const e of world.enemies) damageEnemy(world, e, PLAYER.bombDamage, true);
  world.enemies = world.enemies.filter((e) => e.hp > 0);
  burst(world, world.player.x, world.player.y, '#00e5ff', 40, 420);
  return EVENT_BOMB;
}

function burst(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = world.rng.angle();
    const s = world.rng.range(speed * 0.25, speed);
    world.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: world.rng.range(0.3, 0.8), maxLife: 0.8,
      size: world.rng.range(1.5, 4), color,
    });
  }
}

function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || '#ffffff', t: 0, life: 1.1 });
}

function dropLoot(world, e) {
  for (let i = 0; i < e.coins; i++) {
    const a = world.rng.angle();
    world.coins.push({
      x: e.x, y: e.y,
      vx: Math.cos(a) * 90, vy: Math.sin(a) * 90,
      value: PICKUP.coinScore, t: 0, life: 9,
    });
  }
  const roll = world.rng.next();
  if (roll < PICKUP.shieldChance) world.pickups.push({ kind: 'shield', x: e.x, y: e.y, vx: 0, vy: 40, t: 0, life: 10 });
  else if (roll < PICKUP.shieldChance + PICKUP.bombChance) world.pickups.push({ kind: 'bomb', x: e.x, y: e.y, vx: 0, vy: 40, t: 0, life: 10 });
}

function damageEnemy(world, e, dmg, silent) {
  e.hp -= dmg;
  e.flash = 0.08;
  if (e.hp <= 0) killEnemy(world, e, silent);
}

function killEnemy(world, e, silent) {
  const p = world.player;
  world.kills++;
  world.combo++;
  world.comboTimer = COMBO.window;
  if (world.combo > world.maxCombo) world.maxCombo = world.combo;
  const dist = Math.hypot(e.x - p.x, e.y - p.y);
  const risk = dist < COMBO.riskDistance;
  const gained = Math.round(e.score * comboMult(world) * (risk ? 1 + COMBO.riskBonus : 1));
  world.score += gained;
  addFloater(world, e.x, e.y - e.radius, `+${gained}${risk ? ' RISK!' : ''}`, risk ? '#ffd60a' : '#ffffff');
  burst(world, e.x, e.y, e.color, e.kind === 'elite' ? 60 : 22, e.kind === 'elite' ? 520 : 340);
  dropLoot(world, e);
  if (e.kind === 'splitter') {
    for (let i = 0; i < 2; i++) {
      const m = makeEnemy(world, 'mini', e.x + (i ? 16 : -16), e.y);
      m.vx = (i ? 1 : -1) * 120;
      world.enemies.push(m);
    }
  }
  if (e.kind === 'elite') {
    world.shake = 18;
    addFloater(world, e.x, e.y - 60, 'ELITE DOWN! +BONUS', '#ff1744');
    world.score += 500;
    for (let i = 0; i < 6; i++) {
      const a = world.rng.angle();
      world.coins.push({ x: e.x, y: e.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, value: PICKUP.coinScore, t: 0, life: 9 });
    }
  }
  if (!silent) world.shake = Math.max(world.shake, e.kind === 'elite' ? 16 : 4);
}

function hurtPlayer(world) {
  const p = world.player;
  if (p.invuln > 0 || world.state !== 'play') return EVENT_NONE;
  if (world.shield) {
    world.shield = false;
    p.invuln = 1.2;
    burst(world, p.x, p.y, '#00e5ff', 26, 300);
    addFloater(world, p.x, p.y - 30, 'SHIELD BLOCK!', '#00e5ff');
    return EVENT_SHIELD;
  }
  world.lives--;
  world.combo = 0;
  world.comboTimer = 0;
  p.invuln = PLAYER.invulnTime;
  world.shake = 16;
  world.flash = 0.25;
  burst(world, p.x, p.y, '#ff2d78', 36, 420);
  if (world.lives <= 0) {
    p.alive = false;
    world.state = 'over';
    burst(world, p.x, p.y, '#ffffff', 70, 560);
    return EVENT_HURT | EVENT_OVER;
  }
  return EVENT_HURT;
}

// ---- per-step update ----------------------------------------------------------

function updatePlayer(world, dt, ctl) {
  const p = world.player;
  if (!p.alive) return;
  p.vx += ctl.move.x * PLAYER.accel * dt;
  p.vy += ctl.move.y * PLAYER.accel * dt;
  // Drag: snappy stop, smooth glide.
  const drag = Math.exp(-6 * dt);
  p.vx *= drag; p.vy *= drag;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > PLAYER.speed) { p.vx *= PLAYER.speed / sp; p.vy *= PLAYER.speed / sp; }
  p.x = Math.max(ARENA.margin, Math.min(W - ARENA.margin, p.x + p.vx * dt));
  p.y = Math.max(ARENA.margin, Math.min(H - ARENA.margin, p.y + p.vy * dt));
  p.aimX = ctl.aimX; p.aimY = ctl.aimY;
  p.angle = Math.atan2(p.aimY - p.y, p.aimX - p.x);
  if (p.invuln > 0) p.invuln -= dt;
  p.fireTimer -= dt;
  if (ctl.firing && p.fireTimer <= 0) {
    firePlayerBullet(world);
    p.fireTimer = PLAYER.fireInterval;
  }
}

function updateEnemy(world, e, dt) {
  const p = world.player;
  const dx = p.x - e.x, dy = p.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  e.flash = Math.max(0, e.flash - dt);
  e.wobble += dt * 3;
  if (e.kind === 'chaser' || e.kind === 'mini') {
    // Steer at the player, with a wobble so the swarm never looks robotic.
    const wob = Math.sin(e.wobble) * 0.35;
    const ax = dx / d, ay = dy / d;
    const px = -ay * wob, py = ax * wob;
    e.x += (ax + px) * e.speed * dt;
    e.y += (ay + py) * e.speed * dt;
  } else if (e.kind === 'weaver') {
    e.x += e.strafeDir * e.speed * dt;
    if (e.x < ARENA.margin + 20 || e.x > W - ARENA.margin - 20) e.strafeDir *= -1;
    // Drift slowly toward the player's height, then shoot.
    e.y += Math.sign(dy) * e.speed * 0.35 * dt;
    e.fireTimer -= dt;
    if (e.fireTimer <= 0 && d < 560 && p.alive) {
      fireEnemyBullet(world, e, Math.atan2(dy, dx), 230);
      e.fireTimer = 2.3;
    }
  } else if (e.kind === 'splitter') {
    e.x += (dx / d) * e.speed * dt;
    e.y += (dy / d) * e.speed * dt;
  } else if (e.kind === 'elite') {
    e.x += (dx / d) * e.speed * dt;
    e.y += (dy / d) * e.speed * dt;
    e.burstTimer -= dt;
    if (e.burstTimer <= 0 && p.alive) {
      // Ring of bullets — the bullet-hell moment.
      const n = 12;
      const off = world.rng.angle();
      for (let i = 0; i < n; i++) fireEnemyBullet(world, e, off + (i / n) * Math.PI * 2, 170);
      e.burstTimer = 2.6;
    }
  }
  e.x = Math.max(-60, Math.min(W + 60, e.x));
  e.y = Math.max(-60, Math.min(H + 60, e.y));
}

function collide(world) {
  const p = world.player;
  let events = EVENT_NONE;
  // Player bullets vs enemies.
  for (const b of world.bullets) {
    if (b.life <= 0) continue;
    for (const e of world.enemies) {
      if (e.hp <= 0) continue;
      const rr = e.radius + b.radius;
      if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 < rr * rr) {
        b.life = 0;
        damageEnemy(world, e, b.damage);
        events |= EVENT_KILL;
        break;
      }
    }
  }
  world.enemies = world.enemies.filter((e) => e.hp > 0);
  // Enemies vs player (contact).
  if (p.alive && p.invuln <= 0) {
    for (const e of world.enemies) {
      const rr = e.radius + PLAYER.radius - 2;
      if ((p.x - e.x) ** 2 + (p.y - e.y) ** 2 < rr * rr) {
        events |= hurtPlayer(world);
        damageEnemy(world, e, 2); // ramming hurts the enemy too
        world.enemies = world.enemies.filter((x) => x.hp > 0);
        break;
      }
    }
  }
  // Enemy bullets vs player.
  if (p.alive && p.invuln <= 0) {
    for (const b of world.enemyBullets) {
      const rr = PLAYER.radius + b.radius - 2;
      if ((p.x - b.x) ** 2 + (p.y - b.y) ** 2 < rr * rr) {
        b.life = 0;
        events |= hurtPlayer(world);
        break;
      }
    }
  }
  // Coins: magnet + collect.
  for (const c of world.coins) {
    const dx = p.x - c.x, dy = p.y - c.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < PICKUP.magnetRadius) {
      const pull = 900 * (1 - d / PICKUP.magnetRadius) + 200;
      c.vx += (dx / d) * pull * STEP;
      c.vy += (dy / d) * pull * STEP;
    }
    if (d < PICKUP.collectRadius && p.alive) {
      c.life = 0;
      world.coinsCollected++;
      world.score += PICKUP.coinScore;
      events |= EVENT_COIN;
    }
  }
  // Shield / bomb pickups.
  for (const pk of world.pickups) {
    const dx = p.x - pk.x, dy = p.y - pk.y;
    if (Math.hypot(dx, dy) < 30 && p.alive) {
      pk.life = 0;
      if (pk.kind === 'shield') {
        world.shield = true;
        addFloater(world, p.x, p.y - 30, 'SHIELD UP!', '#00e5ff');
        events |= EVENT_SHIELD;
      } else {
        world.bombs = Math.min(PLAYER.bombMax, world.bombs + 1);
        addFloater(world, p.x, p.y - 30, '+1 BOMB', '#ffd60a');
      }
    }
  }
  return events;
}

function stepParticles(world, dt) {
  for (const pt of world.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vx *= Math.exp(-2.5 * dt); pt.vy *= Math.exp(-2.5 * dt);
    pt.life -= dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  for (const f of world.floaters) { f.t += dt; f.y -= 42 * dt; }
  world.floaters = world.floaters.filter((f) => f.t < f.life);
  for (const s of world.stars) { s.tw += dt * s.speed; }
}

export function stepWorld(world, dt, ctl) {
  let events = EVENT_NONE;
  world.time += dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 40);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - dt);
  if (world.bannerTimer > 0) world.bannerTimer -= dt;
  if (world.state !== 'play') { stepParticles(world, dt); return events; }

  // Combo decay.
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }

  // Wave flow.
  if (world.waveState === 'idle') {
    events |= startWave(world, 1);
    if (world.wave % WAVE.eliteEvery === 0) events |= EVENT_ELITE;
  } else if (world.waveState === 'spawning') {
    world.spawnTimer -= dt;
    const interval = Math.max(WAVE.minSpawnInterval, WAVE.spawnInterval - world.wave * 0.02);
    if (world.spawnTimer <= 0 && world.spawnQueue.length > 0) {
      const kind = world.spawnQueue.shift();
      const pos = edgeSpawn(world, 30);
      world.enemies.push(makeEnemy(world, kind, pos.x, pos.y));
      world.spawnTimer = interval;
    }
    if (world.spawnQueue.length === 0) world.waveState = 'fighting';
  } else if (world.waveState === 'fighting') {
    if (world.enemies.length === 0) {
      world.waveState = 'intermission';
      world.intermissionTimer = WAVE.intermission;
      world.bombs = Math.min(PLAYER.bombMax, world.bombs + 1);
      world.score += 100 * world.wave;
      addFloater(world, world.player.x, world.player.y - 40, `WAVE CLEAR +${100 * world.wave}`, '#00ff88');
      world.banner = `WAVE ${world.wave} CLEAR`;
      world.bannerTimer = 1.6;
    }
  } else if (world.waveState === 'intermission') {
    world.intermissionTimer -= dt;
    if (world.intermissionTimer <= 0) {
      events |= startWave(world, world.wave + 1);
      if (world.wave % WAVE.eliteEvery === 0) events |= EVENT_ELITE;
    }
  }

  updatePlayer(world, dt, ctl);

  for (const e of world.enemies) updateEnemy(world, e, dt);

  for (const b of world.bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
  }
  world.bullets = world.bullets.filter((b) => b.life > 0 && b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20);

  for (const b of world.enemyBullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
  }
  world.enemyBullets = world.enemyBullets.filter((b) => b.life > 0 && b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20);

  for (const c of world.coins) {
    c.x += c.vx * dt; c.y += c.vy * dt;
    c.vx *= Math.exp(-3 * dt); c.vy *= Math.exp(-3 * dt);
    c.t += dt; c.life -= dt;
  }
  world.coins = world.coins.filter((c) => c.life > 0);
  for (const pk of world.pickups) {
    pk.x += pk.vx * dt; pk.y += pk.vy * dt; pk.t += dt; pk.life -= dt;
  }
  world.pickups = world.pickups.filter((pk) => pk.life > 0);

  events |= collide(world);
  stepParticles(world, dt);
  return events;
}
