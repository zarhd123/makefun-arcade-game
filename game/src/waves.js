// The wave director: each wave is a banner, one crow pattern, and a trickle of extra crows
// while the wave runs. Every fifth wave the Storm Crow boss joins the pattern.

import { WAVE } from './config.js';
import { makeBoss, makeCrow, spawnWavePattern } from './crows.js';

export function createWaveDirector() {
  return {
    wave: 0,
    /** Seconds left in this wave; the next wave starts when it hits zero. */
    timeLeft: 0,
    /** Seconds until the next trickle crow spawns. */
    trickleTimer: 0,
    /** The banner text shown between waves, or null. */
    banner: null,
    bannerTime: 0,
  };
}

const WAVE_NAMES = [
  'THE FLOCK WAKENS',
  'CROWS OVER THE ROOFTOPS',
  'THE FLOCK THICKENS',
  'WIND PICKS UP',
  'THE STORM CROW COMES',
  'FEATHERS IN THE WIND',
  'THE SKY DARKENS',
  'NO MERCY AT DUSK',
  'THE FLOCK IS ENDLESS',
  'STORM SEASON',
];

export function waveName(wave) {
  return WAVE_NAMES[(wave - 1) % WAVE_NAMES.length];
}

/** Start wave N: banner, one pattern, and the boss on every fifth wave. */
export function startWave(director, state, random) {
  director.wave = state.wave;
  director.timeLeft = WAVE.seconds;
  director.trickleTimer = 5;
  director.banner = `WAVE ${state.wave} — ${waveName(state.wave)}`;
  director.bannerTime = 2.2;
  const { crows } = spawnWavePattern(state.wave, random);
  state.crows.push(...crows);
  if (state.wave % WAVE.bossEvery === 0) {
    state.crows.push(makeBoss(state.wave, random));
  }
}

/** Advance the director one step; returns true when the wave ends and the next begins. */
export function stepWaveDirector(director, state, random, dt) {
  if (director.bannerTime > 0) director.bannerTime -= dt;
  director.timeLeft -= dt;
  director.trickleTimer -= dt;
  if (director.trickleTimer <= 0) {
    director.trickleTimer = Math.max(1.4, 3.4 - state.wave * 0.16);
    // A lone trickle crow keeps the sky busy between patterns.
    const y = 130 + random() * 440;
    state.crows.push(makeCrow(1280 + 60, y, Math.max(1, state.wave - 1), random));
  }
  if (director.timeLeft <= 0) {
    state.wave += 1;
    startWave(director, state, random);
    return true;
  }
  return false;
}
