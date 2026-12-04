// Staged scenes for screenshots: each one sets the world to a moment worth
// showing, paints it twice, and sets window.__shotReady for the screenshot
// tool. The game itself never calls these; only ?shot= does.

import { addLog } from './world.js';

/** The four staged scenes, by the name the ?shot= parameter carries. */
export function stageShot(world, kind, audio) {
  const ship = world.ship;
  if (kind === 'cover') stageCover(world);
  else if (kind === 'scan') stageScan(world);
  else if (kind === 'discovery') stageDiscovery(world);
  else if (kind === 'docked') stageDocked(world);
  else stageCover(world);
  audio.thrustStop();
  window.__shotReady = true;
}

/**
 * The cover: Kestrel mid-flight between Vireo and Thessaly, the scan ring
 * still expanding, the log already full of finds — ship, planets, resource
 * figure and log all in one frame.
 */
function stageCover(world) {
  const ship = world.ship;
  ship.x = 850;
  ship.y = 1200;
  ship.vx = 130;
  ship.vy = -55;
  ship.angle = -0.6;
  ship.fuel = 78;
  ship.thrusting = true;
  world.timeLeft = 142;
  world.credits = 186;
  world.worldsCharted = 3;
  world.discoveries = 1;
  world.scanPulse = { x: ship.x, y: ship.y, r: 150, max: 560 };
  world.waypoint = { x: 1080, y: 880 };
  const vireo = world.planets[0];
  const thessaly = world.planets[1];
  const karg = world.planets[2];
  vireo.scanned = true;
  thessaly.scanned = true;
  karg.scanned = true;
  addLog(world, 'Scan: Vireo — Ferrite deposit, RICH', 'scan');
  addLog(world, 'Docked: Vireo — harvesting Ferrite', 'dock');
  addLog(world, 'Harvest done: Vireo +72 cr', 'dock');
  addLog(world, 'Scan: Thessaly — Water ice, moderate', 'scan');
  addLog(world, 'Discovery: Ancient Beacon', 'discovery');
  addLog(world, 'Scan: Karg — Aurelite deposit, RICH', 'scan');
  world.anomalies[1].found = true;
}

/** The scan answering: Karg's rich Aurelite deposit, mid-pulse. */
function stageScan(world) {
  const ship = world.ship;
  ship.x = 2150;
  ship.y = 900;
  ship.vx = 40;
  ship.vy = -20;
  ship.angle = 0.5;
  ship.fuel = 64;
  world.timeLeft = 118;
  world.credits = 214;
  world.worldsCharted = 4;
  world.discoveries = 1;
  world.scanPulse = { x: ship.x, y: ship.y, r: 260, max: 560 };
  world.scanFlash = 0.3;
  const karg = world.planets[2];
  karg.scanned = true;
  world.planets[0].scanned = true;
  world.planets[1].scanned = true;
  world.planets[4].scanned = true;
  addLog(world, 'Scan: Vireo — Ferrite deposit, RICH', 'scan');
  addLog(world, 'Scan: Thessaly — Water ice, moderate', 'scan');
  addLog(world, 'Scan: Ostran — Xenocrystals, RICH', 'scan');
  addLog(world, 'Scan: Karg — Aurelite deposit, RICH', 'scan');
  addLog(world, 'Karg is the richest rock in Aurelia', 'info');
  world.anomalies[1].found = true;
}

/** A discovery landing: the derelict SS Meridian, banner up. */
function stageDiscovery(world) {
  const ship = world.ship;
  ship.x = 2760;
  ship.y = 1320;
  ship.vx = 60;
  ship.vy = 10;
  ship.angle = 0.15;
  ship.fuel = 91;
  world.timeLeft = 96;
  world.credits = 302;
  world.worldsCharted = 5;
  world.discoveries = 2;
  world.banner = 'DISCOVERY — DERELICT SS MERIDIAN';
  world.bannerTimer = 3.4;
  world.scanPulse = { x: 2920, y: 1180, r: 120, max: 560 };
  world.anomalies[0].found = true;
  world.anomalies[1].found = true;
  for (const p of world.planets) p.scanned = true;
  addLog(world, 'Scan: Mirell — Helium-3, moderate', 'scan');
  addLog(world, 'Scan: Ostran — Xenocrystals, RICH', 'scan');
  addLog(world, 'Discovery: Derelict SS Meridian', 'discovery');
  addLog(world, 'Fuel cache aboard — tanks topped to 91', 'info');
  addLog(world, 'Discovery: Ancient Beacon', 'discovery');
}

/** Docked and harvesting: Mirell paying out, credits ticking in. */
function stageDocked(world) {
  const ship = world.ship;
  const mirell = world.planets[3];
  ship.x = mirell.x;
  ship.y = mirell.y + mirell.r + 18;
  ship.vx = 0;
  ship.vy = 0;
  ship.angle = -Math.PI / 2;
  ship.fuel = 52;
  world.timeLeft = 74;
  world.credits = 348;
  world.worldsCharted = 5;
  world.discoveries = 2;
  world.docked = { kind: 'planet', ref: mirell };
  world.harvestTimer = 2.4;
  world.harvestAccrued = 0.4;
  mirell.scanned = true;
  mirell.harvested = 6;
  for (const p of world.planets) if (p.id !== 'mirell') p.scanned = true;
  world.anomalies[1].found = true;
  addLog(world, 'Scan: Mirell — Helium-3, moderate', 'scan');
  addLog(world, 'Docked: Mirell — harvesting Helium-3', 'dock');
  addLog(world, 'Harvest +9 cr — Helium-3 aboard', 'dock');
  addLog(world, 'Harvest +9 cr — Helium-3 aboard', 'dock');
  addLog(world, 'Goal: chart 5 worlds done — bank 400 cr', 'info');
}
