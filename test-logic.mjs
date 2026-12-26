// Headless checks for Emberfall Vale's pure rules and world data.
// Run: node test-logic.mjs
import assert from 'node:assert';
import {
  WORLD_W, WORLD_H, biomeAt, dayPhase, makeRng, newInventory, addItem, spendItem,
  newQuests, lightShrine, questText, wolfSpeed, playerSpeed, swingDamage,
  wolfHealth, finalScore, SHRINE_COUNT,
} from './game/src/logic.js';
import { LANDMARKS, SHRINES, ROAD, NPCS, NODES, FISH_SPOTS, CHESTS, WOLF_DENS, inLake } from './game/src/world.js';

let passed = 0;
function check(name, fn) { fn(); passed++; console.log(`ok ${passed} - ${name}`); }

check('world is large and bounded', () => {
  assert.equal(WORLD_W, 4800); assert.equal(WORLD_H, 3600);
});
check('all five biomes resolve at their centres', () => {
  assert.equal(biomeAt(1050, 750).id, 'forest');
  assert.equal(biomeAt(800, 2950).id, 'desert');
  assert.equal(biomeAt(3950, 620).id, 'snow');
  assert.equal(biomeAt(3450, 2350).id, 'lake');
  assert.equal(biomeAt(2400, 1950).id, 'meadow');
});
check('rng is deterministic', () => {
  const a = makeRng(42), b = makeRng(42);
  for (let i = 0; i < 20; i++) assert.equal(a(), b());
});
check('day phase: midday bright, midnight dark, clock wraps', () => {
  assert.ok(dayPhase(0.25).darkness < 0.05);
  assert.ok(dayPhase(0.75).darkness > 0.6);
  assert.equal(dayPhase(0).label, 'Night');
  assert.match(dayPhase(0.3).clock, /^\d{2}:\d{2}$/);
});
check('inventory add/spend guards', () => {
  const inv = newInventory();
  addItem(inv, 'shard', 5);
  assert.equal(spendItem(inv, 'shard', 5), true);
  assert.equal(spendItem(inv, 'shard', 1), false);
  assert.equal(inv.shard, 0);
});
check('main quest: shrines only count after meeting the elder', () => {
  const q = newQuests();
  assert.equal(lightShrine(q), false);
  q.main = 'light-shrines';
  for (let i = 0; i < SHRINE_COUNT; i++) assert.equal(lightShrine(q), true);
  assert.equal(q.main, 'return-elder');
  assert.match(questText(q), /Return to Elder Maren/);
});
check('four shrines, one per outer biome, all inside the world', () => {
  assert.equal(SHRINES.length, 4);
  const biomes = new Set(SHRINES.map((s) => biomeAt(s.x, s.y).id));
  assert.deepEqual([...biomes].sort(), ['desert', 'forest', 'lake', 'snow']);
  for (const s of SHRINES) assert.ok(s.x > 0 && s.x < WORLD_W && s.y > 0 && s.y < WORLD_H);
});
check('road loop starts and ends at the village and visits every shrine', () => {
  assert.deepEqual(ROAD[0], ROAD[ROAD.length - 1]);
  for (const s of SHRINES) assert.ok(ROAD.some(([x, y]) => x === s.x && y === s.y), s.name);
});
check('landmarks include map, character route and task anchors', () => {
  assert.ok(LANDMARKS.length >= 9);
  assert.ok(NPCS.some((n) => n.id === 'elder'));
  assert.equal(NPCS.length, 5);
});
check('gatherables cover every resource kind', () => {
  const kinds = new Set([...NODES, ...FISH_SPOTS].map((n) => n.kind));
  for (const k of ['wood', 'stone', 'ore', 'herb', 'shard', 'fish']) assert.ok(kinds.has(k), k);
  assert.ok(NODES.length > 150);
});
check('fish spots ring the lake shore, chests and dens placed', () => {
  for (const f of FISH_SPOTS) assert.ok(Math.abs(Math.hypot(f.x - 3450, f.y - 2350) - 560) < 1);
  assert.equal(CHESTS.length, 5);
  assert.equal(WOLF_DENS.length, 6);
  assert.equal(inLake(3450, 2350), true);
  assert.equal(inLake(2400, 1950), false);
});
check('horse outruns wolves, wolves bolder at night, two swings kill', () => {
  assert.ok(playerSpeed({ mounted: true }) > wolfSpeed(0.72));
  assert.ok(wolfSpeed(0.72) > wolfSpeed(0));
  assert.equal(Math.ceil(wolfHealth() / swingDamage()), 2);
});
check('score rewards shrines, kindness and speed', () => {
  const q = newQuests(); q.shrinesLit = 4; q.completed = 3;
  const inv = newInventory(); inv.coins = 100;
  assert.ok(finalScore(q, inv, 300) > finalScore(q, inv, 1200));
  assert.ok(finalScore(q, inv, 300) >= 2000 + 750);
});

console.log(`\n${passed} tests passed`);
