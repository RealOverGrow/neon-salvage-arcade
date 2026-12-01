// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and game over.
//
// ?seed=N fixes the falling pattern. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  EVENT_BOOM, EVENT_HIT, EVENT_ORB, EVENT_OVER, EVENT_POWER, EVENT_SHIELD,
  EVENT_SHOOT, EVENT_WAVE, createWorld,
} from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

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
    // Storage can be off (private windows): the best then lasts this visit.
  }
}

function announce(text) {
  status.textContent = text;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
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

  function startRun() {
    world.reset();
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.start();
    announce('Neon Salvage: steer with arrows or mouse, fire with Space.');
  }

  function playSounds(events) {
    if (events & EVENT_SHOOT) audio.shoot();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_BOOM) audio.boom();
    if (events & EVENT_ORB) audio.catchOrb();
    if (events & EVENT_POWER) audio.power();
    if (events & EVENT_SHIELD) audio.hit();
    if (events & EVENT_WAVE) audio.wave();
    if (events & EVENT_OVER) {
      audio.over();
      if (world.state.score > best) {
        best = world.state.score;
        saveBest(best);
      }
      announce(`Game over. Final score ${world.state.score}. Press R to fly again.`);
    }
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (input.takeAction(ACTION_MUTE)) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound muted.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) {
      // The title idles over a live field: foes drift down behind the panel.
      accumulator += elapsed;
      while (accumulator >= STEP) {
        world.step(STEP, 0, false);
        accumulator -= STEP;
      }
      if (input.takeAction(ACTION_CONFIRM) || input.takeClick()) startRun();
    } else if (screen === SCREEN_PLAY) {
      if (input.takeAction(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        announce('Paused. Press P to resume.');
      } else {
        accumulator += elapsed;
        while (accumulator >= STEP) {
          const events = world.step(
            STEP,
            input.steer(world.state.player.x, world.state.player.w),
            input.firing(),
          );
          playSounds(events);
          accumulator -= STEP;
          if (world.state.over) {
            screen = SCREEN_OVER;
            break;
          }
        }
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.takeAction(ACTION_PAUSE)) {
        screen = SCREEN_PLAY;
        last = performance.now();
        announce('Resumed.');
      } else if (input.takeAction(ACTION_RESTART)) {
        startRun();
      }
    } else if (screen === SCREEN_OVER) {
      if (input.takeAction(ACTION_RESTART) || input.takeAction(ACTION_CONFIRM)) startRun();
    }
    renderer.draw(world.state, screen, best);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();

