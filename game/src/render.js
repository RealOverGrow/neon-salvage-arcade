// Neon Salvage — the renderer: one canvas, one screen at a time. It paints
// the world the logic hands it and never mutates it, so a screenshot is a
// faithful frame of the real game.
import { FIELD, PALETTE } from './config.js';
import { KIND_MITE, KIND_ORB, KIND_ROCK, KIND_SHIELD, KIND_SPREAD } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // A fixed starfield, seeded once here so every frame shares the same sky.
  let seed = 1234567;
  const nextRand = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const stars = [];
  for (let i = 0; i < 130; i += 1) {
    stars.push({
      x: nextRand() * FIELD.width,
      y: nextRand() * FIELD.height,
      r: nextRand() * 1.6 + 0.4,
      tw: nextRand() * Math.PI * 2,
    });
  }
  const nebulae = [
    { x: 150, y: 140, r: 260, color: 'rgba(80, 40, 160, 0.20)' },
    { x: 820, y: 420, r: 300, color: 'rgba(20, 110, 140, 0.18)' },
    { x: 480, y: 620, r: 220, color: 'rgba(160, 40, 90, 0.14)' },
  ];

  function fit() {
    // Letterbox the fixed field into the window: the canvas bitmap matches
    // the window size, the field is scaled to fit and centred, so the aspect
    // never stretches on a wide or tall screen.
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    const scale = Math.min(cw / FIELD.width, ch / FIELD.height);
    const w = Math.max(1, Math.floor(cw));
    const h = Math.max(1, Math.floor(ch));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ox = (cw - FIELD.width * scale) / 2;
    const oy = (ch - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
  }

  function drawBackground(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, '#070b1e');
    sky.addColorStop(0.55, '#0d1533');
    sky.addColorStop(1, '#1a0b2e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const n of nebulae) {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    for (const s of stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + s.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#cfe8ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // A faint grid floor, the salvage yard's edge.
    ctx.strokeStyle = 'rgba(55, 230, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= FIELD.width; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, FIELD.height);
      ctx.stroke();
    }
  }

  function drawShip(p, time) {
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    // Engine flame, flickering with thrust.
    const flameLen = (14 + Math.sin(time * 28) * 5) * p.flame + 6;
    ctx.fillStyle = PALETTE.flame;
    ctx.beginPath();
    ctx.moveTo(cx - 9, p.y + p.h - 2);
    ctx.lineTo(cx, p.y + p.h + flameLen);
    ctx.lineTo(cx + 9, p.y + p.h - 2);
    ctx.closePath();
    ctx.fill();
    // Hull: a swept dart with a glowing cockpit.
    ctx.fillStyle = PALETTE.hullDark;
    ctx.beginPath();
    ctx.moveTo(cx, p.y);
    ctx.lineTo(cx + p.w / 2, p.y + p.h - 4);
    ctx.lineTo(cx + 12, p.y + p.h);
    ctx.lineTo(cx - 12, p.y + p.h);
    ctx.lineTo(cx - p.w / 2, p.y + p.h - 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.hull;
    ctx.beginPath();
    ctx.moveTo(cx, p.y + 4);
    ctx.lineTo(cx + p.w / 2 - 6, p.y + p.h - 8);
    ctx.lineTo(cx - p.w / 2 + 6, p.y + p.h - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, p.y + 13, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b2a3a';
    ctx.beginPath();
    ctx.arc(cx, p.y + 13, 3, 0, Math.PI * 2);
    ctx.fill();
    // Shield bubble while it lasts.
    if (p.shield > 0) {
      ctx.strokeStyle = 'rgba(125, 255, 212, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 36 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Blink while invulnerable after a hit.
    if (p.invuln > 0 && Math.floor(time * 12) % 2 === 0) {
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(p.x - 4, p.y - 4, p.w + 8, p.h + 8);
      ctx.globalAlpha = 1;
    }
  }

  function drawMite(foe, time) {
    const cx = foe.x + foe.w / 2;
    const cy = foe.y + foe.h / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = PALETTE.mite;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = Math.cos(a) * foe.w / 2;
      const py = Math.sin(a) * foe.h / 2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7a1030';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    // Two eyes that track the player below.
    ctx.fillStyle = PALETTE.miteEye;
    ctx.beginPath();
    ctx.arc(-5, -2, 3, 0, Math.PI * 2);
    ctx.arc(5, -2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a0505';
    ctx.beginPath();
    ctx.arc(-5, -1, 1.4, 0, Math.PI * 2);
    ctx.arc(5, -1, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // A charge glow just before it shoots.
    if (foe.shootIn < 0.5) {
      ctx.fillStyle = 'rgba(255, 123, 84, 0.9)';
      ctx.beginPath();
      ctx.arc(cx, foe.y + foe.h + 4, 4 + Math.sin(time * 20) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRock(foe) {
    const cx = foe.x + foe.w / 2;
    const cy = foe.y + foe.h / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(foe.angle);
    ctx.fillStyle = foe.hp === 1 ? '#8a6a52' : PALETTE.rock;
    ctx.beginPath();
    for (let i = 0; i < foe.verts.length; i += 1) {
      const a = (Math.PI * 2 * i) / foe.verts.length - Math.PI / 2;
      const r = (foe.w / 2) * foe.verts[i];
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.rockDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // A crack shows after the first hit.
    if (foe.hp === 1) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, -10);
      ctx.lineTo(2, 0);
      ctx.lineTo(-4, 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPickup(item, time) {
    const cx = item.x + item.w / 2;
    const cy = item.y + item.h / 2;
    const pulse = 1 + Math.sin(time * 5 + item.phase) * 0.12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    if (item.kind === KIND_ORB) {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 18);
      g.addColorStop(0, PALETTE.orbGlow);
      g.addColorStop(0.5, PALETTE.orb);
      g.addColorStop(1, 'rgba(255, 210, 63, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff8d6';
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 9);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
    } else if (item.kind === KIND_SPREAD) {
      ctx.fillStyle = '#2a0a4a';
      ctx.strokeStyle = PALETTE.spread;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.spread;
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('3×', 0, 1);
    } else if (item.kind === KIND_SHIELD) {
      ctx.fillStyle = '#06231c';
      ctx.strokeStyle = PALETTE.shield;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.shield;
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', 0, 1);
    }
    ctx.restore();
  }

  function drawBulletsAndBolts(state) {
    for (const b of state.bullets) {
      ctx.fillStyle = PALETTE.bullet;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = 'rgba(174, 252, 255, 0.35)';
      ctx.fillRect(b.x - 2, b.y, b.w + 4, b.h);
    }
    for (const b of state.bolts) {
      ctx.fillStyle = PALETTE.bolt;
      ctx.beginPath();
      ctx.moveTo(b.x + b.w / 2, b.y + b.h);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(b.x + b.w, b.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawParticles(state) {
    for (const part of state.parts) {
      ctx.globalAlpha = Math.max(0, part.life / part.max);
      ctx.fillStyle = part.color;
      ctx.fillRect(part.x - part.size / 2, part.y - part.size / 2, part.size, part.size);
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    for (const t of state.texts) {
      ctx.globalAlpha = Math.max(0, t.life / 0.9);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  // The HUD: score across the top, lives as ship icons in the top-left
  // corner, the wave in the top-right, combo and power timers beneath.
  function drawHud(state, best) {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.strokeStyle = 'rgba(55, 230, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(FIELD.width, 64);
    ctx.stroke();

    // Lives, top-left: one little ship per life left.
    ctx.fillStyle = PALETTE.dim;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('LIVES', 18, 26);
    for (let i = 0; i < state.lives; i += 1) {
      const x = 18 + i * 26;
      const y = 36;
      ctx.fillStyle = PALETTE.hull;
      ctx.beginPath();
      ctx.moveTo(x + 8, y);
      ctx.lineTo(x + 16, y + 14);
      ctx.lineTo(x, y + 14);
      ctx.closePath();
      ctx.fill();
    }

    // Score, dead centre at the top, big and bright.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.dim;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('SCORE', FIELD.width / 2, 24);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 54);
    if (state.mult > 1) {
      ctx.fillStyle = PALETTE.orb;
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(`COMBO x${state.mult}`, FIELD.width / 2, 78);
    }

    // Wave, top-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.dim;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('WAVE', FIELD.width - 18, 24);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(String(state.wave), FIELD.width - 18, 54);

    // Power-up timers under the wave, when one is running.
    ctx.font = 'bold 13px sans-serif';
    let ty = 78;
    if (state.player.spread > 0) {
      ctx.fillStyle = PALETTE.spread;
      ctx.fillText(`TRIPLE ${Math.ceil(state.player.spread)}s`, FIELD.width - 18, ty);
      ty += 18;
    }
    if (state.player.shield > 0) {
      ctx.fillStyle = PALETTE.shield;
      ctx.fillText(`SHIELD ${Math.ceil(state.player.shield)}s`, FIELD.width - 18, ty);
    }
    if (best > 0) {
      ctx.fillStyle = PALETTE.dim;
      ctx.textAlign = 'left';
      ctx.fillText(`BEST ${best}`, 18, 92);
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(4, 10, 24, 0.82)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(55, 230, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
  }

  function drawTitle(state, best) {
    panel(180, 150, 600, 380);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hull;
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('NEON SALVAGE', FIELD.width / 2, 230);
    ctx.fillStyle = PALETTE.orb;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('BLAST THE MITES · CRACK THE ROCKS · CATCH THE SHARDS', FIELD.width / 2, 268);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '18px sans-serif';
    ctx.fillText('Arrows / A D or mouse to steer — Space or click to fire', FIELD.width / 2, 320);
    ctx.fillText('Catch gold shards to build your combo — miss one and it resets', FIELD.width / 2, 348);
    ctx.fillText('Grab 3x triple shot and S shield power-ups as they drift by', FIELD.width / 2, 376);
    ctx.fillText('P pauses · M mutes · R restarts', FIELD.width / 2, 404);
    ctx.fillStyle = PALETTE.orb;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(best > 0 ? `BEST SCORE ${best}` : 'NO SALVAGE YET — BE THE FIRST', FIELD.width / 2, 452);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 24px sans-serif';
    // A sine blink, not a floored clock: exact 5.0 s must still show the line.
    if (Math.sin(state.time * 3) > 0) ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', FIELD.width / 2, 500);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(330, 290, 300, 140);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('PAUSED', FIELD.width / 2, 345);
    ctx.font = '18px sans-serif';
    ctx.fillText('Press P to resume', FIELD.width / 2, 385);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(230, 190, 500, 330);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4d6d';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText('GAME OVER', FIELD.width / 2, 268);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '18px sans-serif';
    ctx.fillText(`You reached wave ${state.wave} with ${state.kills} kills`, FIELD.width / 2, 306);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 352);
    ctx.fillStyle = PALETTE.orb;
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText(String(state.score), FIELD.width / 2, 414);
    if (state.score >= best && state.score > 0) {
      ctx.fillStyle = PALETTE.orb;
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('NEW BEST SCORE!', FIELD.width / 2, 452);
    } else {
      ctx.fillStyle = PALETTE.dim;
      ctx.font = '18px sans-serif';
      ctx.fillText(`Best score ${best}`, FIELD.width / 2, 452);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px sans-serif';
    if (Math.sin(state.time * 3) > 0) ctx.fillText('PRESS R OR ENTER TO FLY AGAIN', FIELD.width / 2, 492);
  }

  return {
    draw(state, screen, best) {
      fit();
      // Paint the letterbox bars the field colour first, then the field.
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#070b1e';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
      const time = state.time;
      drawBackground(time);
      if (screen === SCREEN_TITLE) {
        drawShip(state.player, time);
        drawHud({ ...state, score: 0, lives: PLAYER_LIVES_FOR_TITLE, mult: 1, player: state.player }, best);
        drawTitle(state, best);
        return;
      }
      for (const foe of state.foes) {
        if (foe.kind === KIND_MITE) drawMite(foe, time);
        else if (foe.kind === KIND_ROCK) drawRock(foe);
      }
      for (const item of state.pickups) drawPickup(item, time);
      drawBulletsAndBolts(state);
      // The ship is gone on the game-over screen: it was destroyed.
      if (screen !== SCREEN_OVER) drawShip(state.player, time);
      drawParticles(state);
      drawHud(state, best);
      if (screen === SCREEN_PAUSED) drawPaused();
      if (screen === SCREEN_OVER) drawOver(state, best);
    },
  };
}

// The title screen shows three lives in the corner, as a fresh run would.
const PLAYER_LIVES_FOR_TITLE = 3;


