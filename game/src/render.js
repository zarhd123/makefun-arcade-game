// All drawing: the dusk sky, the Jakarta skyline, the kite, the crows, the orbs, the HUD and
// the four screens (title, play, paused, game over). It only reads the world state and never
// changes it. Everything is drawn on one canvas, scaled to the window.

import { COMBO, FIELD, FONT, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Deterministic scenery: the same stars, clouds and buildings every run. */
function mulberry(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const stars = [];
{
  const rnd = mulberry(11);
  for (let i = 0; i < 90; i++) {
    stars.push({ x: rnd() * FIELD.width, y: rnd() * 300, r: 0.6 + rnd() * 1.6, tw: rnd() * Math.PI * 2 });
  }
}

const clouds = [];
{
  const rnd = mulberry(23);
  for (let i = 0; i < 7; i++) {
    clouds.push({ x: rnd() * FIELD.width, y: 60 + rnd() * 180, s: 0.7 + rnd() * 1.1, v: 6 + rnd() * 10 });
  }
}

const skylineFar = [];
const skylineNear = [];
{
  const rnd = mulberry(37);
  let x = -20;
  while (x < FIELD.width + 40) {
    const w = 46 + rnd() * 70;
    skylineFar.push({ x, w, h: 90 + rnd() * 150 });
    x += w + 4;
  }
  x = -30;
  while (x < FIELD.width + 60) {
    const w = 60 + rnd() * 90;
    const h = 130 + rnd() * 190;
    const windows = [];
    for (let wy = 18; wy < h - 16; wy += 26) {
      for (let wx = 10; wx < w - 12; wx += 22) {
        if (rnd() < 0.42) windows.push({ x: wx, y: wy });
      }
    }
    skylineNear.push({ x, w, h, windows });
    x += w + 8;
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform((canvas.width / FIELD.width), 0, 0, (canvas.height / FIELD.height), 0, 0);
  }
  fit();
  window.addEventListener('resize', fit);

  function drawSky(state) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.45, PALETTE.skyMid);
    g.addColorStop(0.75, PALETTE.skyLow);
    g.addColorStop(1, PALETTE.horizon);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Stars, twinkling slowly.
    for (const s of stars) {
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(state.time * 0.7 + s.tw));
      ctx.fillStyle = PALETTE.stars;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Low moon, upper right.
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath();
    ctx.arc(1085, 108, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 233, 176, 0.25)';
    ctx.beginPath();
    ctx.arc(1085, 108, 58, 0, Math.PI * 2);
    ctx.fill();

    // Drifting clouds.
    ctx.fillStyle = PALETTE.cloud;
    for (const c of clouds) {
      const cx = ((c.x + state.time * c.v) % (FIELD.width + 320)) - 160;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(cx, c.y, 90 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 55 * c.s, c.y + 8, 60 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Far skyline, then near skyline with lit windows, then the Monas-like tower.
    ctx.fillStyle = PALETTE.skylineFar;
    for (const b of skylineFar) ctx.fillRect(b.x, FIELD.floorY - b.h, b.w, b.h);
    ctx.fillStyle = PALETTE.skylineNear;
    for (const b of skylineNear) {
      ctx.fillRect(b.x, FIELD.floorY - b.h, b.w, b.h);
      ctx.fillStyle = PALETTE.window;
      for (const win of b.windows) ctx.fillRect(b.x + win.x, FIELD.floorY - b.h + win.y, 8, 11);
      ctx.fillStyle = PALETTE.skylineNear;
    }
    // The tall obelisk on the horizon, with its golden flame.
    ctx.fillStyle = PALETTE.skylineNear;
    ctx.fillRect(596, FIELD.floorY - 300, 22, 300);
    ctx.beginPath();
    ctx.moveTo(590, FIELD.floorY - 300);
    ctx.lineTo(618, FIELD.floorY - 300);
    ctx.lineTo(607, FIELD.floorY - 330);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.window;
    ctx.beginPath();
    ctx.arc(607, FIELD.floorY - 336, 9, 0, Math.PI * 2);
    ctx.fill();
    // Rooftop ground line.
    ctx.fillStyle = '#140f26';
    ctx.fillRect(0, FIELD.floorY, FIELD.width, FIELD.height - FIELD.floorY);
  }

  function drawKite(kite, golden = false) {
    const tilt = Math.max(-0.45, Math.min(0.45, kite.vx / 1400));
    ctx.save();
    ctx.translate(kite.x, kite.y);
    ctx.rotate(tilt);
    if (kite.invulnerable > 0 && Math.floor(kite.invulnerable * 12) % 2 === 0) ctx.globalAlpha = 0.35;
    // Soft glow so the kite pops against the skyline at any size.
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 64);
    glow.addColorStop(0, golden ? 'rgba(255, 209, 102, 0.30)' : 'rgba(255, 107, 94, 0.28)');
    glow.addColorStop(1, 'rgba(255, 107, 94, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 64, 0, Math.PI * 2);
    ctx.fill();
    const body = golden ? PALETTE.golden : PALETTE.kite;
    const trim = golden ? '#fff3c4' : PALETTE.kiteTrim;
    // Diamond body.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -36);
    ctx.lineTo(29, 0);
    ctx.lineTo(0, 36);
    ctx.lineTo(-29, 0);
    ctx.closePath();
    ctx.fill();
    // Spine and crossbar.
    ctx.strokeStyle = trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -36);
    ctx.lineTo(0, 36);
    ctx.moveTo(-29, 0);
    ctx.lineTo(29, 0);
    ctx.stroke();
    // Center jewel.
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    // Batik tail: three bows swaying below.
    ctx.strokeStyle = golden ? '#fff3c4' : PALETTE.kiteTail;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const sway = Math.sin(kite.sway ?? kite.phase ?? 0) * 8;
    ctx.moveTo(0, 36);
    ctx.quadraticCurveTo(sway * 0.5, 58, sway, 82);
    ctx.stroke();
    ctx.fillStyle = golden ? '#fff3c4' : PALETTE.kiteTail;
    for (let i = 0; i < 3; i++) {
      const ty = 50 + i * 16;
      const tx = Math.sin((kite.sway ?? kite.phase ?? 0) - i * 0.9) * (4 + i * 3);
      ctx.beginPath();
      ctx.moveTo(tx - 7, ty);
      ctx.lineTo(tx + 7, ty);
      ctx.lineTo(tx, ty + 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawOrb(orb) {
    const pulse = 1 + Math.sin(orb.phase * 2) * 0.12;
    const color = orb.brave ? PALETTE.brave : PALETTE.orb;
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.radius * 2.1 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.orbCore;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.radius * 0.45 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCrow(c) {
    const boss = c.kind === 'boss';
    const s = boss ? 2.4 : 1;
    const flap = Math.sin(c.flap) * 0.9;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.vx >= 0 ? -1 : 1, 1);
    // Faint halo so a black bird reads against the dark sky.
    ctx.fillStyle = 'rgba(142, 202, 230, 0.10)';
    ctx.beginPath();
    ctx.arc(0, 0, 40 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.crow;
    // Wings: two flapping arcs.
    ctx.beginPath();
    ctx.ellipse(-4 * s, -8 * s - flap * 10 * s, 20 * s, (7 + flap * 6) * s, -0.5 - flap * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-2 * s, 6 * s + flap * 6 * s, 16 * s, 6 * s, 0.4, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.beginPath();
    ctx.ellipse(0, 0, 22 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head and beak.
    ctx.beginPath();
    ctx.arc(-18 * s, -6 * s, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2a65a';
    ctx.beginPath();
    ctx.moveTo(-25 * s, -8 * s);
    ctx.lineTo(-36 * s, -4 * s);
    ctx.lineTo(-25 * s, -2 * s);
    ctx.closePath();
    ctx.fill();
    // Red eye.
    ctx.fillStyle = PALETTE.crowEye;
    ctx.beginPath();
    ctx.arc(-20 * s, -8 * s, 2.6 * s, 0, Math.PI * 2);
    ctx.fill();
    if (boss) {
      // Crest spikes on the Storm Crow.
      ctx.fillStyle = PALETTE.crowEye;
      ctx.beginPath();
      ctx.moveTo(-14 * s, -13 * s);
      ctx.lineTo(-8 * s, -24 * s);
      ctx.lineTo(-4 * s, -12 * s);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFeather(f) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(Math.sin(f.phase) * 0.7);
    ctx.fillStyle = '#241d3a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.crowEye;
    ctx.beginPath();
    ctx.arc(-8, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  /** A small kite icon, used for the lives in the HUD. */
  function drawKiteIcon(x, y, size, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = filled ? 1 : 0.25;
    ctx.fillStyle = PALETTE.kite;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.8, 0);
    ctx.lineTo(0, size);
    ctx.lineTo(-size * 0.8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawHud(state, best, muted) {
    // Top bar.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 76);
    // Lives, top-left corner, as kite icons.
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('KITES', 24, 30);
    for (let i = 0; i < 5; i++) {
      drawKiteIcon(110 + i * 30, 46, 11, i < state.lives);
    }
    // Score, top-center, big.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 50);
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('SCORE', FIELD.width / 2, 70);
    // Combo meter under the score.
    if (state.combo.links > 1) {
      const w = 150;
      const frac = state.combo.timer / COMBO.window;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(FIELD.width / 2 - w / 2, 78, w, 6);
      ctx.fillStyle = PALETTE.brave;
      ctx.fillRect(FIELD.width / 2 - w / 2, 78, w * frac, 6);
      ctx.fillStyle = PALETTE.brave;
      ctx.font = `bold 18px ${FONT}`;
      ctx.fillText(`COMBO x${state.combo.links}`, FIELD.width / 2, 104);
    }
    // Wave, top-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(`WAVE ${state.wave}`, FIELD.width - 24, 46);
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`BEST ${Math.max(best, state.score)}`, FIELD.width - 24, 70);
    // Dash + mute hints, bottom-left.
    ctx.textAlign = 'left';
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    const dashReady = state.kite.dashCooldown <= 0;
    ctx.fillText(dashReady ? 'SHIFT: DASH READY' : 'SHIFT: DASH…', 24, FIELD.height - 16);
    ctx.textAlign = 'right';
    ctx.fillText(muted ? 'M: SOUND OFF' : 'M: SOUND ON', FIELD.width - 24, FIELD.height - 16);
  }

  function drawBanner(state) {
    if (!state.director.banner || state.director.bannerTime <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.director.bannerTime);
    ctx.textAlign = 'center';
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillText(state.director.banner, FIELD.width / 2, 170);
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawTitle(state, best) {
    panel(290, 150, 700, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.brave;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('L A Y A N G - L A Y A N G', FIELD.width / 2, 205);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 84px ${FONT}`;
    ctx.fillText('KITE STORM', FIELD.width / 2, 295);
    ctx.font = `22px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Catch the wind orbs. Dodge the storm crows.', FIELD.width / 2, 335);
    ctx.fillText('Brave orbs near crows pay triple. Graze a crow for +50.', FIELD.width / 2, 365);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('MOUSE or ARROWS to fly  •  SHIFT to dash  •  P to pause', FIELD.width / 2, 415);
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = Math.floor(state.time * 2) % 2 === 0 ? PALETTE.orb : PALETTE.text;
    ctx.fillText('CLICK OR PRESS SPACE TO FLY', FIELD.width / 2, 470);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `bold 20px ${FONT}`;
      ctx.fillText(`BEST SCORE ${best}`, FIELD.width / 2, 515);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 6, 24, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, 350);
    ctx.font = `24px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P or Space to keep flying', FIELD.width / 2, 395);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(10, 6, 24, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(330, 120, 620, 470);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `bold 62px ${FONT}`;
    ctx.fillText('GAME OVER', FIELD.width / 2, 205);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `22px ${FONT}`;
    ctx.fillText(`Taken down by ${state.hitReason || 'THE STORM'}`, FIELD.width / 2, 245);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 76px ${FONT}`;
    ctx.fillText(String(state.score), FIELD.width / 2, 380);
    ctx.fillStyle = PALETTE.brave;
    ctx.font = `bold 24px ${FONT}`;
    const isBest = state.score >= best && state.score > 0;
    ctx.fillText(isBest ? '★ NEW BEST! ★' : `BEST ${best}`, FIELD.width / 2, 425);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `21px ${FONT}`;
    ctx.fillText(`Wave ${state.wave}  •  ${state.stats.orbsCaught} orbs  •  ${state.stats.grazes} grazes  •  ${state.stats.braveCaught} brave`, FIELD.width / 2, 470);
    ctx.fillStyle = Math.floor(state.time * 2) % 2 === 0 ? PALETTE.orb : PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', FIELD.width / 2, 530);
  }

  return {
    draw(state, screen, best, muted = false) {
      ctx.save();
      if (state.shake > 0.5) {
        ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }
      drawSky(state);
      for (const orb of state.orbs) drawOrb(orb);
      if (state.golden) drawKite(state.golden, true);
      for (const c of state.crows) drawCrow(c);
      for (const f of state.feathers) drawFeather(f);
      drawKite(state.kite);
      drawParticles(state);
      ctx.restore();

      // Hit flash: a red edge that says exactly why the kite went down.
      if (state.hitFlash > 0) {
        ctx.fillStyle = `rgba(255, 60, 70, ${state.hitFlash * 0.35})`;
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      }

      if (screen === SCREEN_TITLE) {
        drawHud(state, best, muted);
        drawTitle(state, best);
      } else if (screen === SCREEN_PLAY) {
        drawHud(state, best, muted);
        drawBanner(state);
      } else if (screen === SCREEN_PAUSED) {
        drawHud(state, best, muted);
        drawPaused();
      } else if (screen === SCREEN_OVER) {
        drawHud(state, best, muted);
        drawOver(state, best);
      }
    },
  };
}
