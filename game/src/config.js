// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
// Kite Storm: steer a diamond kite over a dusk Jakarta skyline, catch wind orbs, dodge crows.

export const FIELD = { width: 1280, height: 720, hudHeight: 84, floorY: 668 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const KITE = {
  x: 320,
  y: 360,
  radius: 26,
  /** How fast the kite chases the pointer, and how fast keys push it. */
  follow: 9.5,
  keySpeed: 620,
  dashSpeed: 980,
  dashTime: 0.22,
  dashCooldown: 1.1,
  invulnerable: 2.2,
  minY: 96,
  maxY: 640,
};

export const LIVES = 3;
export const MAX_LIVES = 5;

/** A wind orb: base points, multiplied by the combo, tripled when it is a BRAVE orb. */
export const ORB = {
  radius: 15,
  basePoints: 10,
  bravePoints: 30,
  /** Seconds between orb spawns; shrinks slightly as waves climb. */
  interval: 0.85,
  intervalPerWave: 0.03,
  minInterval: 0.45,
  driftSpeed: 120,
  driftPerWave: 9,
  /** An orb this close to a crow counts as BRAVE: worth triple, for the risk. */
  braveRadius: 130,
};

export const COMBO = {
  max: 8,
  /** Seconds to catch the next orb before the chain breaks. */
  window: 4,
};

/** A crow that crosses the sky. Speeds grow with the wave; dives start at wave 2. */
export const CROW = {
  radius: 20,
  baseSpeed: 135,
  speedPerWave: 12,
  maxSpeed: 330,
  diveChancePerWave: 0.06,
  maxDiveChance: 0.5,
  /** Passing this close without a hit pays a GRAZE bonus. */
  grazeRadius: 52,
  grazePoints: 50,
};

/** The golden kite: a rare bonus that drifts across and pays +500 and a life. */
export const GOLDEN = {
  radius: 24,
  points: 500,
  /** Seconds between golden-kite visits. */
  interval: 26,
  speed: 95,
};

export const FEATHER = {
  radius: 10,
  fallSpeed: 130,
  sway: 46,
};

/** Seconds of play per wave before the next wave's banner, and the boss cadence. */
export const WAVE = { seconds: 26, bossEvery: 5 };

export const PALETTE = {
  skyTop: '#1b1440',
  skyMid: '#4a2560',
  skyLow: '#c65b39',
  horizon: '#f2a65a',
  stars: '#fff7d6',
  moon: '#ffe9b0',
  skylineFar: '#2c2145',
  skylineNear: '#1d1533',
  window: '#ffd97a',
  cloud: '#6b4a7d',
  kite: '#ff6b5e',
  kiteTrim: '#ffd166',
  kiteTail: '#2ec4b6',
  orb: '#7ef0c1',
  orbCore: '#eafff3',
  brave: '#ffb703',
  crow: '#14101c',
  crowEye: '#ff3b30',
  golden: '#ffd166',
  text: '#fff6e8',
  muted: '#d8c3e8',
  panel: 'rgba(24, 16, 48, 0.72)',
  danger: '#ff5964',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'kite-storm.best';
