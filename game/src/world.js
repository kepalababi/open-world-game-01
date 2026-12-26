// The vale itself: landmarks, roads, people and everything gatherable.
// All placement is seeded, so the world is identical on every load.

import { WORLD_W, WORLD_H, makeRng, biomeAt, dist } from './logic.js';

export const VILLAGE = { x: 2400, y: 1950, name: 'Lanternford' };

export const LANDMARKS = [
  { id: 'village', name: 'Lanternford', x: 2400, y: 1950, icon: '⌂' },
  { id: 'shrine-pine', name: 'Pinehollow Shrine', x: 980, y: 640, icon: '✦' },
  { id: 'shrine-dune', name: 'Amber Dune Shrine', x: 760, y: 3020, icon: '✦' },
  { id: 'shrine-frost', name: 'Frostspire Shrine', x: 4080, y: 560, icon: '✦' },
  { id: 'shrine-lake', name: 'Mirror Lake Shrine', x: 3560, y: 2520, icon: '✦' },
  { id: 'tower', name: 'Old Watchtower', x: 1750, y: 1150, icon: '♜' },
  { id: 'ruin', name: 'Sunken Ruin', x: 3100, y: 1150, icon: '♟' },
  { id: 'falls', name: 'Twin Falls', x: 3350, y: 1650, icon: '≈' },
  { id: 'camp', name: "Trapper's Camp", x: 1450, y: 2450, icon: '△' },
];

export const SHRINES = LANDMARKS.filter((l) => l.id.startsWith('shrine-'))
  .map((l) => ({ ...l, lit: false }));

// The Lantern Road: a loop through every shrine, drawn as a worn dirt track
// and shown on the map as the route to follow.
export const ROAD = [
  [2400, 1950], [1900, 1500], [1400, 1050], [980, 640],           // to Pinehollow
  [1100, 1400], [950, 2250], [760, 3020],                          // down to the dunes
  [1500, 3200], [2400, 3150], [3200, 2900], [3560, 2520],          // east to the lake
  [3900, 1750], [4080, 560],                                       // north to Frostspire
  [3400, 900], [2900, 1400], [2400, 1950],                         // home to Lanternford
];

export const NPCS = [
  { id: 'elder', name: 'Elder Maren', role: 'Keeper of the Lantern Road', x: 2400, y: 1880, color: '#e8b34b', home: 'village' },
  { id: 'bram', name: 'Bram', role: 'Smith — wants 5 ember shards', x: 2280, y: 2020, color: '#c96f4a', home: 'village' },
  { id: 'sella', name: 'Sella', role: 'Fisher — wants 3 lake fish', x: 3380, y: 2280, color: '#5aa7c9', home: 'lake' },
  { id: 'wren', name: 'Wren', role: 'Healer — wants 4 moonherbs', x: 1450, y: 2380, color: '#7fc97f', home: 'camp' },
  { id: 'pip', name: 'Pip', role: 'Stablehand — mind the horse', x: 2540, y: 2060, color: '#c9a0dc', home: 'village' },
];

export const HOUSES = [
  { x: 2240, y: 1860, w: 150, h: 110, roof: '#8a4a3a', label: 'Smithy' },
  { x: 2460, y: 1800, w: 170, h: 120, roof: '#5a6e8a', label: "Elder's Hall" },
  { x: 2320, y: 2080, w: 130, h: 100, roof: '#7a5a8a', label: 'Inn' },
  { x: 2560, y: 1980, w: 140, h: 95, roof: '#8a7a3a', label: 'Stable' },
  { x: 2140, y: 2000, w: 110, h: 90, roof: '#4a7a6a', label: 'Bakery' },
  { x: 1420, y: 2520, w: 100, h: 80, roof: '#6a5a4a', label: "Wren's Hut" },
  { x: 3300, y: 2200, w: 110, h: 85, roof: '#4a6a8a', label: "Sella's Dock House" },
];

const rng = makeRng(20261224);

function scatter(count, accept) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 40) {
    const x = 90 + rng() * (WORLD_W - 180);
    const y = 90 + rng() * (WORLD_H - 180);
    if (dist(x, y, VILLAGE.x, VILLAGE.y) < 330) continue;
    if (!accept(x, y, biomeAt(x, y).id)) continue;
    out.push({ x, y, s: 0.75 + rng() * 0.6, seed: rng() });
  }
  return out;
}

export const TREES = [
  ...scatter(340, (x, y, b) => b === 'forest'),
  ...scatter(130, (x, y, b) => b === 'meadow'),
  ...scatter(60, (x, y, b) => b === 'snow'),
  ...scatter(46, (x, y, b) => b === 'desert'), // cacti, drawn differently
];
export const ROCKS = scatter(150, (x, y, b) => b !== 'lake');
export const FLOWERS = scatter(420, (x, y, b) => b === 'meadow' || b === 'forest');
export const TUFTS = scatter(500, (x, y, b) => b !== 'lake' && b !== 'snow');

// Gatherable nodes: chop wood, mine stone/ore, pick herbs and ember shards,
// fish at the shore. Each respawns after a while so the vale never runs dry.
export const NODES = [
  ...scatter(70, (x, y, b) => b === 'forest' || b === 'meadow').map((p) => ({ ...p, kind: 'wood', amount: 3 })),
  ...scatter(46, (x, y, b) => b === 'snow' || b === 'desert').map((p) => ({ ...p, kind: 'stone', amount: 3 })),
  ...scatter(22, (x, y, b) => b === 'snow').map((p) => ({ ...p, kind: 'ore', amount: 2 })),
  ...scatter(34, (x, y, b) => b === 'meadow' || b === 'forest').map((p) => ({ ...p, kind: 'herb', amount: 2 })),
  ...scatter(26, (x, y, b) => b === 'desert' || b === 'snow').map((p) => ({ ...p, kind: 'shard', amount: 1 })),
];

export const FISH_SPOTS = [];
for (let i = 0; i < 9; i++) {
  const a = (i / 9) * Math.PI * 2 + 0.4;
  FISH_SPOTS.push({ x: 3450 + Math.cos(a) * 560, y: 2350 + Math.sin(a) * 560, kind: 'fish', amount: 99, s: 1, seed: rng() });
}

export const CHESTS = [
  { x: 1750, y: 1220, coins: 40, label: 'Watchtower chest', opened: false },
  { x: 3100, y: 1220, coins: 65, label: 'Sunken Ruin chest', opened: false },
  { x: 4200, y: 1150, coins: 55, label: 'Frostspire chest', opened: false },
  { x: 620, y: 3350, coins: 55, label: 'Dune chest', opened: false },
  { x: 1150, y: 420, coins: 45, label: 'Pinehollow chest', opened: false },
];

export const WOLF_DENS = [
  { x: 1250, y: 950 }, { x: 3050, y: 950 }, { x: 1050, y: 2750 },
  { x: 3950, y: 1350 }, { x: 2050, y: 2900 }, { x: 2850, y: 600 },
];

// Solid circles the player (and horse) cannot walk through.
export const SOLIDS = [
  ...HOUSES.map((h) => ({ x: h.x + h.w / 2, y: h.y + h.h / 2, r: Math.max(h.w, h.h) * 0.42 })),
  ...TREES.slice(0, 400).map((t) => ({ x: t.x, y: t.y, r: 16 * t.s })),
  { x: 1750, y: 1150, r: 70 }, // watchtower
  { x: 3100, y: 1150, r: 80 }, // ruin
];

export function inLake(x, y) { return dist(x, y, 3450, 2350) < 545; }
