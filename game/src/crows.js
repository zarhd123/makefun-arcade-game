// The storm crows: black birds that cross the sky in readable patterns, plus the Storm Crow
// boss every fifth wave and the feathers it drops. A crow is {x, y, vx, vy, phase, kind, dive}.

import { CROW, FEATHER, FIELD } from './config.js';

export const KIND_CROW = 'crow';
export const KIND_BOSS = 'boss';

function crowSpeed(wave) {
  return Math.min(CROW.maxSpeed, CROW.baseSpeed + (wave - 1) * CROW.speedPerWave);
}

function diveChance(wave) {
  return Math.min(CROW.maxDiveChance, (wave - 1) * CROW.diveChancePerWave);
}

/** One crow crossing right-to-left at height y, optionally a diver. */
export function makeCrow(x, y, wave, random, dive = false) {
  const speed = crowSpeed(wave) * (0.9 + random() * 0.25);
  return {
    kind: KIND_CROW,
    x,
    y,
    vx: -speed,
    vy: 0,
    baseY: y,
    phase: random() * Math.PI * 2,
    flap: 0,
    dive,
    diveAt: 0.4 + random() * 0.9,
    diveVy: 0,
    radius: CROW.radius,
    /** True once a graze bonus was paid for this crow. */
    grazed: false,
    /** True once this crow has flown past the kite's x (for dodge scoring, unused by HUD). */
    passed: false,
  };
}

/** The Storm Crow boss: big, slow, sweeps across dropping feathers. */
export function makeBoss(wave, random) {
  return {
    kind: KIND_BOSS,
    x: FIELD.width + 120,
    y: 170 + random() * 120,
    vx: -(90 + wave * 4),
    vy: 0,
    baseY: 200,
    phase: 0,
    flap: 0,
    dive: false,
    diveAt: 0,
    diveVy: 0,
    radius: 58,
    grazed: false,
    passed: false,
    featherTimer: 0.5,
    hp: 1,
  };
}

const PATTERNS = ['line', 'vee', 'stagger', 'dive-squad'];

/**
 * Spawn one wave's crows as a readable pattern. Returns the crows; the wave director calls
 * this once per wave and the world steps them until they leave.
 */
export function spawnWavePattern(wave, random) {
  const pattern = PATTERNS[Math.floor(random() * PATTERNS.length)];
  const count = Math.min(3 + wave, 12);
  const crows = [];
  const speed = crowSpeed(wave);
  const startX = FIELD.width + 60;
  if (pattern === 'line') {
    const y = 150 + random() * 320;
    for (let i = 0; i < count; i++) {
      crows.push(makeCrow(startX + i * 110, y + (random() - 0.5) * 40, wave, random));
    }
  } else if (pattern === 'vee') {
    const cy = 200 + random() * 260;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.ceil(i / 2);
      crows.push(makeCrow(startX + row * 120, cy + side * row * 62, wave, random));
    }
  } else if (pattern === 'stagger') {
    for (let i = 0; i < count; i++) {
      crows.push(makeCrow(startX + i * 95, 130 + random() * 420, wave, random));
    }
  } else {
    // dive-squad: a line of crows that peel off into dives at the kite's height.
    const y = 140 + random() * 120;
    for (let i = 0; i < count; i++) {
      const dive = random() < diveChance(wave) + 0.25;
      crows.push(makeCrow(startX + i * 130, y, wave, random, dive));
    }
  }
  // Keep the pattern honest about its speed: every crow crosses at the wave's pace.
  for (const c of crows) c.vx = -speed * (0.9 + random() * 0.25);
  return { crows, pattern };
}

/** Move every crow one step; divers peel down toward the kite's height once they commit. */
export function stepCrows(crows, kite, dt, time) {
  for (const c of crows) {
    c.flap += dt * 14;
    c.phase += dt * 2;
    c.x += c.vx * dt;
    if (c.kind === KIND_BOSS) {
      c.y = c.baseY + Math.sin(time * 0.9) * 70;
      c.featherTimer -= dt;
    } else if (c.dive) {
      c.diveAt -= dt;
      if (c.diveAt <= 0 && c.diveVy === 0) {
        // Dive toward where the kite is now: readable, dodgeable, and clearly telegraphed
        // by the crow's steeper angle.
        c.diveVy = (kite.y > c.y ? 1 : -1) * (170 + Math.abs(kite.y - c.y) * 0.55);
      }
      if (c.diveVy !== 0) c.y += c.diveVy * dt;
      else c.y = c.baseY + Math.sin(c.phase) * 26;
    } else {
      c.y = c.baseY + Math.sin(c.phase) * 26;
    }
  }
  return crows.filter((c) => c.x > -140 && c.y > -80 && c.y < FIELD.height + 80);
}

/** Feathers dropped by the boss: slow, swaying hazards that drift down. */
export function makeFeather(x, y, random) {
  return { x, y, vy: FEATHER.fallSpeed * (0.85 + random() * 0.3), phase: random() * Math.PI * 2, radius: FEATHER.radius };
}

export function stepFeathers(feathers, dt) {
  for (const f of feathers) {
    f.phase += dt * 3;
    f.y += f.vy * dt;
    f.x += Math.sin(f.phase) * FEATHER.sway * dt;
  }
  return feathers.filter((f) => f.y < FIELD.height + 30);
}
