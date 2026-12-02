// Live browser play-test for Kite Storm, run in node: `node browser-playtest.mjs`.
// Opens the real game in headless Chrome over CDP, plays it with real keyboard and mouse
// input, and checks the whole loop: title -> play -> score rises -> pause -> game over
// (forced) -> instant restart with R. Fails loudly on any page error or failed check.
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const CHROME = process.env.CHROME
  ?? join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const root = join(here, 'game');
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  if (!file.startsWith(root) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

const chrome = spawn(CHROME, [
  '--headless', '--disable-gpu', '--no-sandbox',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--hide-scrollbars', '--window-size=1280,720',
  '--remote-debugging-port=9334', 'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });
chrome.stderr.on('data', () => {});

let passed = 0;
let failed = 0;
function check(name, condition, extra = '') {
  if (condition) {
    passed += 1;
    console.log(`PASS ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name} ${extra}`);
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForDebugger() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch('http://127.0.0.1:9334/json/version');
      if (res.ok) return await res.json();
    } catch { /* not up yet */ }
    await sleep(500);
  }
  throw new Error('chrome did not open its debugger port');
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map();
    ws.addEventListener('open', () => resolve({
      send(method, params) {
        return new Promise((res, rej) => {
          const mid = ++id;
          pending.set(mid, { res, rej });
          ws.send(JSON.stringify({ id: mid, method, params: params ?? {} }));
        });
      },
      close() { ws.close(); },
    }));
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      }
    });
    ws.addEventListener('error', reject);
  });
}

let code = 0;
try {
  await waitForDebugger();
  const tabRes = await fetch(`http://127.0.0.1:9334/json/new?${encodeURIComponent(`http://127.0.0.1:${port}/index.html?seed=7`)}`, { method: 'PUT' });
  const tab = await tabRes.json();
  const cdp = await connect(tab.webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const evalJs = async (expression) => {
    const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`evaluate failed: ${JSON.stringify(r.exceptionDetails)}`);
    return r.result.value;
  };
  const state = async () => evalJs('window.__gameState()');
  const key = async (type, codeKey, keyName) => {
    await cdp.send('Input.dispatchKeyEvent', { type, code: codeKey, key: keyName ?? codeKey });
  };
  const pressKey = async (codeKey, keyName) => {
    await key('keyDown', codeKey, keyName);
    await key('keyUp', codeKey, keyName);
  };
  const mouse = async (x, y) => {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  };

  await sleep(1500);
  const s0 = await state();
  check('title screen shows on load', s0.screen === 'title', JSON.stringify(s0));

  // Start with Space, then steer with the mouse in a smooth sweep for 12 seconds,
  // the way a real player moves — gliding, not teleporting.
  await pressKey('Space', ' ');
  await sleep(400);
  const s1 = await state();
  check('Space starts the game', s1.screen === 'play', JSON.stringify(s1));
  const sweep = [[300, 250], [700, 200], [1000, 300], [900, 500], [500, 450], [350, 300], [800, 350], [640, 250]];
  let px = 320;
  let py = 360;
  for (let i = 0; i < 120; i++) {
    const [tx, ty] = sweep[Math.floor(i / 15) % sweep.length];
    px += (tx - px) * 0.12;
    py += (ty - py) * 0.12;
    await mouse(Math.round(px), Math.round(py));
    await sleep(100);
  }
  const s2 = await state();
  check('score rises while steering with the mouse', s2.score > 0 && s2.orbsCaught > 0, JSON.stringify(s2));
  check('still alive after 10s of mouse play', s2.screen === 'play' && s2.lives >= 1, JSON.stringify(s2));

  // Keyboard steering works too: hold D for a second and the kite moves right.
  const xBefore = await evalJs('window.__world.state.kite.x');
  await key('keyDown', 'KeyD', 'd');
  await sleep(1000);
  await key('keyUp', 'KeyD', 'd');
  const xAfter = await evalJs('window.__world.state.kite.x');
  check('arrow-key steering moves the kite right', xAfter - xBefore > 100, `${xBefore} -> ${xAfter}`);

  // Pause and resume with P.
  await pressKey('KeyP', 'p');
  await sleep(300);
  check('P pauses the game', (await state()).screen === 'paused');
  await pressKey('KeyP', 'p');
  await sleep(300);
  check('P resumes the game', (await state()).screen === 'play');

  // Force a game over: one life left, a crow placed on the kite, no invulnerability.
  await evalJs(`(() => {
    const w = window.__world.state;
    w.lives = 1;
    w.kite.invulnerable = 0;
    w.crows.push({ kind: 'crow', x: w.kite.x, y: w.kite.y, vx: 0, vy: 0, baseY: w.kite.y, phase: 0, flap: 0, dive: false, diveAt: 0, diveVy: 0, radius: 20, grazed: true, passed: false });
  })()`);
  await sleep(600);
  const s3 = await state();
  check('forced hit ends the game with final score kept', s3.screen === 'over' && s3.over === true && s3.score > 0, JSON.stringify(s3));

  // Instant restart with R.
  await pressKey('KeyR', 'r');
  await sleep(400);
  const s4 = await state();
  check('R restarts instantly with a fresh score', s4.screen === 'play' && s4.score === 0 && s4.lives === 3, JSON.stringify(s4));

  // No page errors through the whole session.
  const errors = await evalJs('(window.__pageErrors || []).join(" | ")');
  check('no page errors during the session', errors === '', errors);

  // No network requests: the game loads only local files.
  const requests = await evalJs(`performance.getEntriesByType('resource').map(r => r.name).filter(n => !n.startsWith('http://127.0.0.1')).join(', ')`);
  check('no non-local requests', requests === '', requests);
  cdp.close();
} catch (err) {
  failed += 1;
  console.log(`FAIL browser play-test crashed: ${err.message}`);
  code = 1;
} finally {
  chrome.kill();
  server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(code || (failed === 0 ? 0 : 1));
