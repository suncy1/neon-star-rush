// Neon Star Rush — boot and the one loop: input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is there.
// Screens: title, play, paused, game over.
//
// ?seed=N fixes the arena. ?shot=start|play|elite|combo|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP, BEST_KEY } from './config.js';
import { createWorld, resetWorld, stepWorld, useBomb, EVENT_HURT, EVENT_OVER, EVENT_WAVE, EVENT_COIN, EVENT_BOMB, EVENT_SHIELD, EVENT_ELITE, EVENT_KILL } from './world.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_BOMB, ACTION_MUTE } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { unlockAudio, toggleMute, playShoot, playExplosion, playCoin, playHurt, playShield, playBomb, playHorn, playComboUp, playGameOver } from './audio.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastCombo = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetWorld(world);
    world.seed = seed;
    accumulator = 0;
    lastCombo = 0;
    screen = SCREEN_PLAY;
    announce('Playing Neon Star Rush. Good hunting.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    playGameOver();
    if (world.score > best) {
      best = world.score;
      saveBest(best);
    }
    announce(`Game over. Final score ${world.score}. Best ${best}. Wave ${world.wave}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const m = toggleMute();
      announce(m ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      unlockAudio();
      startGame();
      return;
    }
    if (screen === SCREEN_PLAY && (actions & ACTION_PAUSE)) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (screen === SCREEN_PAUSED && (actions & ACTION_PAUSE || actions & ACTION_CONFIRM)) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen === SCREEN_PLAY && (actions & ACTION_BOMB)) {
      const ev = useBomb(world);
      if (ev & EVENT_BOMB) playBomb();
    }
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const mouse = input.mouse();
    const ctl = {
      move: input.moveVector(),
      firing: mouse.down,
      aimX: mouse.x,
      aimY: mouse.y,
    };
    const beforeBullets = world.bullets.length;
    const events = stepWorld(world, STEP, ctl);
    if (world.bullets.length > beforeBullets) playShoot();
    if (events & EVENT_KILL) {
      playExplosion();
      if (world.combo > lastCombo && world.combo >= 4 && world.combo % 4 === 0) playComboUp();
      lastCombo = world.combo;
    }
    if (events & EVENT_COIN) playCoin();
    if (events & EVENT_HURT) playHurt();
    if (events & EVENT_SHIELD) playShield();
    if (events & EVENT_BOMB) playBomb();
    if (events & (EVENT_WAVE | EVENT_ELITE)) playHorn();
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  canvas.addEventListener('pointerdown', () => unlockAudio(), { once: true });
  announce('Neon Star Rush. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
