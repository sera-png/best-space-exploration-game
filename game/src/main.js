// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens: title,
// play, paused and game over.
//
// ?seed=N fixes the starfield and the mission. ?shot=cover|scan|discovery|
// docked (with &seed=N) stages that scene instead of running the loop, paints
// it twice and sets window.__shotReady for a screenshot.

import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, updateWorld } from './world.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;
/** One world step, in seconds. */
const STEP = 1 / 60;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

let screen = SCREEN_TITLE;
let lastTime = performance.now();
let accumulator = 0;

/** The debug handle the play-test drives: state, world and a reset. */
window.__aurelia = {
  world,
  get screen() {
    return screen;
  },
  launch() {
    screen = SCREEN_PLAY;
  },
  restart() {
    const fresh = createWorld(seed);
    Object.assign(world, fresh);
    screen = SCREEN_PLAY;
  },
};

if (shot) {
  screen = SCREEN_PLAY;
  stageShot(world, shot, audio);
  renderer.draw(world, screen, 0);
  renderer.draw(world, screen, 0.05);
} else {
  requestAnimationFrame(frame);
}

function frame(now) {
  const elapsed = Math.min((now - lastTime) / 1000, MAX_FRAME);
  lastTime = now;
  accumulator += elapsed;

  // Title and pause keys work on every screen; the loop only runs in play.
  if (input.pressed(ACTION_CONFIRM) && screen === SCREEN_TITLE) {
    screen = SCREEN_PLAY;
  }
  if (input.pressed(ACTION_PAUSE) && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
    screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
    if (screen === SCREEN_PAUSED) audio.thrustStop();
  }
  if (input.pressed(ACTION_RESTART) && (screen === SCREEN_OVER || screen === SCREEN_PAUSED)) {
    restartMission();
  }

  if (screen === SCREEN_PLAY) {
    convertClickToWorld();
    while (accumulator >= STEP) {
      updateWorld(world, input, STEP, audio);
      accumulator -= STEP;
      if (world.over) {
        screen = SCREEN_OVER;
        break;
      }
    }
  } else {
    accumulator = 0;
    audio.thrustStop();
  }

  renderer.draw(world, screen, now / 1000);
  announceStatus();
  input.endFrame();
  requestAnimationFrame(frame);
}

/**
 * A mouse click arrives in screen pixels; the waypoint lives in world
 * coordinates, so the camera's offset is added before the world sees it.
 */
function convertClickToWorld() {
  if (!input.mouse.clickedAt) return;
  const cam = renderer.cameraFor(world);
  input.mouse.clickedAt.x += cam.x;
  input.mouse.clickedAt.y += cam.y;
}

/** A fresh mission from the same seed, launched straight into play. */
function restartMission() {
  const fresh = createWorld(seed);
  Object.assign(world, fresh);
  screen = SCREEN_PLAY;
}

/** Keeps the screen-reader line current with the mission's state. */
function announceStatus() {
  const ship = world.ship;
  const text = screen === SCREEN_TITLE
    ? 'Aurelia Drift. Press Enter to launch the survey.'
    : screen === SCREEN_OVER
      ? `Mission over. ${world.overReason}. Final score ${world.credits + world.discoveries * 50}. Press R to fly again.`
      : `Credits ${world.credits}, fuel ${Math.round(ship.fuel)}, ${world.worldsCharted} worlds charted, ${world.discoveries} discoveries.`;
  if (status.textContent !== text) status.textContent = text;
}
