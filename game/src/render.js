// Neon Star Rush — all drawing: neon arena, ships, enemies, bullets,
// pickups, particles and the HUD, plus the title / pause / game-over screens.
import { W, H, PLAYER, ARENA, COMBO } from './config.js';
import { comboMult } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawBackground(world) {
    // Deep space.
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#070312');
    g.addColorStop(0.55, '#0d0524');
    g.addColorStop(1, '#12041f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Twinkling stars.
    for (const s of world.stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(s.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#cfe8ff';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    // Neon grid arena.
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = ARENA.margin; x <= W - ARENA.margin; x += ARENA.grid) {
      ctx.moveTo(x, ARENA.margin); ctx.lineTo(x, H - ARENA.margin);
    }
    for (let y = ARENA.margin; y <= H - ARENA.margin; y += ARENA.grid) {
      ctx.moveTo(ARENA.margin, y); ctx.lineTo(W - ARENA.margin, y);
    }
    ctx.stroke();
    // Arena border — hot pink glow.
    ctx.save();
    ctx.shadowColor = '#ff2d78';
    ctx.shadowBlur = 18;
    ctx.strokeStyle = '#ff2d78';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(ARENA.margin, ARENA.margin, W - ARENA.margin * 2, H - ARENA.margin * 2);
    ctx.restore();
  }

  function drawPlayer(world) {
    const p = world.player;
    if (!p.alive) return;
    // Mercy blink while invulnerable.
    if (p.invuln > 0 && Math.floor(world.time * 12) % 2 === 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    // Engine flame.
    const flame = 10 + Math.sin(world.time * 30) * 4;
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(-12, -5); ctx.lineTo(-12 - flame, 0); ctx.lineTo(-12, 5);
    ctx.closePath(); ctx.fill();
    // Ship — a neon arrowhead.
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#00e5ff';
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(-12, -11); ctx.lineTo(-6, 0); ctx.lineTo(-12, 11);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e8fbff';
    ctx.beginPath();
    ctx.moveTo(12, 0); ctx.lineTo(-6, -5); ctx.lineTo(-2, 0); ctx.lineTo(-6, 5);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    // Shield ring.
    if (world.shield) {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#00e5ff';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 10 + Math.sin(world.time * 5) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Aim reticle at the mouse.
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.aimX, p.aimY, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.aimX - 15, p.aimY); ctx.lineTo(p.aimX - 6, p.aimY);
    ctx.moveTo(p.aimX + 6, p.aimY); ctx.lineTo(p.aimX + 15, p.aimY);
    ctx.moveTo(p.aimX, p.aimY - 15); ctx.lineTo(p.aimX, p.aimY - 6);
    ctx.moveTo(p.aimX, p.aimY + 6); ctx.lineTo(p.aimX, p.aimY + 15);
    ctx.stroke();
    ctx.restore();
  }

  function drawEnemy(world, e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.shadowColor = e.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = e.color;
    ctx.strokeStyle = e.color;
    if (e.kind === 'chaser') {
      // Spiky dart pointing at the player.
      const a = Math.atan2(world.player.y - e.y, world.player.x - e.x);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(16, 0); ctx.lineTo(-10, -11); ctx.lineTo(-4, 0); ctx.lineTo(-10, 11);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(4, 0, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'weaver') {
      // Hex gunship.
      ctx.rotate(Math.sin(e.wobble) * 0.3);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * e.radius, py = Math.sin(a) * e.radius;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'splitter') {
      // Pulsing blob with a core.
      const r = e.radius + Math.sin(e.wobble * 1.5) * 2.5;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'mini') {
      ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (e.kind === 'elite') {
      // Big ringed destroyer.
      ctx.rotate(world.time * 0.6);
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.moveTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
        ctx.lineTo(Math.cos(a) * (e.radius + 12), Math.sin(a) * (e.radius + 12));
      }
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.22, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // Flash white on hit; elite health bar.
    if (e.flash > 0) {
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (e.kind === 'elite') {
      const bw = 110;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 18, bw, 7);
      ctx.fillStyle = '#ff1744';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 18, bw * Math.max(0, e.hp / e.maxHp), 7);
    }
  }

  function drawBullets(world) {
    // Player bullets — cyan tracers.
    ctx.save();
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#aef7ff';
    for (const b of world.bullets) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(Math.atan2(b.vy, b.vx));
      ctx.fillRect(-9, -2, 18, 4);
      ctx.restore();
    }
    ctx.restore();
    // Enemy bullets — hot magenta orbs.
    ctx.save();
    ctx.shadowColor = '#ff2d78';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ff5c9d';
    for (const b of world.enemyBullets) {
      ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawPickups(world) {
    for (const c of world.coins) {
      const bob = Math.sin(c.t * 6) * 2;
      ctx.save();
      ctx.translate(c.x, c.y + bob);
      ctx.shadowColor = '#ffd60a';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffd60a';
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    for (const pk of world.pickups) {
      const bob = Math.sin(pk.t * 5) * 3;
      ctx.save();
      ctx.translate(pk.x, pk.y + bob);
      ctx.shadowBlur = 12;
      if (pk.kind === 'shield') {
        ctx.shadowColor = '#00e5ff';
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#00e5ff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('S', 0, 1);
      } else {
        ctx.shadowColor = '#ffd60a';
        ctx.fillStyle = '#ffd60a';
        ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1a1a2e';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('B', 0, 1);
      }
      ctx.restore();
    }
  }

  function drawParticles(world) {
    for (const pt of world.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const f of world.floaters) {
      ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
      ctx.font = 'bold 16px sans-serif';
      ctx.fillStyle = f.color;
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 8;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  function drawHud(world, best) {
    ctx.textBaseline = 'alphabetic';
    // Score — big, dead centre top.
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 16;
    ctx.fillText(String(world.score).padStart(6, '0'), W / 2, 48);
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = '#9beaff';
    ctx.shadowBlur = 0;
    ctx.fillText('S C O R E', W / 2, 68);
    ctx.restore();

    // Lives — top left hearts.
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = '28px sans-serif';
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = i < world.lives ? 1 : 0.18;
      ctx.fillStyle = '#ff2d78';
      ctx.shadowColor = '#ff2d78';
      ctx.shadowBlur = i < world.lives ? 10 : 0;
      ctx.fillText('♥', 24 + i * 34, 46);
    }
    ctx.restore();

    // Coins + wave — top right.
    ctx.save();
    ctx.textAlign = 'right';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#ffd60a';
    ctx.shadowColor = '#ffd60a';
    ctx.shadowBlur = 10;
    ctx.fillText(`🪙 ${world.coinsCollected}`, W - 24, 44);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`WAVE ${Math.max(1, world.wave)}`, W - 24, 72);
    ctx.restore();

    // Combo — under the score, only while the chain is alive.
    if (world.combo >= 2) {
      const mult = comboMult(world);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = `bold ${26 + Math.min(world.combo, 10)}px sans-serif`;
      ctx.fillStyle = mult >= 4 ? '#ff2d78' : '#ffd60a';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 14;
      ctx.fillText(`COMBO x${mult.toFixed(1)}  (${world.combo})`, W / 2, 106);
      // Combo timer bar.
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(W / 2 - 70, 114, 140, 5);
      ctx.fillStyle = '#ffd60a';
      ctx.fillRect(W / 2 - 70, 114, 140 * Math.max(0, world.comboTimer / COMBO.window), 5);
      ctx.restore();
    }

    // Bombs + shield — bottom left.
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = '#00e5ff';
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 8;
    let bx = 24;
    for (let i = 0; i < world.bombs; i++) {
      ctx.beginPath(); ctx.arc(bx + 8, H - 30, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#06283a';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('B', bx + 8, H - 26);
      ctx.fillStyle = '#00e5ff';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'left';
      bx += 26;
    }
    ctx.fillStyle = '#9beaff';
    ctx.shadowBlur = 0;
    ctx.fillText(`BOMB x${world.bombs}  [SPACE]`, bx + 8, H - 24);
    if (world.shield) {
      ctx.fillStyle = '#00e5ff';
      ctx.fillText('🛡 SHIELD READY', 24, H - 52);
    }
    ctx.restore();

    // Best score — bottom right, quiet.
    ctx.save();
    ctx.textAlign = 'right';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText(`BEST ${best}`, W - 24, H - 24);
    ctx.restore();

    // Wave banner.
    if (world.bannerTimer > 0 && world.banner) {
      const a = Math.min(1, world.bannerTimer);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.font = 'bold 64px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ff2d78';
      ctx.shadowBlur = 28;
      ctx.fillText(world.banner, W / 2, H / 2 - 40);
      ctx.restore();
    }
  }

  function overlay(title, lines, accent) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 2, 16, 0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent || '#00e5ff';
    ctx.shadowColor = accent || '#00e5ff';
    ctx.shadowBlur = 26;
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText(title, W / 2, 190);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e8f6ff';
    ctx.font = '20px sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, W / 2, 260 + i * 34));
    ctx.restore();
  }

  function draw(world, screen, best) {
    ctx.save();
    // Screen shake.
    if (world.shake > 0) {
      ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
    }
    drawBackground(world);
    if (screen === SCREEN_TITLE) {
      // A few drifting enemies behind the title for flavour.
      for (const e of world.enemies) drawEnemy(world, e);
      drawParticles(world);
      overlay('NEON STAR RUSH', [
        '星霓追击 · 双摇杆霓虹射击',
        '',
        'WASD / 方向键 — 移动飞船      鼠标 — 瞄准      按住左键 — 开火',
        'SPACE — 冲击波炸弹（每波 +1，最多 3 颗）   P — 暂停   M — 静音',
        '',
        '追踪者会扑向你，织网者会开火，分裂体死后一分为二',
        '每 5 波出现精英大敌：环形弹幕，小心！',
        '近距离击杀 +50% 冒险分，连击最高 x5；金币磁吸收集',
        '',
        '按 ENTER 开始',
      ], '#00e5ff');
      ctx.restore();
      return;
    }
    drawPickups(world);
    for (const e of world.enemies) drawEnemy(world, e);
    drawBullets(world);
    drawPlayer(world);
    drawParticles(world);
    drawHud(world, best);
    // Bomb flash.
    if (world.flash > 0) {
      ctx.fillStyle = `rgba(0, 229, 255, ${world.flash * 0.9})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['按 P 或 ENTER 继续', 'M — 静音'], '#ffd60a');
    } else if (screen === SCREEN_OVER) {
      ctx.save();
      ctx.fillStyle = 'rgba(4, 2, 16, 0.78)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff2d78';
      ctx.shadowColor = '#ff2d78';
      ctx.shadowBlur = 30;
      ctx.font = 'bold 64px sans-serif';
      ctx.fillText('GAME OVER', W / 2, 170);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('FINAL SCORE', W / 2, 240);
      ctx.fillStyle = '#ffd60a';
      ctx.shadowColor = '#ffd60a';
      ctx.shadowBlur = 18;
      ctx.font = 'bold 72px sans-serif';
      ctx.fillText(String(world.score), W / 2, 320);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#e8f6ff';
      ctx.font = '22px sans-serif';
      ctx.fillText(`最高波次  WAVE ${Math.max(1, world.wave)}      金币  🪙 ${world.coinsCollected}      最高连击  x${(1 + Math.min(world.maxCombo, 20) * 4 / 20).toFixed(1)} (${world.maxCombo})`, W / 2, 380);
      ctx.fillText(`击杀 ${world.kills}      BEST ${best}`, W / 2, 416);
      ctx.fillStyle = '#9beaff';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('按 ENTER 再来一局', W / 2, 480);
      ctx.restore();
    }
    ctx.restore();
  }

  return { draw };
}
