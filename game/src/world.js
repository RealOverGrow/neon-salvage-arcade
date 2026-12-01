// Neon Salvage — the world: spawning, movement, collisions and scoring.
// Pure logic, no drawing and no DOM: the same seeded steps give the same
// world every time, which is what makes the screenshots deterministic.
import {
  BOLT, BULLET, COMBO_PER_MULT, FIELD, KILLS_PER_WAVE, MITE, MULT_MAX, ORB,
  PLAYER, POWER_SHIELD_SECONDS, POWER_SPREAD_SECONDS, ROCK, SPAWN_MIN,
  SPAWN_PER_WAVE, SPAWN_START,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_SHOOT = 1;
export const EVENT_HIT = 2;
export const EVENT_BOOM = 4;
export const EVENT_ORB = 8;
export const EVENT_POWER = 16;
export const EVENT_OVER = 32;
export const EVENT_WAVE = 64;
export const EVENT_SHIELD = 128;

export const KIND_MITE = 'mite';
export const KIND_ROCK = 'rock';
export const KIND_ORB = 'orb';
export const KIND_SPREAD = 'spread';
export const KIND_SHIELD = 'shield';

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function createWorld(random) {
  const state = freshState();

  function freshState() {
    return {
      score: 0,
      lives: PLAYER.startLives,
      wave: 1,
      kills: 0,
      combo: 0,
      mult: 1,
      time: 0,
      spawnTimer: 0.6,
      over: false,
      player: {
        x: FIELD.width / 2 - PLAYER.width / 2,
        y: PLAYER.y,
        w: PLAYER.width,
        h: PLAYER.height,
        cooldown: 0,
        spread: 0,
        shield: 0,
        invuln: 0,
        flame: 0,
      },
      bullets: [],
      bolts: [],
      foes: [],
      pickups: [],
      parts: [],
      texts: [],
    };
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.3, speed);
      state.parts.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: random.range(0.3, 0.7),
        max: 0.7,
        size: random.range(2, 5),
        color,
      });
    }
  }

  function addText(x, y, text, color) {
    state.texts.push({ x, y, text, color, life: 0.9 });
  }

  function waveSpeed(base, perWave) {
    return base + (state.wave - 1) * perWave;
  }

  function spawnFoe() {
    const roll = random.next();
    const x = random.range(30, FIELD.width - 80);
    if (roll < 0.42) {
      // A void mite: wobbles down and shoots plasma bolts at the player.
      state.foes.push({
        kind: KIND_MITE, x, y: -40, w: MITE.width, h: MITE.height,
        hp: MITE.hp, speed: waveSpeed(MITE.baseSpeed, MITE.speedPerWave),
        phase: random.range(0, Math.PI * 2), shootIn: random.range(1.2, MITE.shootEvery),
        score: MITE.score,
      });
    } else if (roll < 0.82) {
      // A meteor rock: tumbles straight down, two hits to crack.
      const verts = [];
      const n = 7;
      for (let i = 0; i < n; i += 1) verts.push(random.range(0.72, 1.08));
      state.foes.push({
        kind: KIND_ROCK, x, y: -ROCK.size, w: ROCK.size, h: ROCK.size,
        hp: ROCK.hp, speed: waveSpeed(ROCK.baseSpeed, ROCK.speedPerWave),
        angle: random.range(0, Math.PI * 2), spin: random.range(-ROCK.spin, ROCK.spin),
        verts, score: ROCK.score,
      });
    } else {
      // A star shard: drifts down to be caught, never a threat.
      state.pickups.push({
        kind: KIND_ORB, x, y: -ORB.size, w: ORB.size, h: ORB.size,
        speed: ORB.fallSpeed, phase: random.range(0, Math.PI * 2),
        score: ORB.score,
      });
    }
    // One in nine spawns is a power-up instead of a foe's companion slot.
    if (random.next() < 0.11) {
      const kind = random.next() < 0.5 ? KIND_SPREAD : KIND_SHIELD;
      state.pickups.push({
        kind, x: random.range(40, FIELD.width - 60), y: -26, w: 30, h: 30,
        speed: 85, phase: random.range(0, Math.PI * 2), score: 0,
      });
    }
  }

  function fireBullets() {
    const p = state.player;
    const cx = p.x + p.w / 2;
    const mk = (dx) => state.bullets.push({
      x: cx - BULLET.width / 2 + dx, y: p.y - BULLET.height,
      w: BULLET.width, h: BULLET.height, vx: dx * 3.2, vy: -BULLET.speed,
    });
    mk(0);
    if (p.spread > 0) {
      mk(-16);
      mk(16);
    }
  }

  function hurtPlayer(events) {
    const p = state.player;
    if (p.invuln > 0 || state.over) return events;
    if (p.shield > 0) {
      p.shield = 0;
      p.invuln = 1.2;
      burst(p.x + p.w / 2, p.y + p.h / 2, '#7dffd4', 18, 260);
      return events | EVENT_SHIELD;
    }
    state.lives -= 1;
    state.combo = 0;
    state.mult = 1;
    p.invuln = PLAYER.invulnSeconds;
    burst(p.x + p.w / 2, p.y + p.h / 2, '#37e6ff', 26, 320);
    burst(p.x + p.w / 2, p.y + p.h / 2, '#ffb347', 14, 200);
    if (state.lives <= 0) {
      state.over = true;
      return events | EVENT_HIT | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  function killFoe(index, events) {
    const foe = state.foes[index];
    const gained = foe.score * state.mult;
    state.score += gained;
    state.kills += 1;
    state.combo += 1;
    state.mult = Math.min(MULT_MAX, 1 + Math.floor(state.combo / COMBO_PER_MULT));
    const color = foe.kind === KIND_MITE ? '#ff4d6d' : '#b08968';
    burst(foe.x + foe.w / 2, foe.y + foe.h / 2, color, 20, 280);
    addText(foe.x + foe.w / 2, foe.y, `+${gained}`, '#eaf6ff');
    state.foes.splice(index, 1);
    const wave = 1 + Math.floor(state.kills / KILLS_PER_WAVE);
    if (wave !== state.wave) {
      state.wave = wave;
      events |= EVENT_WAVE;
    }
    return events | EVENT_BOOM;
  }

  function catchPickup(index, events) {
    const item = state.pickups[index];
    const p = state.player;
    if (item.kind === KIND_ORB) {
      const gained = item.score * state.mult;
      state.score += gained;
      state.combo += 1;
      state.mult = Math.min(MULT_MAX, 1 + Math.floor(state.combo / COMBO_PER_MULT));
      addText(item.x + item.w / 2, item.y, `+${gained}`, '#ffd23f');
      burst(item.x + item.w / 2, item.y + item.h / 2, '#ffd23f', 10, 160);
      events |= EVENT_ORB;
    } else if (item.kind === KIND_SPREAD) {
      p.spread = POWER_SPREAD_SECONDS;
      addText(item.x + item.w / 2, item.y, 'TRIPLE SHOT!', '#c77dff');
      events |= EVENT_POWER;
    } else {
      p.shield = POWER_SHIELD_SECONDS;
      addText(item.x + item.w / 2, item.y, 'SHIELD UP!', '#7dffd4');
      events |= EVENT_POWER;
    }
    state.pickups.splice(index, 1);
    return events;
  }

  /**
   * Advance the world one fixed step. `move` is -1, 0 or 1, `firing` holds the
   * trigger down. Returns a bitmask of what happened, for sounds and flashes.
   */
  function step(dt, move, firing) {
    let events = EVENT_NONE;
    if (state.over) return events;
    state.time += dt;
    const p = state.player;

    // Spawning tightens with the wave: more foes, sooner.
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnFoe();
      state.spawnTimer = Math.max(SPAWN_MIN, SPAWN_START - (state.wave - 1) * SPAWN_PER_WAVE);
    }

    // The ship steers and fires; the flame flickers while it moves.
    p.x = Math.min(FIELD.width - p.w, Math.max(0, p.x + move * PLAYER.speed * dt));
    p.flame = move === 0 ? 0.4 : 1;
    p.cooldown -= dt;
    p.spread = Math.max(0, p.spread - dt);
    p.shield = Math.max(0, p.shield - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    if (firing && p.cooldown <= 0) {
      fireBullets();
      p.cooldown = PLAYER.fireInterval;
      events |= EVENT_SHOOT;
    }

    // Bullets rise (spread shots fan out); bolts and foes fall.
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.y += b.vy * dt;
      b.x += b.vx * dt;
      if (b.y + b.h < 0 || b.x < -20 || b.x > FIELD.width + 20) state.bullets.splice(i, 1);
    }
    for (let i = state.bolts.length - 1; i >= 0; i -= 1) {
      const b = state.bolts[i];
      b.y += b.vy * dt;
      if (b.y > FIELD.height + 20) state.bolts.splice(i, 1);
    }
    for (let i = state.foes.length - 1; i >= 0; i -= 1) {
      const foe = state.foes[i];
      foe.y += foe.speed * dt;
      if (foe.kind === KIND_MITE) {
        foe.x += Math.sin(state.time * 2 + foe.phase) * MITE.wobble * dt;
        foe.x = Math.min(FIELD.width - foe.w, Math.max(0, foe.x));
        foe.shootIn -= dt;
        if (foe.shootIn <= 0 && foe.y > 0 && foe.y < FIELD.height * 0.6) {
          state.bolts.push({
            x: foe.x + foe.w / 2 - BOLT.width / 2, y: foe.y + foe.h,
            w: BOLT.width, h: BOLT.height, vy: BOLT.speed,
          });
          foe.shootIn = MITE.shootEvery * random.range(0.8, 1.3);
        }
      } else {
        foe.angle += foe.spin * dt;
      }
      if (foe.y > FIELD.height + 60) state.foes.splice(i, 1);
    }
    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      const item = state.pickups[i];
      item.y += item.speed * dt;
      item.x += Math.sin(state.time * 1.6 + item.phase) * 18 * dt;
      if (item.y > FIELD.height + 40) {
        // A missed star shard breaks the combo: catch what falls.
        if (item.kind === KIND_ORB) {
          state.combo = 0;
          state.mult = 1;
        }
        state.pickups.splice(i, 1);
      }
    }

    // Bullets meet foes.
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      let spent = false;
      for (let j = state.foes.length - 1; j >= 0; j -= 1) {
        if (overlaps(b, state.foes[j])) {
          state.foes[j].hp -= 1;
          burst(b.x + b.w / 2, b.y, '#aefcff', 5, 140);
          if (state.foes[j].hp <= 0) events = killFoe(j, events);
          else events |= EVENT_HIT;
          spent = true;
          break;
        }
      }
      if (spent) state.bullets.splice(i, 1);
    }

    // Foes, bolts and pickups meet the ship. A foe that rams the ship is
    // destroyed without scoring: ramming must never pay better than shooting.
    for (let i = state.foes.length - 1; i >= 0; i -= 1) {
      if (overlaps(p, state.foes[i])) {
        const foe = state.foes[i];
        burst(foe.x + foe.w / 2, foe.y + foe.h / 2, '#ff8fa3', 16, 240);
        state.foes.splice(i, 1);
        events = hurtPlayer(events);
        if (state.over) break;
      }
    }
    for (let i = state.bolts.length - 1; i >= 0; i -= 1) {
      if (overlaps(p, state.bolts[i])) {
        state.bolts.splice(i, 1);
        events = hurtPlayer(events);
        if (state.over) break;
      }
    }
    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      if (overlaps(p, state.pickups[i])) events = catchPickup(i, events);
    }

    // Particles fade, floating scores rise.
    for (let i = state.parts.length - 1; i >= 0; i -= 1) {
      const part = state.parts[i];
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.vy += 60 * dt;
      part.life -= dt;
      if (part.life <= 0) state.parts.splice(i, 1);
    }
    for (let i = state.texts.length - 1; i >= 0; i -= 1) {
      const t = state.texts[i];
      t.y -= 42 * dt;
      t.life -= dt;
      if (t.life <= 0) state.texts.splice(i, 1);
    }
    return events;
  }

  return {
    state,
    step,
    reset() {
      const next = freshState();
      for (const key of Object.keys(state)) delete state[key];
      Object.assign(state, next);
    },
  };
}


