// Logic checks for Kite Storm, run in node: `node playtest.mjs`.
// No browser needed — the world (kite, crows, orbs, waves, combo) is pure JS.
// Each check prints PASS or FAIL and the process exits non-zero on any failure.
import { createRandom } from './game/src/random.js';
import { createWorld, EVENT_CATCH, EVENT_GOLDEN, EVENT_GRAZE, EVENT_HIT, EVENT_OVER } from './game/src/world.js';
import { STEP } from './game/src/config.js';

let passed = 0;
let failed = 0;
function check(name, condition) {
  if (condition) {
    passed += 1;
    console.log(`PASS ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name}`);
  }
}

function idle() {
  return { pointer: null, keys: { x: 0, y: 0 }, dash: false };
}

function freshWorld(seed = 7) {
  const world = createWorld(createRandom(seed));
  world.reset();
  return world;
}

function stepMany(world, seconds, steer = idle()) {
  const steps = Math.round(seconds / STEP);
  let events = 0;
  for (let i = 0; i < steps; i += 1) events |= world.step(STEP, steer);
  return events;
}

// 1. A fixed seed grows the same sky twice.
{
  const a = freshWorld();
  const b = freshWorld();
  check(
    'seed 7 is deterministic',
    a.state.crows.length === b.state.crows.length
      && a.state.crows[0].x === b.state.crows[0].x
      && a.state.crows[0].y === b.state.crows[0].y,
  );
}

// 2. Movement: holding D for one second flies right.
{
  const world = freshWorld();
  const x0 = world.state.kite.x;
  stepMany(world, 1, { pointer: null, keys: { x: 1, y: 0 }, dash: false });
  check('kite moves right with D', world.state.kite.x - x0 > 150);
}

// 3. Catching an orb scores points and counts the catch.
{
  const world = freshWorld();
  const s = world.state;
  s.crows = [];
  const orb = { x: s.kite.x, y: s.kite.y, vx: 0, baseY: 0, phase: 0, radius: 15, brave: false, caught: false };
  s.orbs = [orb];
  const events = world.step(STEP, idle());
  check('orb catch scores +10 and raises EVENT_CATCH', (events & EVENT_CATCH) !== 0 && s.score === 10 && s.stats.orbsCaught === 1);
}

// 4. The combo chain: two quick catches multiply the second one.
{
  const world = freshWorld();
  const s = world.state;
  s.crows = [];
  s.orbs = [{ x: s.kite.x, y: s.kite.y, vx: 0, baseY: 0, phase: 0, radius: 15, brave: false, caught: false }];
  world.step(STEP, idle());
  s.orbs = [{ x: s.kite.x, y: s.kite.y, vx: 0, baseY: 0, phase: 0, radius: 15, brave: false, caught: false }];
  world.step(STEP, idle());
  check('combo x2 pays 10 + 20 = 30', s.score === 30 && s.combo.links === 2);
}

// 5. A crow hit costs a life, breaks the combo, and flashes the reason.
{
  const world = freshWorld();
  const s = world.state;
  s.combo.links = 3;
  s.crows = [{ kind: 'crow', x: s.kite.x, y: s.kite.y, vx: -150, vy: 0, baseY: s.kite.y, phase: 0, flap: 0, dive: false, diveAt: 0, diveVy: 0, radius: 20, grazed: true, passed: false }];
  const events = world.step(STEP, idle());
  check('crow hit loses 1 life, breaks combo, EVENT_HIT', (events & EVENT_HIT) !== 0 && s.lives === 2 && s.combo.links === 0 && s.hitReason === 'A CROW!');
}

// 6. A graze pays +50 without a hit.
{
  const world = freshWorld();
  const s = world.state;
  s.crows = [{ kind: 'crow', x: s.kite.x + 55, y: s.kite.y, vx: -150, vy: 0, baseY: s.kite.y, phase: 0, flap: 0, dive: false, diveAt: 0, diveVy: 0, radius: 20, grazed: false, passed: false }];
  const events = world.step(STEP, idle());
  check('graze pays +50, no life lost', (events & EVENT_GRAZE) !== 0 && s.score === 50 && s.lives === 3);
}

// 7. An orb near a crow is BRAVE and pays triple.
{
  const world = freshWorld();
  const s = world.state;
  s.crows = [{ kind: 'crow', x: s.kite.x + 100, y: s.kite.y, vx: -150, vy: 0, baseY: s.kite.y, phase: 0, flap: 0, dive: false, diveAt: 0, diveVy: 0, radius: 20, grazed: true, passed: false }];
  s.orbs = [{ x: s.kite.x, y: s.kite.y, vx: 0, baseY: 0, phase: 0, radius: 15, brave: false, caught: false }];
  world.step(STEP, idle());
  check('brave orb pays 30 and counts brave', s.score === 30 && s.stats.braveCaught === 1);
}

// 8. The golden kite pays +500 and a life.
{
  const world = freshWorld();
  const s = world.state;
  s.crows = [];
  s.golden = { x: s.kite.x, y: s.kite.y, vx: 95, phase: 0, radius: 24, caught: false };
  const events = world.step(STEP, idle());
  check('golden kite pays +500 and +1 life', (events & EVENT_GOLDEN) !== 0 && s.score === 500 && s.lives === 4);
}

// 9. Waves advance: after 30 seconds of play the wave has moved on.
{
  const world = freshWorld();
  stepMany(world, 30);
  check('wave advances past wave 1 in 30s', world.state.wave >= 2);
}

// 10. The last life ends the game.
{
  const world = freshWorld();
  const s = world.state;
  s.lives = 1;
  s.crows = [{ kind: 'crow', x: s.kite.x, y: s.kite.y, vx: -150, vy: 0, baseY: s.kite.y, phase: 0, flap: 0, dive: false, diveAt: 0, diveVy: 0, radius: 20, grazed: true, passed: false }];
  const events = world.step(STEP, idle());
  check('last hit ends the game (EVENT_OVER)', (events & EVENT_OVER) !== 0 && s.over === true && s.lives === 0);
}

// 11. The kite cannot leave the sky.
{
  const world = freshWorld();
  stepMany(world, 3, { pointer: null, keys: { x: -1, y: -1 }, dash: false });
  const k = world.state.kite;
  check('kite stays inside the sky', k.x >= 28 && k.y >= 96 && k.y <= 640);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
