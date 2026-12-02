// The screenshot scenes behind ?shot=play|combo|danger|end. Each one plays the real rules
// forward from a fresh world for a fixed time, steered by a simple autopilot (chase the nearest
// orb, dodge any crow closing in), so the frame is what a short game really looks like and the
// same seed always gives the same frame. The combo and danger scenes then stage one honest
// moment on top of the played state: a golden kite crossing with a live combo, or a dense crow
// line bearing down on the kite.

import { COMBO, FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';
import { makeCrow } from './crows.js';
import { makeGolden, makeOrb } from './orbs.js';

const SAMPLE = 1 / 30;
const PLAY_SECONDS = 30;
const END_LIMIT_SECONDS = 90;

/** Steer toward a point, dodging any crow closing in on the kite's lane. */
function autopilotSteer(state, reckless) {
  const kite = state.kite;
  // Nearest SAFE orb is the goal: skip orbs with a crow right on top of them, unless
  // every orb is guarded — then take the nearest one anyway.
  let target = null;
  let bestD = Infinity;
  let fallback = null;
  let fallbackD = Infinity;
  for (const o of state.orbs) {
    const d = (o.x - kite.x) ** 2 + (o.y - kite.y) ** 2;
    if (d < fallbackD) {
      fallbackD = d;
      fallback = { x: o.x, y: o.y };
    }
    let guarded = false;
    for (const c of state.crows) {
      const cdx = o.x - c.x;
      const cdy = o.y - c.y;
      if (cdx * cdx + cdy * cdy < 170 * 170) {
        guarded = true;
        break;
      }
    }
    if (!guarded && d < bestD) {
      bestD = d;
      target = { x: o.x, y: o.y };
    }
  }
  if (!target) target = fallback ?? { x: 640, y: 360 };
  if (!reckless) {
    // Any crow within 300 px closing in: dodge vertically, toward the side with fewer crows.
    let threat = null;
    let threatD = Infinity;
    for (const c of state.crows) {
      const dx = c.x - kite.x;
      const dy = c.y - kite.y;
      const d = Math.hypot(dx, dy);
      if (dx > -60 && d < 300 && d < threatD) {
        threatD = d;
        threat = c;
      }
    }
    if (threat) {
      let upCount = 0;
      let downCount = 0;
      for (const c of state.crows) {
        if (c.y < kite.y) upCount += 1;
        else downCount += 1;
      }
      const dodgeUp = upCount <= downCount;
      target = { x: kite.x + 40, y: dodgeUp ? Math.max(150, kite.y - 190) : Math.min(560, kite.y + 190) };
    }
  }
  // Keep the kite in the open sky, not hugging the rooftops or the screen edge.
  target.x = Math.max(150, Math.min(1130, target.x));
  target.y = Math.max(150, Math.min(560, target.y));
  return { pointer: target, keys: { x: 0, y: 0 }, dash: false };
}

/**
 * Play forward, steered by the autopilot. Stops early when the kite is down to `minLives`
 * (so a screenshot scene never catches the game already over) and lets any hit flash fade
 * before the frame is taken. Returns true when the game ended.
 */
function runFor(world, seconds, reckless, minLives = 0) {
  const steps = Math.round(seconds / STEP);
  let sample = 0;
  let over = false;
  for (let i = 0; i < steps; i++) {
    sample -= STEP;
    let steer = { pointer: null, keys: { x: 0, y: 0 }, dash: false };
    if (sample <= 0) {
      sample = SAMPLE;
      steer = autopilotSteer(world.state, reckless);
    }
    const events = world.step(STEP, steer, false);
    if (events & EVENT_OVER) {
      over = true;
      break;
    }
    if (minLives > 0 && world.state.lives <= minLives) break;
  }
  if (world.state.hitFlash > 0) {
    for (let i = 0; i < 70; i++) {
      world.step(STEP, autopilotSteer(world.state, reckless), false);
    }
  }
  return over;
}

export function stageShot(name, world) {
  const best = 1250;
  world.reset();
  if (name === 'play') {
    runFor(world, PLAY_SECONDS, false, 2);
    world.state.director.bannerTime = 0;
    return { screen: SCREEN_PLAY, best };
  }
  if (name === 'combo') {
    runFor(world, 16, false, 1);
    // Stage the moment: a golden kite crossing just ahead, a live x6 chain, orbs in a row.
    const s = world.state;
    s.combo.links = 6;
    s.combo.timer = COMBO.window;
    s.golden = makeGolden(world.random);
    s.golden.x = s.kite.x + 260;
    s.golden.y = s.kite.y - 60;
    for (let i = 0; i < 3; i++) {
      const orb = makeOrb(world.random, s.wave);
      orb.x = s.kite.x + 120 + i * 90;
      orb.y = s.kite.y + (i - 1) * 46;
      orb.vx = 0;
      s.orbs.push(orb);
    }
    s.director.bannerTime = 0;
    return { screen: SCREEN_PLAY, best };
  }
  if (name === 'danger') {
    runFor(world, 12, false, 1);
    // Stage the threat: pull the kite to mid-sky, then a dive squad bearing down on its
    // lane, with two brave orbs between the kite and the flock — risk and reward in one frame.
    const s = world.state;
    s.kite.x = 480;
    s.kite.y = 360;
    const ky = s.kite.y;
    for (let i = 0; i < 5; i++) {
      const crow = makeCrow(s.kite.x + 190 + i * 110, ky + (i % 2 === 0 ? -64 : 64) - 30 + i * 14, s.wave, world.random, i % 2 === 0);
      s.crows.push(crow);
    }
    for (let i = 0; i < 2; i++) {
      const orb = makeOrb(world.random, s.wave);
      orb.x = s.kite.x + 150 + i * 70;
      orb.y = ky - 40 + i * 80;
      orb.vx = 0;
      orb.brave = true; // staged beside the flock: brave gold, as the rules would mark them.
      s.orbs.push(orb);
    }
    s.director.bannerTime = 0;
    return { screen: SCREEN_PLAY, best };
  }
  if (name === 'end') {
    // Reckless pilot: chases orbs straight through the flock until the game ends.
    const over = runFor(world, END_LIMIT_SECONDS, true);
    if (!over) {
      // Still flying after the limit: put one crow on the kite with one life left.
      const s = world.state;
      s.lives = 1;
      s.kite.invulnerable = 0;
      const crow = makeCrow(s.kite.x + 30, s.kite.y, s.wave, world.random);
      crow.vx = 0;
      s.crows.push(crow);
      world.step(STEP, { pointer: null, keys: { x: 0, y: 0 }, dash: false }, false);
    }
    return { screen: SCREEN_OVER, best };
  }
  // Unknown scene: the title screen's attract mode, as the play scene would show it.
  return { screen: SCREEN_PLAY, best };
}
