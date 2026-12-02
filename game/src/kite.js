// The kite: one diamond kite with a batik tail, steered by pointer or keys, with a short dash.
// It chases the pointer with a little lag (the string feel) and answers keys the same frame.

import { FIELD, KITE } from './config.js';

export function createKite() {
  return {
    x: KITE.x,
    y: KITE.y,
    vx: 0,
    vy: 0,
    /** Seconds of dash left, and seconds until the next dash is allowed. */
    dashLeft: 0,
    dashCooldown: 0,
    /** Seconds of post-hit invulnerability left. */
    invulnerable: 0,
    /** Facing: -1 left, 1 right, from the last horizontal movement. */
    facing: 1,
    /** Tail sway phase, for the renderer's batik tail. */
    sway: 0,
  };
}

export function resetKite(kite) {
  kite.x = KITE.x;
  kite.y = KITE.y;
  kite.vx = 0;
  kite.vy = 0;
  kite.dashLeft = 0;
  kite.dashCooldown = 0;
  kite.invulnerable = 0;
  kite.facing = 1;
  kite.sway = 0;
}

/**
 * Move the kite one step. `steer` is {pointer, keys, dash}: the pointer wins when it has moved
 * (the kite chases it), keys steer directly, and a dash bursts in the current direction.
 */
export function stepKite(kite, steer, dt) {
  kite.invulnerable = Math.max(0, kite.invulnerable - dt);
  kite.dashCooldown = Math.max(0, kite.dashCooldown - dt);
  kite.sway += dt * 6;

  let tx = kite.x;
  let ty = kite.y;
  let keyed = false;
  if (steer.keys.x !== 0 || steer.keys.y !== 0) {
    tx = kite.x + steer.keys.x * KITE.keySpeed * dt * 4;
    ty = kite.y + steer.keys.y * KITE.keySpeed * dt * 4;
    keyed = true;
  } else if (steer.pointer) {
    tx = steer.pointer.x;
    ty = steer.pointer.y;
  }

  if (steer.dash && kite.dashCooldown <= 0 && kite.dashLeft <= 0) {
    kite.dashLeft = KITE.dashTime;
    kite.dashCooldown = KITE.dashCooldown;
  }

  const speed = kite.dashLeft > 0 ? KITE.dashSpeed : KITE.keySpeed;
  if (kite.dashLeft > 0) kite.dashLeft -= dt;

  // Chase the target with exponential smoothing: fast enough to feel instant, slow enough
  // that the kite visibly trails the pointer like a kite on a string.
  const rate = keyed ? 14 : KITE.follow;
  const nx = kite.x + (tx - kite.x) * Math.min(1, rate * dt);
  const ny = kite.y + (ty - kite.y) * Math.min(1, rate * dt);
  // During a dash, push further along the chase direction instead of easing to the target.
  if (kite.dashLeft > 0) {
    const dx = tx - kite.x;
    const dy = ty - kite.y;
    const len = Math.hypot(dx, dy) || 1;
    kite.x += (dx / len) * speed * dt * 0.6 + (nx - kite.x);
    kite.y += (dy / len) * speed * dt * 0.6 + (ny - kite.y);
  } else {
    kite.x = nx;
    kite.y = ny;
  }
  kite.vx = (kite.x - (kite.px ?? kite.x)) / Math.max(dt, 1e-6);
  kite.vy = (kite.y - (kite.py ?? kite.y)) / Math.max(dt, 1e-6);
  kite.px = kite.x;
  kite.py = kite.y;
  if (Math.abs(kite.vx) > 30) kite.facing = kite.vx > 0 ? 1 : -1;

  kite.x = Math.max(28, Math.min(FIELD.width - 28, kite.x));
  kite.y = Math.max(KITE.minY, Math.min(KITE.maxY, kite.y));
}
