// Pure rules for Emberfall Vale: no DOM, no canvas, so the same code the
// browser runs can be exercised headlessly by the logic tests.

export const WORLD_W = 4800;
export const WORLD_H = 3600;
export const DAY_LENGTH = 240; // seconds for a full day-night cycle

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function lerp(a, b, t) { return a + (b - a) * t; }

// Deterministic PRNG (mulberry32) so the vale is the same for every player
// and every screenshot.
export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Five biomes laid out as overlapping regions; the first match wins, so the
// lake and the peaks carve into the meadow instead of sitting on top of it.
export const BIOMES = [
  { id: 'lake',   name: 'Mirror Lake',    x: 3450, y: 2350, r: 620 },
  { id: 'snow',   name: 'Frostspire Peaks', x: 3950, y: 620, r: 900 },
  { id: 'desert', name: 'Amber Dunes',    x: 800,  y: 2950, r: 980 },
  { id: 'forest', name: 'Pinehollow Wood', x: 1050, y: 750, r: 1050 },
  { id: 'meadow', name: 'Emberfall Meadow', x: 2400, y: 1800, r: 99999 },
];

export function biomeAt(x, y) {
  for (const b of BIOMES) {
    if (dist(x, y, b.x, b.y) < b.r) return b;
  }
  return BIOMES[BIOMES.length - 1];
}

// t in [0,1): 0 = dawn, 0.5 = dusk. Returns a darkness factor 0..1 and a
// human label for the HUD clock.
export function dayPhase(t) {
  const sun = Math.sin(t * Math.PI * 2); // peaks at midday
  const darkness = clamp(0.72 - sun * 0.85, 0, 0.72);
  let label = 'Night';
  if (t > 0.02 && t < 0.14) label = 'Dawn';
  else if (t >= 0.14 && t < 0.38) label = 'Morning';
  else if (t >= 0.38 && t < 0.55) label = 'Afternoon';
  else if (t >= 0.55 && t < 0.68) label = 'Dusk';
  const hour = Math.floor(((t + 0.25) % 1) * 24);
  const minute = Math.floor((((t + 0.25) % 1) * 24 - hour) * 60);
  return { darkness, label, clock: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}` };
}

export function newInventory() {
  return { wood: 0, stone: 0, herb: 0, shard: 0, ore: 0, fish: 0, coins: 12, potion: 1 };
}

export function addItem(inv, item, n = 1) {
  inv[item] = (inv[item] || 0) + n;
  return inv[item];
}

export function spendItem(inv, item, n = 1) {
  if ((inv[item] || 0) < n) return false;
  inv[item] -= n;
  return true;
}

// The main quest: light the four lantern shrines, then return to Elder Maren.
// Side quests hang off the same tracker so the HUD has one source of truth.
export const SHRINE_COUNT = 4;

export function newQuests() {
  return {
    main: 'meet-elder', // meet-elder -> light-shrines -> return-elder -> done
    shrinesLit: 0,
    side: {
      shards: { state: 'unstarted', have: 0, need: 5 },   // Bram the smith
      fish: { state: 'unstarted', have: 0, need: 3 },     // Sella the fisher
      herbs: { state: 'unstarted', have: 0, need: 4 },    // Wren the healer
    },
    completed: 0,
  };
}

export function lightShrine(q) {
  if (q.main !== 'light-shrines') return false;
  q.shrinesLit = Math.min(SHRINE_COUNT, q.shrinesLit + 1);
  if (q.shrinesLit >= SHRINE_COUNT) q.main = 'return-elder';
  return true;
}

export function questText(q) {
  if (q.main === 'meet-elder') return 'Speak with Elder Maren in Lanternford';
  if (q.main === 'light-shrines') return `Light the lantern shrines  ${q.shrinesLit} / ${SHRINE_COUNT}`;
  if (q.main === 'return-elder') return 'Return to Elder Maren — the road is lit!';
  return 'The Lantern Road burns bright. The vale is yours.';
}

// Wolves get bolder after dark; the horse outruns them either way.
export function wolfSpeed(darkness) { return 92 + darkness * 70; }
export function playerSpeed({ sprinting, mounted, stamina }) {
  if (mounted) return 430;
  if (sprinting && stamina > 0) return 330;
  return 215;
}

export function swingDamage() { return 34; }
export function wolfHealth() { return 68; } // two clean swings

export function healAmount() { return 45; }

// Score shown on the victory screen: shrines dominate, kindness counts too.
export function finalScore(q, inv, seconds) {
  const timeBonus = Math.max(0, 900 - Math.floor(seconds));
  return q.shrinesLit * 500 + q.completed * 250 + inv.coins * 5 + timeBonus;
}
