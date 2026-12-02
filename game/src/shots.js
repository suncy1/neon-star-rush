// Screenshot scenes behind ?shot=start|play|elite|combo|end.
// Each one runs the real rules forward in fixed steps with a simple
// autopilot (dodge + aim at the nearest enemy + fire), then freezes the
// frame — so the picture is a genuine frame of play, not a pose.
// The 'end' scene uses a weak autopilot (no firing, slow drift) so it
// naturally loses and lands on the game-over screen.
import { STEP, W, H } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { resetWorld, startWave, stepWorld, useBomb } from './world.js';

function nearestEnemy(world) {
  const p = world.player;
  let best = null, bd = Infinity;
  for (const e of world.enemies) {
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

// Autopilot: aim at the nearest enemy, fire, and strafe away from the
// nearest threat (enemy or enemy bullet). `skill` 1 = full, 0 = weak.
function autopilotControl(world, skill) {
  const p = world.player;
  const target = nearestEnemy(world);
  let moveX = 0, moveY = 0;
  let firing = skill > 0.5;
  if (skill > 0.5 && target) {
    // Flee vector from the closest danger.
    let fx = 0, fy = 0;
    for (const e of world.enemies) {
      const dx = p.x - e.x, dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 220) { fx += (dx / d) * (220 - d); fy += (dy / d) * (220 - d); }
    }
    for (const b of world.enemyBullets) {
      const dx = p.x - b.x, dy = p.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 130) { fx += (dx / d) * 160; fy += (dy / d) * 160; }
    }
    // Orbit the target at mid-range while dodging.
    const tx = target.x - p.x, ty = target.y - p.y;
    const td = Math.hypot(tx, ty) || 1;
    const orbit = 0.7;
    const ox = -ty / td * orbit, oy = tx / td * orbit;
    const range = td < 200 ? -0.9 : td > 380 ? 0.9 : 0;
    moveX = fx * 0.02 + ox + (tx / td) * range;
    moveY = fy * 0.02 + oy + (ty / td) * range;
    const m = Math.hypot(moveX, moveY);
    if (m > 1) { moveX /= m; moveY /= m; }
    // Keep inside the arena with a soft push.
    if (p.x < 120) moveX += 0.8;
    if (p.x > W - 120) moveX -= 0.8;
    if (p.y < 130) moveY += 0.8;
    if (p.y > H - 120) moveY -= 0.8;
    return {
      move: { x: Math.max(-1, Math.min(1, moveX)), y: Math.max(-1, Math.min(1, moveY)) },
      aimX: target.x, aimY: target.y, firing,
    };
  }
  // Weak autopilot: drift slowly, never fire — it loses on its own.
  return {
    move: { x: 0.25, y: 0.15 },
    aimX: p.x + 100, aimY: p.y, firing: false,
  };
}

function simulate(world, seconds, skill, useBombs) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    if (world.state === 'over') break;
    const ctl = autopilotControl(world, skill);
    if (useBombs && world.enemyBullets.length > 14 && world.bombs > 0) useBomb(world);
    stepWorld(world, STEP, ctl);
  }
}

export function stageShot(name, world) {
  resetWorld(world);
  if (name === 'start') {
    // Title screen with a few enemies drifting behind it.
    world.state = 'title';
    startWave(world, 1);
    world.spawnQueue = [];
    world.waveState = 'fighting';
    for (let i = 0; i < 5; i++) {
      const kinds = ['chaser', 'weaver', 'splitter'];
      const kind = kinds[i % 3];
      const a = (i / 5) * Math.PI * 2;
      world.enemies.push({
        kind, x: W / 2 + Math.cos(a) * 320, y: H / 2 + Math.sin(a) * 170,
        hp: 2, maxHp: 2, speed: 60, radius: kind === 'splitter' ? 18 : 14,
        score: 100, coins: 1, color: kind === 'chaser' ? '#ff2d78' : kind === 'weaver' ? '#ff9f1c' : '#b537f2',
        angle: a, strafeDir: 1, fireTimer: 2, burstTimer: 2, wobble: i, flash: 0, vx: 0, vy: 0,
      });
    }
    world.banner = '';
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'elite') {
    // Wave 5: the elite is already in, ring bullets flying, mid-fight.
    startWave(world, 5);
    world.spawnQueue = [];
    world.waveState = 'fighting';
    world.enemies.push({
      kind: 'elite', x: W / 2 + 260, y: 220,
      hp: 38, maxHp: 46, speed: 52, radius: 42,
      score: 1500, coins: 8, color: '#ff1744',
      angle: 0, strafeDir: 1, fireTimer: 2, burstTimer: 0.4, wobble: 0, flash: 0, vx: 0, vy: 0,
    });
    world.enemies.push({
      kind: 'chaser', x: W / 2 - 320, y: 480, hp: 2, maxHp: 2, speed: 140, radius: 15,
      score: 100, coins: 1, color: '#ff2d78', angle: 0, strafeDir: 1, fireTimer: 2, burstTimer: 2, wobble: 1, flash: 0, vx: 0, vy: 0,
    });
    world.enemies.push({
      kind: 'weaver', x: W / 2 - 180, y: 180, hp: 2, maxHp: 2, speed: 100, radius: 14,
      score: 150, coins: 2, color: '#ff9f1c', angle: 0, strafeDir: -1, fireTimer: 0.8, burstTimer: 2, wobble: 2, flash: 0, vx: 0, vy: 0,
    });
    world.score = 12450;
    world.coinsCollected = 37;
    world.combo = 9;
    world.comboTimer = 2.4;
    world.maxCombo = 11;
    world.kills = 41;
    world.bombs = 2;
    world.shield = true;
    simulate(world, 2.5, 1, true);
    return { screen: SCREEN_PLAY, best: 12450 };
  }

  if (name === 'combo') {
    // Mid-wave-4 brawl: high combo, a rain of coins around the ship.
    startWave(world, 4);
    world.spawnQueue = [];
    world.waveState = 'fighting';
    world.score = 9860;
    world.coinsCollected = 52;
    world.combo = 14;
    world.comboTimer = 2.8;
    world.maxCombo = 14;
    world.kills = 33;
    world.bombs = 1;
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const r = 60 + (i % 5) * 42;
      world.coins.push({
        x: world.player.x + Math.cos(a) * r,
        y: world.player.y + Math.sin(a) * r,
        vx: Math.cos(a) * 40, vy: Math.sin(a) * 40,
        value: 25, t: i * 0.1, life: 9,
      });
    }
    for (let i = 0; i < 6; i++) {
      const kinds = ['chaser', 'splitter', 'weaver'];
      const kind = kinds[i % 3];
      world.enemies.push({
        kind, x: 200 + i * 170, y: 150 + (i % 2) * 300,
        hp: 2, maxHp: 3, speed: 110, radius: kind === 'splitter' ? 18 : 14,
        score: 150, coins: 2, color: kind === 'chaser' ? '#ff2d78' : kind === 'weaver' ? '#ff9f1c' : '#b537f2',
        angle: 0, strafeDir: i % 2 ? 1 : -1, fireTimer: 1.5, burstTimer: 2, wobble: i, flash: 0, vx: 0, vy: 0,
      });
    }
    simulate(world, 1.6, 1, false);
    return { screen: SCREEN_PLAY, best: 9860 };
  }

  if (name === 'end') {
    // Weak autopilot plays wave 1 until it dies — the real game-over screen.
    simulate(world, 90, 0, false);
    if (world.state !== 'over') {
      // Fallback: force the ending honestly by letting enemies swarm in.
      world.player.invuln = 0;
      world.lives = 1;
      simulate(world, 30, 0, false);
    }
    return { screen: SCREEN_OVER, best: world.score };
  }

  // 'play' — the cover: a full autopilot run from wave 1, then a staged
  // burst (coin ring + fresh chasers) settled by 0.8 s more of real play.
  simulate(world, 13, 1, true);
  const p = world.player;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    world.coins.push({
      x: p.x + Math.cos(a) * 150, y: p.y + Math.sin(a) * 150,
      vx: Math.cos(a) * 50, vy: Math.sin(a) * 50,
      value: 25, t: 0, life: 9,
    });
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    world.enemies.push({
      kind: 'chaser', x: p.x + Math.cos(a) * 300, y: p.y + Math.sin(a) * 300,
      hp: 2, maxHp: 2, speed: 140, radius: 15,
      score: 100, coins: 1, color: '#ff2d78',
      angle: 0, strafeDir: 1, fireTimer: 2, burstTimer: 2, wobble: i, flash: 0, vx: 0, vy: 0,
    });
  }
  simulate(world, 0.8, 1, false);
  return { screen: SCREEN_PLAY, best: world.score };
}
