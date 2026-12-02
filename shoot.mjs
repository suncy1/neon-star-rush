#!/usr/bin/env node
// Take the 4 Neon Star Rush screenshots with headless Chrome, convert to
// JPG quality 82, and report sizes. Usage: node shoot.mjs [port]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

const PORT = process.argv[2] || '8080';
const DIR = new URL('.', import.meta.url).pathname;
const CHROME = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';
const shots = [
  ['1-cover-play.jpg', '?shot=play&seed=7'],
  ['2-elite.jpg', '?shot=elite&seed=7'],
  ['3-combo.jpg', '?shot=combo&seed=7'],
  ['4-gameover.jpg', '?shot=end&seed=7'],
];
mkdirSync(join(DIR, 'screenshots'), { recursive: true });
for (const [name, query] of shots) {
  const png = join(DIR, 'screenshots', name.replace('.jpg', '.png'));
  const url = `http://localhost:${PORT}/${query}`;
  execFileSync(CHROME, [
    '--headless', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
    '--window-size=1280,720', '--hide-scrollbars',
    '--virtual-time-budget=9000',
    `--screenshot=${png}`, url,
  ], { stdio: 'inherit', timeout: 60000 });
  // PNG -> JPG q82 via PIL.
  execFileSync('python3', ['-c',
    `from PIL import Image; im = Image.open(${JSON.stringify(png)}).convert('RGB'); im.save(${JSON.stringify(join(DIR, 'screenshots', name))}, 'JPEG', quality=82)`,
  ], { stdio: 'inherit' });
  unlinkSync(png);
  const kb = (statSync(join(DIR, 'screenshots', name)).size / 1024).toFixed(1);
  console.log(`${name}: ${kb} KiB`);
}
console.log('done');
