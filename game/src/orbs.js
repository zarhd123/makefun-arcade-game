// Wind orbs and the combo chain: glowing orbs drift across the sky, and catching them one
// after another builds a multiplier. An orb close to a crow is BRAVE — worth triple, for the
// risk of reaching for it. The golden kite is a rare bonus worth +500 and a life.

import { COMBO, FIELD, GOLDEN, ORB } from './config.js';

/** One wind orb drifting across, with a wobble so its path reads at a glance. */
export function makeOrb(random, wave) {
  const fromLeft = random() < 0.5;
  const speed = (ORB.driftSpeed + (wave - 1) * ORB.driftPerWave) * (0.85 + random() * 0.3);
  return {
    x: fromLeft ? -30 : FIELD.width + 30,
    y: 130 + random() * 460,
    vx: fromLeft ? speed : -speed,
    baseY: 0,
    phase: random() * Math.PI * 2,
    radius: ORB.radius,
    brave: false,
    caught: false,
  };
}

export function stepOrbs(orbs, dt) {
  for (const o of orbs) {
    o.phase += dt * 3;
    o.x += o.vx * dt;
    o.y += Math.sin(o.phase) * 26 * dt;
  }
  return orbs.filter((o) => o.x > -60 && o.x < FIELD.width + 60);
}

/** Mark orbs near any crow as BRAVE: triple points, drawn gold instead of green. */
export function markBrave(orbs, crows) {
  for (const o of orbs) {
    o.brave = false;
    for (const c of crows) {
      const dx = o.x - c.x;
      const dy = o.y - c.y;
      if (dx * dx + dy * dy < ORB.braveRadius * ORB.braveRadius) {
        o.brave = true;
        break;
      }
    }
  }
}

/**
 * The combo chain: catching an orb adds one link (up to COMBO.max) and restarts the window;
 * the window running out breaks the chain. Returns the points the catch is worth.
 */
export function catchOrb(combo, orb) {
  const links = Math.min(combo.links + 1, COMBO.max);
  const base = orb.brave ? ORB.bravePoints : ORB.basePoints;
  return { links, points: base * links, window: COMBO.window };
}

/** The golden kite: drifts slowly across the top of the sky, worth +500 and a life. */
export function makeGolden(random) {
  return {
    x: -60,
    y: 150 + random() * 160,
    vx: GOLDEN.speed,
    phase: 0,
    radius: GOLDEN.radius,
    caught: false,
  };
}

export function stepGolden(golden, dt) {
  if (!golden) return null;
  golden.phase += dt * 4;
  golden.x += golden.vx * dt;
  golden.y += Math.sin(golden.phase) * 18 * dt;
  return golden.x < FIELD.width + 80 ? golden : null;
}
