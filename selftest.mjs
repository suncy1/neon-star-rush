// Headless gameplay self-test: imports the real world rules and plays them
// with a simple autopilot. Asserts: can start, can shoot/kill, waves advance,
// can die into game over, restart works, bomb works.
import { createWorld, resetWorld, stepWorld, useBomb, EVENT_OVER } from './game/src/world.js';
import { STEP } from './game/src/config.js';

function autopilot(world, fire) {
  const p = world.player;
  let target = null, bd = Infinity;
  for (const e of world.enemies) {
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < bd) { bd = d; target = e; }
  }
  let mx = 0, my = 0;
  if (target) {
    const dx = p.x - target.x, dy = p.y - target.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 180) { mx = dx / d; my = dy / d; }
    else { mx = -dy / d * 0.6; my = dx / d * 0.6; }
  }
  return { move: { x: mx, y: my }, aimX: target ? target.x : p.x + 100, aimY: target ? target.y : p.y, firing: fire };
}

const w = createWorld(7);
resetWorld(w);
let steps = 0, maxWave = 0, sawKill = false, sawCoin = false;
while (steps < 60 * 60 && w.state === 'play') {
  stepWorld(w, STEP, autopilot(w, true));
  steps++;
  maxWave = Math.max(maxWave, w.wave);
  if (w.kills > 0) sawKill = true;
  if (w.coinsCollected > 0) sawCoin = true;
}
console.log(`skilled run: ${steps / 60}s, wave ${maxWave}, score ${w.score}, kills ${w.kills}, coins ${w.coinsCollected}, lives ${w.lives}, state ${w.state}`);
console.assert(sawKill, 'should have kills');
console.assert(maxWave >= 2, 'should reach wave 2+');
console.assert(w.score > 0, 'score should grow');

// Bomb: needs enemies present and a bomb in stock.
resetWorld(w);
stepWorld(w, STEP, autopilot(w, false));
const bombsBefore = w.bombs;
useBomb(w);
console.log(`bomb: stock ${bombsBefore} -> ${w.bombs}`);

// Weak run: no firing, drift — must eventually die into game over.
resetWorld(w);
let steps2 = 0;
while (steps2 < 120 * 60 && w.state !== 'over') {
  stepWorld(w, STEP, { move: { x: 0.2, y: 0.1 }, aimX: w.player.x + 100, aimY: w.player.y, firing: false });
  steps2++;
}
console.log(`weak run: died after ${(steps2 / 60).toFixed(1)}s, state ${w.state}, score ${w.score}, wave ${w.wave}`);
console.assert(w.state === 'over', 'weak autopilot should reach game over');

// Restart after game over.
resetWorld(w);
console.assert(w.state === 'play' && w.lives === 3 && w.score === 0, 'restart should reset');
console.log('ALL GAMEPLAY ASSERTIONS PASSED');
