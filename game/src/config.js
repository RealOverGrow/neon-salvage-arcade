// Neon Salvage — tuning constants. Every number the world and the renderer
// agree on lives here, so a balance change never needs a second edit.
export const STEP = 1 / 60;
export const FIELD = { width: 960, height: 720 };
export const BEST_KEY = 'neon-salvage-best';

export const PLAYER = {
  width: 54,
  height: 34,
  speed: 430,
  y: 646,
  fireInterval: 0.16,
  invulnSeconds: 2,
  startLives: 3,
};

export const BULLET = { width: 6, height: 16, speed: 780 };
export const BOLT = { width: 8, height: 14, speed: 300 };

export const MITE = {
  width: 44,
  height: 34,
  baseSpeed: 62,
  speedPerWave: 9,
  wobble: 46,
  shootEvery: 2.4,
  score: 50,
  hp: 1,
};

export const ROCK = {
  size: 46,
  baseSpeed: 120,
  speedPerWave: 11,
  spin: 1.6,
  score: 30,
  hp: 2,
};

export const ORB = {
  size: 22,
  fallSpeed: 95,
  score: 25,
};

// Kills per wave, and how the spawn gap tightens as waves climb.
export const KILLS_PER_WAVE = 12;
export const SPAWN_START = 1.05;
export const SPAWN_PER_WAVE = 0.07;
export const SPAWN_MIN = 0.34;

// Combo: every 8 chained kills or catches without a hit raises the multiplier.
export const COMBO_PER_MULT = 8;
export const MULT_MAX = 5;

// Power-ups: how long each one lasts once caught.
export const POWER_SPREAD_SECONDS = 9;
export const POWER_SHIELD_SECONDS = 12;

// The palette, named so the renderer and the HUD never drift apart.
export const PALETTE = {
  hull: '#37e6ff',
  hullDark: '#0e7fa8',
  flame: '#ffb347',
  mite: '#ff4d6d',
  miteEye: '#ffe66d',
  rock: '#b08968',
  rockDark: '#6c4f3a',
  orb: '#ffd23f',
  orbGlow: '#fff3b0',
  bullet: '#aefcff',
  bolt: '#ff7b54',
  spread: '#c77dff',
  shield: '#7dffd4',
  text: '#eaf6ff',
  dim: '#8fb3c9',
};
