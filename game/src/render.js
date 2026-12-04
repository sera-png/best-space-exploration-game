// The renderer: one canvas, painted every frame. The world is drawn in world
// coordinates through the camera; the HUD, log and minimap are drawn in
// screen coordinates on top, so a screenshot always shows the whole game.

import { GOAL, PALETTE, RESOURCES, SCAN, SUN, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { formatClock, goalMet, missionScore } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const VIEW_W = 1280;
const VIEW_H = 800;
const LOG_X = 960;
const LOG_W = 304;

/** Pre-renders nothing; every frame is painted from the world as it stands. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function cameraFor(world) {
    const x = Math.max(VIEW_W / 2, Math.min(WORLD_WIDTH - VIEW_W / 2, world.ship.x));
    const y = Math.max(VIEW_H / 2, Math.min(WORLD_HEIGHT - VIEW_H / 2, world.ship.y));
    return { x: x - VIEW_W / 2, y: y - VIEW_H / 2 };
  }

  function drawStarfield(world, cam, time) {
    ctx.fillStyle = '#04060d';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    for (const n of world.nebulae) {
      const nx = n.x - cam.x;
      const ny = n.y - cam.y;
      if (nx < -n.r || nx > VIEW_W + n.r || ny < -n.r || ny > VIEW_H + n.r) continue;
      const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.r);
      g.addColorStop(0, `hsla(${n.hue}, 70%, 32%, 0.20)`);
      g.addColorStop(1, 'hsla(220, 70%, 20%, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(nx - n.r, ny - n.r, n.r * 2, n.r * 2);
    }
    for (const s of world.stars) {
      const sx = s.x - cam.x;
      const sy = s.y - cam.y;
      if (sx < 0 || sx > VIEW_W || sy < 0 || sy > VIEW_H) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#cfe4ff';
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSun(world, cam, time) {
    const sx = SUN.x - cam.x;
    const sy = SUN.y - cam.y;
    const pulse = 1 + 0.02 * Math.sin(time * 0.8);
    const glow = ctx.createRadialGradient(sx, sy, SUN.r * 0.4, sx, sy, SUN.r * 2.1 * pulse);
    glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
    glow.addColorStop(0.5, 'rgba(255, 150, 60, 0.16)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - SUN.r * 2.2, sy - SUN.r * 2.2, SUN.r * 4.4, SUN.r * 4.4);
    const body = ctx.createRadialGradient(sx - 30, sy - 30, 10, sx, sy, SUN.r);
    body.addColorStop(0, '#fff3c4');
    body.addColorStop(0.6, '#ffc44d');
    body.addColorStop(1, '#ff7a1a');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(sx, sy, SUN.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AURELIA', sx, sy + SUN.r + 22);
  }

  function drawPlanet(world, planet, cam) {
    const px = planet.x - cam.x;
    const py = planet.y - cam.y;
    if (px < -planet.r - 140 || px > VIEW_W + planet.r + 140 || py < -planet.r - 140 || py > VIEW_H + planet.r + 140) return;

    // A soft atmosphere ring, then the body with its own shading.
    const glow = ctx.createRadialGradient(px, py, planet.r * 0.8, px, py, planet.r * 1.35);
    glow.addColorStop(0, planet.color + '44');
    glow.addColorStop(1, planet.color + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py, planet.r * 1.35, 0, Math.PI * 2);
    ctx.fill();

    const body = ctx.createRadialGradient(px - planet.r * 0.35, py - planet.r * 0.35, planet.r * 0.1, px, py, planet.r);
    body.addColorStop(0, lighten(planet.color));
    body.addColorStop(0.55, planet.color);
    body.addColorStop(1, darken(planet.color));
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(px, py, planet.r, 0, Math.PI * 2);
    ctx.fill();

    if (planet.detail === 'bands') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, planet.r, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 7;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.ellipse(px, py + i * planet.r * 0.34, planet.r * 1.05, planet.r * 0.22, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      // Mirell's ring, tilted.
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-0.35);
      ctx.strokeStyle = 'rgba(220, 200, 255, 0.5)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(0, 0, planet.r * 1.55, planet.r * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (planet.detail === 'caps') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(px, py - planet.r * 0.82, planet.r * 0.42, planet.r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(px, py + planet.r * 0.82, planet.r * 0.36, planet.r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (planet.detail === 'lava') {
      ctx.strokeStyle = 'rgba(255, 220, 120, 0.8)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px - planet.r * 0.5, py + planet.r * 0.1);
      ctx.quadraticCurveTo(px, py - planet.r * 0.4, px + planet.r * 0.55, py + planet.r * 0.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px - planet.r * 0.4, py + planet.r * 0.5);
      ctx.quadraticCurveTo(px + planet.r * 0.1, py + planet.r * 0.1, px + planet.r * 0.5, py + planet.r * 0.55);
      ctx.stroke();
    } else if (planet.detail === 'crystals') {
      ctx.fillStyle = 'rgba(190, 255, 210, 0.75)';
      for (let i = 0; i < 4; i++) {
        const a = -0.6 + i * 0.55;
        const bx = px + Math.cos(a) * planet.r * 0.5;
        const by = py + Math.sin(a) * planet.r * 0.5;
        ctx.beginPath();
        ctx.moveTo(bx, by - 12);
        ctx.lineTo(bx + 6, by + 6);
        ctx.lineTo(bx - 6, by + 6);
        ctx.closePath();
        ctx.fill();
      }
    } else if (planet.detail === 'ocean') {
      ctx.fillStyle = 'rgba(20, 90, 160, 0.55)';
      ctx.beginPath();
      ctx.ellipse(px - planet.r * 0.25, py + planet.r * 0.15, planet.r * 0.5, planet.r * 0.3, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(px + planet.r * 0.3, py - planet.r * 0.3, planet.r * 0.35, planet.r * 0.22, -0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const c of planet.craters) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.arc(px + c.x, py + c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Name, and — once scanned — what it yields and whether it is mined out.
    // Near the top of the screen the labels go below the planet instead,
    // so they never hide under the HUD bar.
    const labelsBelow = py - planet.r - 26 < 64;
    const nameY = labelsBelow ? py + planet.r + 22 : py - planet.r - 26;
    const noteY = labelsBelow ? py + planet.r + 38 : py - planet.r - 10;
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(planet.name.toUpperCase(), px, nameY);
    ctx.font = '12px system-ui, sans-serif';
    if (planet.scanned) {
      const res = RESOURCES[planet.resource];
      ctx.fillStyle = res.color;
      const note = planet.depleted ? 'MINED OUT' : `${res.label} · ${planet.rich ? 'RICH' : 'moderate'} · ${unitValue(planet)} cr/unit`;
      ctx.fillText(note, px, noteY);
    } else {
      ctx.fillStyle = PALETTE.dim;
      ctx.fillText('Uncharted — scan to reveal', px, noteY);
    }

    // The docking ring: green when slow enough to dock, amber when too fast.
    const ship = world.ship;
    const d = Math.hypot(ship.x - planet.x, ship.y - planet.y);
    if (d < planet.r + 130 && !world.docked) {
      const speed = Math.hypot(ship.vx, ship.vy);
      ctx.strokeStyle = speed < 75 ? PALETTE.good : PALETTE.warn;
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, planet.r + 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (speed < 75 && !planet.depleted) {
        ctx.fillStyle = PALETTE.good;
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.fillText('DOCKING…', px, py + planet.r + 44);
      }
    }
  }

  function unitValue(planet) {
    const base = RESOURCES[planet.resource].value;
    return planet.rich ? Math.round(base * 1.5) : base;
  }

  function drawStation(world, cam, time) {
    const s = world.station;
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(time * 0.25);
    ctx.strokeStyle = '#9fd8ef';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, s.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#5a8fb5';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, s.r * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * s.r * 0.55, Math.sin(a) * s.r * 0.55);
      ctx.lineTo(Math.cos(a) * s.r, Math.sin(a) * s.r);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HAVEN RING', sx, sy - s.r - 24);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Refuel — 0.2 cr / unit', sx, sy - s.r - 8);
  }

  function drawAnomaly(world, anomaly, cam, time) {
    const ax = anomaly.x - cam.x;
    const ay = anomaly.y - cam.y;
    if (anomaly.found) {
      // A surveyed anomaly stays on the map as a dimmed wreck or marker.
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = '#7a8ba0';
      ctx.fillStyle = '#7a8ba0';
      ctx.lineWidth = 2;
      if (anomaly.kind === 'derelict') {
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(0.5);
        ctx.strokeRect(-18, -5, 36, 10);
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(26, -6);
        ctx.lineTo(26, 6);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      } else if (anomaly.kind === 'beacon') {
        ctx.beginPath();
        ctx.moveTo(ax, ay - 10);
        ctx.lineTo(ax + 8, ay);
        ctx.lineTo(ax, ay + 10);
        ctx.lineTo(ax - 8, ay);
        ctx.closePath();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(ax, ay, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ax - 8, ay + 6);
        ctx.lineTo(ax - 22, ay + 14);
        ctx.stroke();
      }
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${anomaly.name} — surveyed`, ax, ay - anomaly.r - 14);
      ctx.globalAlpha = 1;
      return;
    }
    const blink = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.strokeStyle = `rgba(255, 209, 102, ${0.4 + 0.5 * blink})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(ax, ay, anomaly.r + 12 + blink * 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', ax, ay + 6);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('ANOMALY', ax, ay - anomaly.r - 16);
  }

  function drawShip(world, cam, time) {
    const ship = world.ship;
    const sx = ship.x - cam.x;
    const sy = ship.y - cam.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    // Engine flame, flickering while thrusting.
    if (ship.thrusting) {
      const flick = 14 + Math.random() * 10;
      const flame = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
      flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
      flame.addColorStop(1, 'rgba(255, 110, 40, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-12 - flick, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
    }
    // Kestrel's silhouette: a swept dart with twin pods, white on dark sky.
    ctx.fillStyle = '#eef4ff';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-5, -4);
    ctx.lineTo(-14, -4);
    ctx.lineTo(-14, 4);
    ctx.lineTo(-5, 4);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#59b7ff';
    ctx.beginPath();
    ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Drift is visible: a faint velocity vector off the nose.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 30) {
      ctx.strokeStyle = 'rgba(140, 200, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (ship.vx / speed) * 34, sy + (ship.vy / speed) * 34);
      ctx.stroke();
    }
  }

  function drawParticles(world, cam) {
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - cam.x, p.y - cam.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawScanPulse(world, cam) {
    if (!world.scanPulse) return;
    const p = world.scanPulse;
    const progress = p.r / p.max;
    ctx.strokeStyle = `rgba(127, 212, 255, ${0.9 * (1 - progress)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(127, 212, 255, ${0.35 * (1 - progress)})`;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, p.r * 0.96, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawWaypoint(world, cam, time) {
    if (!world.waypoint) return;
    const wx = world.waypoint.x - cam.x;
    const wy = world.waypoint.y - cam.y;
    const pulse = 6 + 2 * Math.sin(time * 4);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wx, wy, 10 + pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - 16, wy);
    ctx.lineTo(wx + 16, wy);
    ctx.moveTo(wx, wy - 16);
    ctx.lineTo(wx, wy + 16);
    ctx.stroke();
    // A dotted route from the ship to the waypoint.
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
    ctx.setLineDash([3, 9]);
    ctx.beginPath();
    ctx.moveTo(world.ship.x - cam.x, world.ship.y - cam.y);
    ctx.lineTo(wx, wy);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawHud(world) {
    // Top bar: credits, fuel, time, discoveries, objective.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, VIEW_W, 54);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 54.5);
    ctx.lineTo(VIEW_W, 54.5);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('AURELIA DRIFT', 16, 28);

    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`Credits ${world.credits} cr`, 300, 28);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`Score ${missionScore(world)}`, 470, 29);

    // Fuel gauge.
    const fx = 600;
    ctx.fillStyle = PALETTE.dim;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('FUEL', fx, 20);
    ctx.fillStyle = '#12263d';
    ctx.fillRect(fx, 30, 150, 12);
    const fuelFrac = world.ship.fuel / 100;
    ctx.fillStyle = fuelFrac > 0.3 ? '#59b7ff' : PALETTE.bad;
    ctx.fillRect(fx, 30, 150 * fuelFrac, 12);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(fx + 0.5, 30.5, 150, 12);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`${Math.round(world.ship.fuel)}`, fx + 158, 36);

    // Mission clock.
    ctx.fillStyle = world.timeLeft < 30 ? PALETTE.bad : PALETTE.text;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`TIME ${formatClock(world.timeLeft)}`, 800, 28);

    ctx.fillStyle = PALETTE.text;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`Worlds ${world.worldsCharted}/${GOAL.worldsToChart} · Discoveries ${world.discoveries}`, 920, 28);

    // Objective line under the bar, top-left, so the goal is always in view.
    ctx.fillStyle = goalMet(world) ? PALETTE.good : PALETTE.dim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const goalText = goalMet(world)
      ? '★ GOAL MET — finish the cycle in profit'
      : `Goal: chart ${GOAL.worldsToChart} worlds, bank ${GOAL.creditsToBank} cr`;
    ctx.fillText(goalText, 16, 70);
    ctx.textBaseline = 'alphabetic';
  }

  function drawLog(world) {
    const panelH = 24 + world.log.length * 20 + 12;
    const y0 = 64;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(LOG_X, y0, LOG_W, Math.max(panelH, 60));
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(LOG_X + 0.5, y0 + 0.5, LOG_W, Math.max(panelH, 60));
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('SHIP LOG', LOG_X + 12, y0 + 20);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('what was found', LOG_X + 88, y0 + 20);
    let y = y0 + 42;
    ctx.font = '12px system-ui, sans-serif';
    if (world.log.length === 0) {
      ctx.fillStyle = PALETTE.dim;
      ctx.fillText('No entries yet — scan a world (E).', LOG_X + 12, y);
    }
    for (const entry of world.log) {
      ctx.fillStyle = entry.kind === 'discovery' ? PALETTE.accent : entry.kind === 'warn' ? PALETTE.warn : entry.kind === 'scan' ? '#7fd4ff' : PALETTE.text;
      ctx.fillText(`[${entry.t}]`, LOG_X + 12, y);
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(wrapLog(entry.text, 40), LOG_X + 58, y);
      y += 20;
    }
  }

  /** Long log lines are cut at a word boundary, never mid-word. */
  function wrapLog(text, maxChars) {
    if (text.length <= maxChars) return text;
    const cut = text.lastIndexOf(' ', maxChars - 1);
    return (cut > 12 ? text.slice(0, cut) : text.slice(0, maxChars - 1)) + '…';
  }

  function drawMinimap(world) {
    const mw = 200;
    const mh = 150;
    const mx = 16;
    const my = VIEW_H - mh - 16;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(mx + 0.5, my + 0.5, mw, mh);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('SYSTEM MAP', mx + 8, my + 15);
    const sx = mw / WORLD_WIDTH;
    const sy = mh / WORLD_HEIGHT;
    // The sun.
    ctx.fillStyle = '#ffc44d';
    ctx.beginPath();
    ctx.arc(mx + SUN.x * sx, my + SUN.y * sy, 5, 0, Math.PI * 2);
    ctx.fill();
    for (const planet of world.planets) {
      ctx.fillStyle = planet.scanned ? planet.color : '#5a7a99';
      ctx.beginPath();
      ctx.arc(mx + planet.x * sx, my + planet.y * sy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const anomaly of world.anomalies) {
      if (anomaly.found) continue;
      ctx.fillStyle = PALETTE.accent;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('?', mx + anomaly.x * sx - 3, my + anomaly.y * sy + 4);
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx + world.ship.x * sx, my + world.ship.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(mx + world.ship.x * sx, my + world.ship.y * sy, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawControlsHint(world) {
    const dock = world.docked;
    let hint;
    if (dock && dock.kind === 'planet') {
      hint = `Harvesting ${dock.ref.name}… ${Math.max(0, 4 - world.harvestTimer).toFixed(1)}s — sit tight`;
    } else if (dock) {
      hint = 'Refuelling at Haven Ring…';
    } else {
      hint = 'W/↑ thrust · A/D steer · S brake · E scan · click map to set waypoint · P pause';
    }
    ctx.fillStyle = 'rgba(8, 16, 32, 0.7)';
    const w = ctx.measureText(hint).width + 24;
    ctx.fillRect(240, VIEW_H - 34, w, 24);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(hint, 252, VIEW_H - 17);
  }

  function drawBanner(world) {
    if (!world.banner || world.bannerTimer <= 0) return;
    const alpha = Math.min(1, world.bannerTimer);
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 22px system-ui, sans-serif';
    const w = ctx.measureText(world.banner).width + 48;
    ctx.fillStyle = 'rgba(8, 16, 32, 0.85)';
    ctx.fillRect((VIEW_W - w) / 2, 76, w, 44);
    ctx.strokeStyle = PALETTE.accent;
    ctx.strokeRect((VIEW_W - w) / 2 + 0.5, 76.5, w, 44);
    ctx.fillStyle = PALETTE.accent;
    ctx.textAlign = 'center';
    ctx.fillText(world.banner, VIEW_W / 2, 105);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  function drawScanFlash(world) {
    if (world.scanFlash <= 0) return;
    ctx.fillStyle = `rgba(127, 212, 255, ${world.scanFlash * 0.25})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  function drawTitle(world) {
    ctx.fillStyle = 'rgba(4, 6, 13, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('AURELIA DRIFT', VIEW_W / 2, 240);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Chart the Aurelia system in one 4-minute cycle.', VIEW_W / 2, 286);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Fly the survey ship Kestrel. Scan worlds to reveal their deposits,', VIEW_W / 2, 340);
    ctx.fillText('dock slow to harvest them, and chase the anomalies — before the fuel', VIEW_W / 2, 364);
    ctx.fillText('or the clock runs out. Chart 5 worlds and bank 400 cr to make the run.', VIEW_W / 2, 388);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('W / ↑ thrust    A / D steer    S brake    E scan    click map: waypoint    P pause', VIEW_W / 2, 448);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press ENTER to launch', VIEW_W / 2, 520);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4, 6, 13, 0.66)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, 380);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText('Press P to resume · R to restart the mission', VIEW_W / 2, 420);
    ctx.textAlign = 'left';
  }

  function drawGameOver(world) {
    ctx.fillStyle = 'rgba(4, 6, 13, 0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = goalMet(world) ? PALETTE.good : PALETTE.accent;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(goalMet(world) ? 'SURVEY COMPLETE' : 'MISSION OVER', VIEW_W / 2, 260);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(world.overReason, VIEW_W / 2, 306);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(`Credits banked: ${world.credits} cr   ·   Worlds charted: ${world.worldsCharted}/6   ·   Discoveries: ${world.discoveries}`, VIEW_W / 2, 356);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(`Final score: ${missionScore(world)}`, VIEW_W / 2, 404);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Press R to fly again', VIEW_W / 2, 460);
    ctx.textAlign = 'left';
  }

  /** Paints one frame: the world, then the interface that reads as the game. */
  function draw(world, screen, time) {
    const cam = cameraFor(world);
    drawStarfield(world, cam, time);
    drawSun(world, cam, time);
    for (const planet of world.planets) drawPlanet(world, planet, cam);
    drawStation(world, cam, time);
    for (const anomaly of world.anomalies) drawAnomaly(world, anomaly, cam, time);
    drawParticles(world, cam);
    drawWaypoint(world, cam, time);
    drawShip(world, cam, time);
    drawScanPulse(world, cam);
    drawScanFlash(world);
    drawHud(world);
    drawLog(world);
    drawMinimap(world);
    drawControlsHint(world);
    drawBanner(world);
    if (screen === SCREEN_TITLE) drawTitle(world);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawGameOver(world);
  }

  return { draw, cameraFor };
}

/** Lightens a hex colour toward white, for a planet's sunlit side. */
function lighten(hex) {
  const [r, g, b] = hexRgb(hex);
  return `rgb(${Math.min(255, r + 70)}, ${Math.min(255, g + 70)}, ${Math.min(255, b + 70)})`;
}

/** Darkens a hex colour toward black, for a planet's night side. */
function darken(hex) {
  const [r, g, b] = hexRgb(hex);
  return `rgb(${Math.floor(r * 0.55)}, ${Math.floor(g * 0.55)}, ${Math.floor(b * 0.55)})`;
}

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
