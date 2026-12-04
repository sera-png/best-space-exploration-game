// The world: the ship, the planets, the station, the anomalies, the log.
// One fixed-step update moves everything; the renderer only paints it.

import {
  ANOMALIES, DISCOVERY_BONUS, DOCK, GOAL, LOG_MAX_ENTRIES, MISSION_SECONDS,
  PLANETS, RESOURCES, RICH_MULTIPLIER, SCAN, SHIP, SHIP_START, STATION, SUN,
  WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { createRandom, hashString } from './random.js';

/** The mission clock, as minutes and seconds, for the HUD and the log. */
export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A fresh mission: ship beside Vireo, full tanks, an empty log. */
export function createWorld(seed) {
  const random = createRandom(seed);
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: random.range(0, WORLD_WIDTH),
      y: random.range(0, WORLD_HEIGHT),
      r: random.range(0.5, 1.8),
      twinkle: random.range(0, Math.PI * 2),
    });
  }
  const nebulae = [];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: random.range(0, WORLD_WIDTH),
      y: random.range(0, WORLD_HEIGHT),
      r: random.range(260, 520),
      hue: random.pick([215, 265, 300, 190]),
    });
  }
  return {
    seed,
    stars,
    nebulae,
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    ship: {
      x: SHIP_START.x,
      y: SHIP_START.y,
      vx: 0,
      vy: 0,
      angle: SHIP_START.angle,
      fuel: SHIP.fuelMax,
      thrusting: false,
    },
    planets: PLANETS.map((p) => ({
      ...p,
      scanned: false,
      harvested: 0,
      depleted: false,
      craters: cratersFor(p),
    })),
    station: { ...STATION },
    anomalies: ANOMALIES.map((a) => ({ ...a, found: false })),
    particles: [],
    scanPulse: null,
    scanCooldown: 0,
    scanFlash: 0,
    docked: null,
    dockCooldown: 0,
    harvestTimer: 0,
    harvestAccrued: 0,
    refuelAccrued: 0,
    credits: 0,
    discoveries: 0,
    worldsCharted: 0,
    waypoint: null,
    banner: null,
    bannerTimer: 0,
    log: [],
    over: false,
    overReason: '',
    muted: false,
  };
}

/** Each planet's craters and bands, placed once from its own seed. */
function cratersFor(planet) {
  const random = createRandom(hashString(planet.id) ^ planet.seed);
  const marks = [];
  const count = planet.detail === 'bands' ? 0 : 7;
  for (let i = 0; i < count; i++) {
    const a = random.range(0, Math.PI * 2);
    const d = random.range(0, planet.r * 0.55);
    marks.push({
      x: Math.cos(a) * d,
      y: Math.sin(a) * d,
      r: random.range(planet.r * 0.08, planet.r * 0.2),
    });
  }
  return marks;
}

/** The mission's score: credits banked plus a bonus per discovery. */
export function missionScore(world) {
  return world.credits + world.discoveries * DISCOVERY_BONUS;
}

/** Whether the survey's goal is met: worlds charted and credits banked. */
export function goalMet(world) {
  return world.worldsCharted >= GOAL.worldsToChart && world.credits >= GOAL.creditsToBank;
}

/** Appends a line to the ship's log, newest last, oldest scrolled away. */
export function addLog(world, text, kind) {
  world.log.push({ t: formatClock(world.timeLeft), text, kind: kind || 'info' });
  if (world.log.length > LOG_MAX_ENTRIES) world.log.splice(0, world.log.length - LOG_MAX_ENTRIES);
}

/** A short banner across the top of the view, for discoveries that land. */
function showBanner(world, text, seconds) {
  world.banner = text;
  world.bannerTimer = seconds || 3.2;
}

/** Distance between two points, the one helper every check leans on. */
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A planet's harvest value per unit, rich deposits paying half again. */
function unitValue(planet) {
  const base = RESOURCES[planet.resource].value;
  return planet.rich ? Math.round(base * RICH_MULTIPLIER) : base;
}

/**
 * The scan: it costs fuel, needs its cooldown, and answers everything in
 * range — planets give up their deposit, anomalies give up their secret.
 * Returns true when a scan actually went out.
 */
export function tryScan(world, audio) {
  if (world.over || world.docked || world.scanCooldown > 0) return false;
  if (world.ship.fuel < SHIP.scanCost) {
    addLog(world, 'Scan failed — fuel too low', 'warn');
    return false;
  }
  world.ship.fuel -= SHIP.scanCost;
  world.scanCooldown = SCAN.cooldownSeconds;
  world.scanPulse = { x: world.ship.x, y: world.ship.y, r: 24, max: SCAN.radius };
  world.scanFlash = 0.35;
  audio.scanPing();
  let answered = 0;

  for (const planet of world.planets) {
    if (dist(world.ship.x, world.ship.y, planet.x, planet.y) > SCAN.radius + planet.r) continue;
    answered++;
    if (!planet.scanned) {
      planet.scanned = true;
      world.worldsCharted++;
      const res = RESOURCES[planet.resource];
      addLog(world, `Scan: ${planet.name} — ${res.label}, ${planet.rich ? 'RICH' : 'moderate'}`, 'scan');
      if (world.worldsCharted === GOAL.worldsToChart) {
        showBanner(world, `CHARTED ${GOAL.worldsToChart} WORLDS — now bank ${GOAL.creditsToBank} cr`, 4);
      }
    } else {
      addLog(world, `Scan: ${planet.name} already charted`, 'info');
    }
  }

  for (const anomaly of world.anomalies) {
    if (anomaly.found) continue;
    if (dist(world.ship.x, world.ship.y, anomaly.x, anomaly.y) > SCAN.radius) continue;
    answered++;
    anomaly.found = true;
    world.discoveries++;
    applyAnomalyBonus(world, anomaly);
    addLog(world, `Discovery: ${anomaly.name} — ${anomaly.text}`, 'discovery');
    showBanner(world, `DISCOVERY — ${anomaly.name.toUpperCase()}`, 3.6);
    audio.discoveryChime();
  }

  if (answered === 0) addLog(world, 'Scan: nothing in range — fly closer', 'info');
  return true;
}

/** What an anomaly pays when the scan finds it. */
function applyAnomalyBonus(world, anomaly) {
  if (anomaly.bonus.fuel) {
    world.ship.fuel = Math.min(SHIP.fuelMax, world.ship.fuel + anomaly.bonus.fuel);
  }
  if (anomaly.bonus.credits) {
    world.credits += anomaly.bonus.credits;
  }
  if (anomaly.bonus.reveal) {
    for (const planet of world.planets) {
      if (!planet.scanned) {
        planet.scanned = true;
        world.worldsCharted++;
      }
    }
    addLog(world, 'Beacon chart: all six deposits now known', 'scan');
  }
}

/** Docking needs a slow approach; a fast one bounces off with a warning. */
function tryDock(world, audio) {
  if (world.dockCooldown > 0) return;
  const ship = world.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  for (const planet of world.planets) {
    const d = dist(ship.x, ship.y, planet.x, planet.y);
    if (d < planet.r + 26 && speed < DOCK.approachSpeed) {
      if (planet.depleted) {
        addLog(world, `${planet.name} is mined out — nothing left to take`, 'warn');
        return;
      }
      world.docked = { kind: 'planet', ref: planet };
      world.harvestTimer = 0;
      world.harvestAccrued = 0;
      ship.vx = 0;
      ship.vy = 0;
      audio.dockClunk();
      addLog(world, `Docked: ${planet.name} — harvesting ${RESOURCES[planet.resource].label}`, 'dock');
      return;
    }
  }
  const station = world.station;
  if (dist(ship.x, ship.y, station.x, station.y) < station.r + 26 && speed < DOCK.approachSpeed) {
    world.docked = { kind: 'station', ref: station };
    world.refuelAccrued = 0;
    ship.vx = 0;
    ship.vy = 0;
    audio.dockClunk();
    addLog(world, 'Docked at Haven Ring — refuelling', 'dock');
  }
}

/** While docked, the harvest ticks credits in, or the station sells fuel. */
function updateDocked(world, dt, audio) {
  const dock = world.docked;
  if (!dock) return;
  if (dock.kind === 'planet') {
    const planet = dock.ref;
    world.harvestTimer += dt;
    world.harvestAccrued += DOCK.harvestUnitsPerSecond * dt;
    if (world.harvestAccrued >= 1) {
      const units = Math.floor(world.harvestAccrued);
      world.harvestAccrued -= units;
      const value = unitValue(planet) * units;
      world.credits += value;
      planet.harvested += units;
      audio.harvestTick();
      if (planet.harvested >= 12) {
        planet.depleted = true;
        addLog(world, `${planet.name} deposit exhausted (${planet.harvested} units)`, 'warn');
        undock(world, 'Deposit exhausted — departing');
        return;
      }
    }
    if (world.harvestTimer >= DOCK.harvestSeconds) {
      undock(world, `Harvest done: ${planet.name} +${unitValue(planet) * Math.floor(DOCK.harvestSeconds * DOCK.harvestUnitsPerSecond)} cr`);
    }
  } else {
    const ship = world.ship;
    const room = SHIP.fuelMax - ship.fuel;
    const rate = DOCK.stationRefuelPerSecond;
    const amount = Math.min(room, rate * dt);
    const cost = amount * DOCK.stationPricePerUnit;
    if (amount <= 0.01 || world.credits < cost) {
      if (amount <= 0.01) addLog(world, 'Tanks full — departing Haven Ring', 'info');
      else addLog(world, 'Not enough credits to refuel — departing', 'warn');
      undock(world, '');
      return;
    }
    ship.fuel += amount;
    world.credits -= cost;
    world.refuelAccrued += amount;
  }
}

/** Leaves a dock with a gentle push away from what was docked to. */
function undock(world, message) {
  const dock = world.docked;
  if (!dock) return;
  const ship = world.ship;
  const dx = ship.x - dock.ref.x;
  const dy = ship.y - dock.ref.y;
  const d = Math.hypot(dx, dy) || 1;
  ship.vx = (dx / d) * 40;
  ship.vy = (dy / d) * 40;
  world.docked = null;
  world.dockCooldown = 1.5;
  if (message) addLog(world, message, 'dock');
}

/** Exhaust puffs behind the ship while it thrusts. */
function spawnExhaust(world) {
  const ship = world.ship;
  const back = ship.angle + Math.PI;
  world.particles.push({
    x: ship.x + Math.cos(back) * 16,
    y: ship.y + Math.sin(back) * 16,
    vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 30,
    vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 30,
    life: 0.5,
    max: 0.5,
    size: 3,
    color: '#ffb347',
  });
}

/**
 * One fixed step of the mission: steering, drift, fuel, the clock, docking,
 * harvests, scans and the particles that sell the motion.
 */
export function updateWorld(world, input, dt, audio) {
  if (world.over) return;
  const ship = world.ship;
  world.elapsed += dt;
  world.timeLeft -= dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    endMission(world, audio, 'Cycle over — the survey window closed');
    return;
  }
  if (world.scanCooldown > 0) world.scanCooldown -= dt;
  if (world.dockCooldown > 0) world.dockCooldown -= dt;
  if (world.scanFlash > 0) world.scanFlash -= dt;
  if (world.bannerTimer > 0) world.bannerTimer -= dt;

  // The scan pulse keeps expanding until it fades.
  if (world.scanPulse) {
    world.scanPulse.r += 900 * dt;
    if (world.scanPulse.r >= world.scanPulse.max) world.scanPulse = null;
  }

  // Particles age and die.
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }

  // A mouse click sets a nav waypoint on the map; a second click clears it.
  // The click is spent here, so one frame's steps never read it twice.
  if (input.mouse.clickedAt) {
    const target = input.mouse.clickedAt;
    if (world.waypoint && dist(world.waypoint.x, world.waypoint.y, target.x, target.y) < 24) {
      world.waypoint = null;
    } else {
      world.waypoint = { x: target.x, y: target.y };
    }
    input.mouse.clickedAt = null;
  }

  if (world.docked) {
    updateDocked(world, dt, audio);
    if (input.pressed('scan')) tryScan(world, audio);
    return;
  }

  // Steering: turn, thrust, brake — each with its own fuel cost.
  if (input.held('left')) ship.angle -= 3.4 * dt;
  if (input.held('right')) ship.angle += 3.4 * dt;
  ship.thrusting = false;
  if (input.held('thrust') && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustBurnPerSecond * dt);
    ship.thrusting = true;
    spawnExhaust(world);
    audio.thrustStart();
  } else {
    audio.thrustStop();
  }
  if (input.held('brake') && ship.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const cut = Math.min(speed, 300 * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
      ship.fuel = Math.max(0, ship.fuel - SHIP.brakeBurnPerSecond * dt);
    }
  }

  // Drift: the ship keeps what thrust gave it, eased by a whisper of drag.
  // Out of fuel the drag bites harder, so an adrift ship stops, not orbits.
  const dragRate = ship.fuel <= 0 ? 0.6 : SHIP.drag;
  const dragFactor = Math.max(0, 1 - dragRate * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(20, Math.min(WORLD_WIDTH - 20, ship.x));
  ship.y = Math.max(20, Math.min(WORLD_HEIGHT - 20, ship.y));

  // A scan answers; a slow brush with a world docks to it.
  if (input.pressed('scan')) tryScan(world, audio);
  tryDock(world, audio);

  // Out of fuel and adrift: the mission ends where the ship stops.
  if (ship.fuel <= 0 && speed < 5 && !world.docked) {
    endMission(world, audio, 'Out of fuel — Kestrel drifts dark');
  }
}

/** Closes the mission, logs the final tally and silences the engine. */
function endMission(world, audio, reason) {
  world.over = true;
  world.overReason = reason;
  audio.thrustStop();
  audio.missionEnd();
  addLog(world, `${reason}. Final: ${world.credits} cr, ${world.worldsCharted} worlds, ${world.discoveries} discoveries`, 'warn');
}
