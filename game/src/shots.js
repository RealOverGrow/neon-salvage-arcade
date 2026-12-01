// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot, so the frame is what a short game really looks like and
// the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER, KIND_MITE, KIND_ORB, KIND_ROCK } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;

/** A foe is dangerous when it is above the ship and roughly over it. */
function threatAbove(state, foe) {
  const p = state.player;
  return (
    foe.y + foe.h > p.y - 260 &&
    foe.y < p.y &&
    foe.x + foe.w > p.x - 10 &&
    foe.x < p.x + p.w + 10
  );
}

/**
 * The play pilot: dodge the nearest falling rock or mite overhead, chase the
 * lowest star shard when the sky is clear, and hold fire the whole time.
 */
function playPilot(state) {
  const p = state.player;
  const centre = p.x + p.w / 2;
  for (const foe of state.foes) {
    if (threatAbove(state, foe)) {
      // Step away from the threat's centre.
      const foeCentre = foe.x + foe.w / 2;
      if (foeCentre >= centre) return -1;
      return 1;
    }
  }
  let orb = null;
  for (const item of state.pickups) {
    if (item.kind === KIND_ORB && (orb === null || item.y > orb.y)) orb = item;
  }
  if (orb !== null) {
    const target = orb.x + orb.w / 2;
    if (target > centre + 10) return 1;
    if (target < centre - 10) return -1;
    return 0;
  }
  // No orb to chase: sit under the lowest foe so the shots land.
  let foe = null;
  for (const f of state.foes) {
    if (f.kind === KIND_MITE || f.kind === KIND_ROCK) {
      if (foe === null || f.y > foe.y) foe = f;
    }
  }
  if (foe !== null) {
    const target = foe.x + foe.w / 2;
    if (target > centre + 12) return 1;
    if (target < centre - 12) return -1;
  }
  return 0;
}

/**
 * The end pilot: it fires the whole time and chases the lowest foe, but it
 * never dodges — rocks fall on it and bolts find it, so it scores a little
 * and then dies, like a bold player who never learned to move.
 */
function endPilot(state) {
  const p = state.player;
  const centre = p.x + p.w / 2;
  let foe = null;
  for (const f of state.foes) {
    if (f.kind === KIND_MITE || f.kind === KIND_ROCK) {
      if (foe === null || f.y > foe.y) foe = f;
    }
  }
  if (foe === null) return 0;
  const target = foe.x + foe.w / 2;
  if (target > centre + 12) return 1;
  if (target < centre - 12) return -1;
  return 0;
}

// How long, in seconds, the title scene idles before its frame is taken.
export const TITLE_IDLE_SECONDS = START_SECONDS;

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, 0, false);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const pilot = name === 'end' ? endPilot : playPilot;
  const firing = true;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = world.step(STEP, pilot(world.state), firing);
    if (events & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
