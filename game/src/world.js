// The world: everything the game simulates — the kite, the crows, the orbs, the waves, the
// combo, the score — stepped in fixed 1/60 s ticks. The renderer only paints this state; the
// loop only reads its events. Nothing here touches the DOM.

import { COMBO, CROW, FIELD, GOLDEN, KITE, LIVES, MAX_LIVES, ORB } from './config.js';
import { createKite, resetKite, stepKite } from './kite.js';
import { makeCrow, makeFeather, stepCrows, stepFeathers } from './crows.js';
import { catchOrb, makeGolden, makeOrb, markBrave, stepGolden, stepOrbs } from './orbs.js';
import { createWaveDirector, startWave, stepWaveDirector } from './waves.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WAVE = 4;
export const EVENT_CATCH = 8;
export const EVENT_GRAZE = 16;
export const EVENT_GOLDEN = 32;

export function createWorld(random) {
  const state = {
    score: 0,
    lives: LIVES,
    wave: 1,
    time: 0,
    kite: createKite(),
    crows: [],
    orbs: [],
    feathers: [],
    golden: null,
    goldenTimer: 14,
    orbTimer: 0.4,
    combo: { links: 0, timer: 0 },
    particles: [],
    floaters: [],
    /** Screen shake, in pixels, decaying each step. */
    shake: 0,
    /** Seconds left of the red hit flash, and why the last hit happened. */
    hitFlash: 0,
    hitReason: '',
    stats: { orbsCaught: 0, grazes: 0, braveCaught: 0, goldenCaught: 0 },
    director: createWaveDirector(),
    over: false,
  };
  return {
    state,
    random,
    reset() {
      state.score = 0;
      state.lives = LIVES;
      state.wave = 1;
      state.time = 0;
      state.crows = [];
      state.orbs = [];
      state.feathers = [];
      state.golden = null;
      state.goldenTimer = 14;
      state.orbTimer = 0.4;
      state.combo.links = 0;
      state.combo.timer = 0;
      state.particles = [];
      state.floaters = [];
      state.shake = 0;
      state.hitFlash = 0;
      state.hitReason = '';
      state.stats = { orbsCaught: 0, grazes: 0, braveCaught: 0, goldenCaught: 0 };
      state.director = createWaveDirector();
      state.over = false;
      resetKite(state.kite);
      startWave(state.director, state, random);
    },
    /**
     * Advance one tick. `steer` is {pointer, keys, dash} from input; in attract mode the
     * kite flies itself and only the scenery moves. Returns an EVENT_* bitmask.
     */
    step(dt, steer, attract) {
      let events = EVENT_NONE;
      state.time += dt;
      const kite = state.kite;

      if (attract) {
        // Title-screen scenery: the kite drifts on its own, orbs and a few crows float by.
        kite.sway += dt * 6;
        kite.x = 420 + Math.sin(state.time * 0.5) * 130;
        kite.y = 330 + Math.sin(state.time * 0.9) * 70;
        state.orbTimer -= dt;
        if (state.orbTimer <= 0) {
          state.orbTimer = 1.1;
          state.orbs.push(makeOrb(random, 1));
        }
        if (state.crows.length < 3 && random() < dt * 0.4) {
          state.crows.push(makeCrow(FIELD.width + 60, 160 + random() * 360, 1, random));
        }
        state.orbs = stepOrbs(state.orbs, dt);
        state.crows = stepCrows(state.crows, kite, dt, state.time);
        updateParticles(state, dt);
        return events;
      }

      // --- the kite ---
      stepKite(kite, steer, dt);

      // --- waves and spawning ---
      if (stepWaveDirector(state.director, state, random, dt)) events |= EVENT_WAVE;
      state.orbTimer -= dt;
      if (state.orbTimer <= 0) {
        const interval = Math.max(ORB.interval - (state.wave - 1) * ORB.intervalPerWave, 0.45);
        state.orbTimer = interval * (0.8 + random() * 0.4);
        state.orbs.push(makeOrb(random, state.wave));
      }
      state.goldenTimer -= dt;
      if (state.goldenTimer <= 0 && !state.golden) {
        state.goldenTimer = GOLDEN.interval;
        state.golden = makeGolden(random);
      }

      // --- movement ---
      state.crows = stepCrows(state.crows, kite, dt, state.time);
      state.feathers = stepFeathers(state.feathers, dt);
      state.orbs = stepOrbs(state.orbs, dt);
      state.golden = stepGolden(state.golden, dt);
      markBrave(state.orbs, state.crows);
      // The boss drops a feather every so often.
      for (const c of state.crows) {
        if (c.kind === 'boss' && c.featherTimer <= 0) {
          c.featherTimer = 0.9;
          state.feathers.push(makeFeather(c.x, c.y + 40, random));
        }
      }

      // --- combo clock ---
      if (state.combo.timer > 0) {
        state.combo.timer -= dt;
        if (state.combo.timer <= 0) state.combo.links = 0;
      }

      // --- collisions: orbs ---
      for (const orb of state.orbs) {
        if (orb.caught) continue;
        const dx = orb.x - kite.x;
        const dy = orb.y - kite.y;
        const r = orb.radius + KITE.radius - 6;
        if (dx * dx + dy * dy < r * r) {
          orb.caught = true;
          const result = catchOrb(state.combo, orb);
          state.combo.links = result.links;
          state.combo.timer = result.window;
          state.score += result.points;
          state.stats.orbsCaught += 1;
          if (orb.brave) state.stats.braveCaught += 1;
          burst(state, orb.x, orb.y, orb.brave ? '#ffb703' : '#7ef0c1', 14);
          addFloater(state, orb.x, orb.y - 24, `+${result.points}${orb.brave ? ' BRAVE!' : ''}`, orb.brave ? '#ffb703' : '#7ef0c1');
          events |= EVENT_CATCH;
        }
      }
      state.orbs = state.orbs.filter((o) => !o.caught);

      // --- collisions: the golden kite ---
      if (state.golden) {
        const g = state.golden;
        const dx = g.x - kite.x;
        const dy = g.y - kite.y;
        const r = g.radius + KITE.radius - 4;
        if (dx * dx + dy * dy < r * r) {
          state.golden = null;
          state.score += GOLDEN.points;
          state.lives = Math.min(MAX_LIVES, state.lives + 1);
          state.stats.goldenCaught += 1;
          burst(state, g.x, g.y, '#ffd166', 26);
          addFloater(state, g.x, g.y - 30, `+${GOLDEN.points} GOLDEN KITE! +1 LIFE`, '#ffd166');
          events |= EVENT_GOLDEN;
        }
      }

      // --- collisions: crows and feathers (only when the kite can be hurt) ---
      if (kite.invulnerable <= 0) {
        for (const c of state.crows) {
          const dx = c.x - kite.x;
          const dy = c.y - kite.y;
          const r = c.radius + KITE.radius - 14;
          if (dx * dx + dy * dy < r * r) {
            return hit(state, c.kind === 'boss' ? 'THE STORM CROW!' : 'A CROW!');
          }
          // A graze: a crow that flashed past close without touching pays +50.
          const gr = CROW.grazeRadius + KITE.radius;
          if (!c.grazed && dx * dx + dy * dy < gr * gr) {
            c.grazed = true;
            state.score += CROW.grazePoints;
            state.stats.grazes += 1;
            addFloater(state, kite.x, kite.y - 40, `GRAZE +${CROW.grazePoints}`, '#8ecae6');
            events |= EVENT_GRAZE;
          }
        }
        for (const f of state.feathers) {
          const dx = f.x - kite.x;
          const dy = f.y - kite.y;
          const r = f.radius + KITE.radius - 12;
          if (dx * dx + dy * dy < r * r) {
            return hit(state, 'A FALLING FEATHER!');
          }
        }
      }

      updateParticles(state, dt);
      state.shake = Math.max(0, state.shake - dt * 26);
      state.hitFlash = Math.max(0, state.hitFlash - dt);
      return events;
    },
  };
}

/** A hit: lose a life, break the combo, flash and shake; no lives left ends the game. */
function hit(state, reason) {
  state.lives -= 1;
  state.combo.links = 0;
  state.combo.timer = 0;
  state.kite.invulnerable = KITE.invulnerable;
  state.shake = 14;
  state.hitFlash = 0.55;
  state.hitReason = reason;
  burst(state, state.kite.x, state.kite.y, '#ff5964', 22);
  addFloater(state, state.kite.x, state.kite.y - 44, `HIT BY ${reason}`, '#ff5964');
  if (state.lives <= 0) {
    state.over = true;
    return EVENT_HIT | EVENT_OVER;
  }
  return EVENT_HIT;
}

function burst(state, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 220;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      life: 0.5 + Math.random() * 0.35,
      maxLife: 0.85,
      color,
      size: 2 + Math.random() * 4,
    });
  }
}

function addFloater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 1.1 });
  if (state.floaters.length > 8) state.floaters.shift();
}

function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) {
    f.life -= dt;
    f.y -= 34 * dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
}
