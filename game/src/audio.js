// WebAudio synth SFX — every sound is an oscillator/noise burst, no files.
let ctx = null;
let muted = false;

export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* audio is optional; the game plays fine silent */ }
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  } catch { /* ignore */ }
}

function noise(dur, vol, filterFreq) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = filterFreq || 1200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(ctx.destination);
    src.start(t);
  } catch { /* ignore */ }
}

export const playShoot = () => tone(880, 0.07, 'square', 0.05, 320);
export const playEnemyShoot = () => tone(220, 0.12, 'sawtooth', 0.05, 140);
export const playExplosion = () => { noise(0.35, 0.28, 900); tone(120, 0.3, 'sine', 0.2, 40); };
export const playCoin = () => { tone(1320, 0.07, 'sine', 0.09); setTimeout(() => tone(1760, 0.09, 'sine', 0.09), 55); };
export const playHurt = () => { noise(0.25, 0.3, 700); tone(200, 0.35, 'sawtooth', 0.16, 60); };
export const playShield = () => tone(520, 0.18, 'triangle', 0.14, 780);
export const playBomb = () => { noise(0.6, 0.35, 500); tone(90, 0.55, 'sine', 0.25, 30); };
export const playHorn = () => { tone(196, 0.35, 'sawtooth', 0.12); setTimeout(() => tone(294, 0.4, 'sawtooth', 0.12), 160); };
export const playComboUp = () => tone(660 + Math.random() * 220, 0.08, 'triangle', 0.08, 990);
export const playGameOver = () => { tone(392, 0.3, 'sawtooth', 0.12, 370); setTimeout(() => tone(311, 0.3, 'sawtooth', 0.12, 280), 260); setTimeout(() => tone(233, 0.6, 'sawtooth', 0.12, 150), 520); };
