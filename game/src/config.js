// Aurelia Drift: every number that tunes the game lives here, so a balance
// change is one edit, never a hunt through the loop.

/** The charted system, in world pixels; the camera follows the ship inside it. */
export const WORLD_WIDTH = 3400;
export const WORLD_HEIGHT = 2600;

/** One mission cycle, in seconds; when it hits zero the survey ends. */
export const MISSION_SECONDS = 240;

/** Where the survey ship Kestrel starts, beside Vireo, nose pointing up. */
export const SHIP_START = { x: 780, y: 1660, angle: -Math.PI / 2 };

/** Ship handling: thrust, turn rate, drag, and what thrust costs. */
export const SHIP = {
  thrustAccel: 260,
  turnRate: 3.4,
  maxSpeed: 430,
  drag: 0.10,
  fuelMax: 100,
  thrustBurnPerSecond: 5.5,
  brakeBurnPerSecond: 2.0,
  scanCost: 2,
};

/** How close and how slow a ship must be to dock, and how a harvest runs. */
export const DOCK = {
  approachSpeed: 75,
  harvestSeconds: 4,
  harvestUnitsPerSecond: 1,
  stationRefuelPerSecond: 18,
  stationPricePerUnit: 0.2,
};

/** A scan answers everything within this radius, then needs its cooldown. */
export const SCAN = { radius: 560, cooldownSeconds: 2.5 };

/** What each world yields, per harvested unit, and how its deposit reads. */
export const RESOURCES = {
  ferrite: { label: 'Ferrite', value: 6, color: '#c98a4b' },
  water: { label: 'Water ice', value: 5, color: '#7fd4ff' },
  aurelite: { label: 'Aurelite', value: 14, color: '#ff9d5c' },
  helium: { label: 'Helium-3', value: 9, color: '#e8b7ff' },
  xeno: { label: 'Xenocrystals', value: 11, color: '#8dff9e' },
  biomass: { label: 'Biomass', value: 8, color: '#ffe066' },
};

/** Rich deposits pay half again; the scan is what tells you which is which. */
export const RICH_MULTIPLIER = 1.5;

/** The survey's goal: chart this many worlds and bank this many credits. */
export const GOAL = { worldsToChart: 5, creditsToBank: 400 };

/** Score: credits banked, plus a bonus per genuine discovery. */
export const DISCOVERY_BONUS = 50;

/**
 * The six worlds of Aurelia, each with its own resource, colour and temper.
 * `rich` is hidden until a scan answers; `seed` varies its craters and bands.
 */
export const PLANETS = [
  { id: 'vireo', name: 'Vireo', x: 620, y: 1500, r: 64, resource: 'ferrite', rich: true, seed: 11, color: '#b56a3c', detail: 'craters' },
  { id: 'thessaly', name: 'Thessaly', x: 1080, y: 880, r: 58, resource: 'water', rich: false, seed: 23, color: '#9fd8ef', detail: 'caps' },
  { id: 'karg', name: 'Karg', x: 2380, y: 680, r: 72, resource: 'aurelite', rich: true, seed: 37, color: '#e0642f', detail: 'lava' },
  { id: 'mirell', name: 'Mirell', x: 2680, y: 1780, r: 98, resource: 'helium', rich: false, seed: 41, color: '#c9a7e8', detail: 'bands' },
  { id: 'ostran', name: 'Ostran', x: 1480, y: 2120, r: 66, resource: 'xeno', rich: true, seed: 53, color: '#5fae7a', detail: 'crystals' },
  { id: 'pella', name: 'Pella', x: 880, y: 2080, r: 60, resource: 'biomass', rich: false, seed: 67, color: '#3f8fd2', detail: 'ocean' },
];

/** Haven Ring: the one place to refuel, for credits, while docked. */
export const STATION = { id: 'haven', name: 'Haven Ring', x: 1900, y: 1560, r: 44 };

/** Aurelia's sun, at the system's heart; its gravity is scenery, not a force. */
export const SUN = { x: 1700, y: 1300, r: 150 };

/**
 * The three anomalies: a derelict, a beacon and a comet. Each is found once,
 * by scanning near it, and each changes the next move — a fuel cache, a chart
 * that reveals every deposit, or a straight credit haul.
 */
export const ANOMALIES = [
  { id: 'meridian', name: 'Derelict SS Meridian', kind: 'derelict', x: 2920, y: 1180, r: 26, bonus: { fuel: 45 }, text: 'Fuel cache siphoned from her tanks' },
  { id: 'beacon', name: 'Ancient Beacon', kind: 'beacon', x: 430, y: 620, r: 22, bonus: { reveal: true }, text: 'Beacon chart reveals every deposit' },
  { id: 'ilya', name: 'Comet Ilya', kind: 'comet', x: 3050, y: 2250, r: 20, bonus: { credits: 90 }, text: 'Comet core assayed: rare volatiles aboard' },
];

/** The log panel keeps this many entries; older ones scroll away. */
export const LOG_MAX_ENTRIES = 9;

/** Colours the interface is built from, so the fiction stays one palette. */
export const PALETTE = {
  panel: 'rgba(8, 16, 32, 0.82)',
  panelEdge: '#2a4a6b',
  text: '#d7e8ff',
  dim: '#8fb0d0',
  accent: '#ffd166',
  good: '#8dff9e',
  warn: '#ff9d5c',
  bad: '#ff6b6b',
};
