// Emberfall Vale — The Lantern Road. Game loop, input and interactions.
// Rendering lives in render.js / ui.js, rules in logic.js, the map in world.js.

import {
  WORLD_W, WORLD_H, DAY_LENGTH, clamp, dist, biomeAt, dayPhase,
  newInventory, addItem, spendItem, newQuests, lightShrine,
  wolfSpeed, playerSpeed, swingDamage, wolfHealth, healAmount, makeRng,
} from './logic.js';
import {
  VILLAGE, NPCS, NODES, FISH_SPOTS, CHESTS, SHRINES, WOLF_DENS, SOLIDS, inLake,
} from './world.js';
import { drawWorld, VIEW_W, VIEW_H } from './render.js';
import { drawHud, drawFullMap, drawDialog, drawTitle, drawWin, drawDeath } from './ui.js';
import { ensureAudio, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const rng = makeRng(987654);

function freshGame() {
  return {
    mode: 'title', // title | play | map | win | dead
    time: 0, elapsed: 0,
    dayT: 0.18, darkness: 0, phase: dayPhase(0.18), raining: false, rainT: 70,
    biomeName: 'Lanternford',
    player: {
      x: VILLAGE.x, y: VILLAGE.y + 130, dir: 1, moving: false, mounted: false,
      hp: 100, maxHp: 100, stamina: 100, swingT: 0, hurtT: 0,
    },
    horse: { x: VILLAGE.x + 150, y: VILLAGE.y + 120, dir: -1 },
    camera: { x: 0, y: 0 },
    inv: newInventory(),
    quests: newQuests(),
    npcs: NPCS.map((n) => ({ ...n })),
    shrines: SHRINES.map((s) => ({ ...s, lit: false })),
    nodes: [...NODES, ...FISH_SPOTS].map((n) => ({ ...n, respawn: 0 })),
    chests: CHESTS.map((c) => ({ ...c, opened: false })),
    wolves: [],
    wolvesDown: 0,
    particles: [],
    dialog: null, dialogQueue: [],
    prompt: '', toast: '', toastT: 0,
    keys: new Set(),
  };
}

let g = freshGame();

function toast(text) { g.toast = text; g.toastT = 3.2; }

function burst(x, y, color, n = 16, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = speed * (0.35 + rng() * 0.85);
    g.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      r: 2.5 + rng() * 3.5, color, life: 0.7 + rng() * 0.6, maxLife: 1.3,
    });
  }
}

function spawnWolves() {
  g.wolves = WOLF_DENS.flatMap((den, i) => [0, 1].map((k) => ({
    x: den.x + (k ? 90 : -70), y: den.y + (k ? 50 : -40),
    homeX: den.x, homeY: den.y, dir: 1, hp: wolfHealth(), maxHp: wolfHealth(),
    chasing: false, biteT: 0, seed: i * 2 + k, wanderA: rng() * Math.PI * 2,
  })));
}
spawnWolves();

// ---- interactions ---------------------------------------------------------

function nearest(list, maxD, filter = () => true) {
  let best = null, bestD = maxD;
  for (const item of list) {
    if (!filter(item)) continue;
    const d = dist(g.player.x, g.player.y, item.x, item.y);
    if (d < bestD) { bestD = d; best = item; }
  }
  return best;
}

function currentTarget() {
  const npc = nearest(g.npcs, 95);
  if (npc) return { kind: 'npc', item: npc, prompt: `E — Talk to ${npc.name}` };
  const shrine = nearest(g.shrines, 110, (s) => !s.lit);
  if (shrine) {
    return g.quests.main === 'light-shrines'
      ? { kind: 'shrine', item: shrine, prompt: `E — Light the ${shrine.name}` }
      : { kind: 'shrine-locked', item: shrine, prompt: `${shrine.name} — speak with Elder Maren first` };
  }
  const chest = nearest(g.chests, 80, (c) => !c.opened);
  if (chest) return { kind: 'chest', item: chest, prompt: `E — Open the ${chest.label}` };
  const node = nearest(g.nodes, 82, (n) => n.amount > 0);
  if (node) {
    const verbs = { wood: 'Chop wood', stone: 'Mine stone', ore: 'Mine ember ore', herb: 'Pick moonherb', shard: 'Take ember shard', fish: 'Fish the lake' };
    return { kind: 'node', item: node, prompt: `E — ${verbs[node.kind]}` };
  }
  if (!g.player.mounted && dist(g.player.x, g.player.y, g.horse.x, g.horse.y) < 95) {
    return { kind: 'horse', item: g.horse, prompt: 'F — Mount your horse, Ember' };
  }
  return null;
}

function say(name, role, text) { g.dialogQueue.push({ name, role, text }); advanceDialog(); }
function advanceDialog() {
  if (!g.dialog && g.dialogQueue.length) g.dialog = g.dialogQueue.shift();
  else if (g.dialog) g.dialog = g.dialogQueue.shift() || null;
}

function talkTo(npc) {
  const q = g.quests, inv = g.inv;
  if (npc.id === 'elder') {
    if (q.main === 'meet-elder') {
      q.main = 'light-shrines';
      say(npc.name, npc.role, 'You came! The four lantern shrines have gone dark — Pinehollow, the Amber Dunes, Frostspire and Mirror Lake. Follow the gold road on your map (M), light each shrine with E, and mind the wolves after dusk. Your horse Ember waits by the stable — press F to ride.');
      sfx.quest(); toast('✦ Main quest: light the four lantern shrines');
    } else if (q.main === 'light-shrines') {
      say(npc.name, npc.role, `${q.shrinesLit} of 4 shrines burn again. The road markers on your map show the way — ride Ember between them, and carry a potion (H) for the wolves.`);
    } else if (q.main === 'return-elder') {
      q.main = 'done';
      g.mode = 'win';
      sfx.win();
      burst(g.player.x, g.player.y - 40, '#ffd94a', 60, 240);
    } else {
      say(npc.name, npc.role, 'Lanternkeeper! The vale glows because of you. Fish the lake, help Bram, Sella and Wren, or simply ride the road you saved.');
    }
  } else if (npc.id === 'bram') {
    const s = q.side.shards;
    if (s.state === 'unstarted') {
      s.state = 'active';
      say(npc.name, npc.role, 'Ember shards, friend — the orange crystals out in the dunes and the frost. Bring me 5 and I will forge you a lantern that never gutters, plus 60 coins for your trouble.');
      sfx.quest(); toast('Side quest: 5 ember shards for Bram');
    } else if (s.state === 'active' && inv.shard >= s.need) {
      spendItem(inv, 'shard', s.need); addItem(inv, 'coins', 60); addItem(inv, 'potion', 1);
      s.state = 'done'; q.completed++;
      say(npc.name, npc.role, 'Fine shards! Here — 60 coins and a potion. The forge sings again thanks to you.');
      sfx.coin(); toast('✓ Side quest complete: +60 coins, +1 potion');
    } else if (s.state === 'active') {
      say(npc.name, npc.role, `You carry ${inv.shard} of ${s.need} ember shards. The dunes south-west and Frostspire north-east are thick with them.`);
    } else say(npc.name, npc.role, 'That lantern of yours? My best work. Mind the wolves, Lanternkeeper.');
  } else if (npc.id === 'sella') {
    const s = q.side.fish;
    if (s.state === 'unstarted') {
      s.state = 'active';
      say(npc.name, npc.role, 'Mirror Lake fish are biting at the ripples along the shore. Catch me 3 — walk to a ripple and press E — and supper at the inn is on me: 45 coins.');
      sfx.quest(); toast('Side quest: 3 lake fish for Sella');
    } else if (s.state === 'active' && inv.fish >= s.need) {
      spendItem(inv, 'fish', s.need); addItem(inv, 'coins', 45);
      s.state = 'done'; q.completed++;
      say(npc.name, npc.role, 'Three beauties! 45 coins, as promised. The lake provides, eh?');
      sfx.coin(); toast('✓ Side quest complete: +45 coins');
    } else if (s.state === 'active') {
      say(npc.name, npc.role, `You have ${inv.fish} of ${s.need} fish. Look for ripples at the water's edge.`);
    } else say(npc.name, npc.role, 'Best catch of the season, that was. Come back any dawn.');
  } else if (npc.id === 'wren') {
    const s = q.side.herbs;
    if (s.state === 'unstarted') {
      s.state = 'active';
      say(npc.name, npc.role, 'Moonherbs — the pale glowing flowers in the meadow and pine wood. Gather 4 and I will brew you two potions and pay 35 coins. Wolves hate the smell, too.');
      sfx.quest(); toast('Side quest: 4 moonherbs for Wren');
    } else if (s.state === 'active' && inv.herb >= s.need) {
      spendItem(inv, 'herb', s.need); addItem(inv, 'coins', 35); addItem(inv, 'potion', 2);
      s.state = 'done'; q.completed++;
      say(npc.name, npc.role, 'Perfect leaves. Two potions and 35 coins — drink one with H when the wolves get bold.');
      sfx.coin(); toast('✓ Side quest complete: +35 coins, +2 potions');
    } else if (s.state === 'active') {
      say(npc.name, npc.role, `You carry ${inv.herb} of ${s.need} moonherbs. They glow faintly in the meadow grass.`);
    } else say(npc.name, npc.role, 'Stay whole out there. The road needs its keeper.');
  } else if (npc.id === 'pip') {
    say(npc.name, npc.role, 'Ember is saddled and impatient! Walk up to her and press F to ride — she crosses the whole vale faster than any wolf. F again to hop off. Mind the lake, she will not swim.');
  }
}

function interact() {
  if (g.dialog) { advanceDialog(); return; }
  const t = currentTarget();
  if (!t) return;
  if (t.kind === 'npc') talkTo(t.item);
  else if (t.kind === 'shrine') {
    t.item.lit = true;
    lightShrine(g.quests);
    sfx.shrine();
    burst(t.item.x, t.item.y - 80, '#ffd94a', 46, 210);
    burst(t.item.x, t.item.y - 80, '#ff9a3c', 26, 150);
    toast(g.quests.main === 'return-elder'
      ? '✦ All four shrines lit — return to Elder Maren!'
      : `✦ ${t.item.name} lit!  ${g.quests.shrinesLit} / 4`);
  } else if (t.kind === 'chest') {
    t.item.opened = true;
    addItem(g.inv, 'coins', t.item.coins);
    sfx.coin();
    burst(t.item.x, t.item.y - 20, '#f2c94c', 24, 160);
    toast(`🪙 +${t.item.coins} coins from the ${t.item.label}`);
  } else if (t.kind === 'node') {
    const n = t.item;
    if (n.kind === 'fish') {
      addItem(g.inv, 'fish', 1);
      sfx.splash();
      burst(n.x, n.y, '#a8d8f0', 18, 120);
      toast(`🐟 Caught a lake fish (${g.inv.fish} carried)`);
    } else {
      addItem(g.inv, n.kind, n.kind === 'shard' ? 1 : 2);
      n.amount--;
      if (n.amount <= 0) n.respawn = 45;
      sfx.gather();
      const names = { wood: '🪵 +2 wood', stone: '◆ +2 stone', ore: '⛏ +2 ember ore', herb: '✿ +2 moonherbs', shard: '✦ +1 ember shard' };
      burst(n.x, n.y - 10, '#ffe9a8', 12, 110);
      toast(names[n.kind]);
    }
  }
}

function toggleMount() {
  const p = g.player;
  if (p.mounted) {
    p.mounted = false;
    g.horse.x = p.x - 40 * p.dir; g.horse.y = p.y + 10; g.horse.dir = p.dir;
    toast('You hop down. Ember waits here.');
  } else if (dist(p.x, p.y, g.horse.x, g.horse.y) < 110) {
    p.mounted = true;
    sfx.mount();
    toast('🐴 Riding Ember — the vale is yours. F to dismount.');
  } else {
    toast('Ember is too far — walk to your horse to mount (F).');
  }
}

function swing() {
  const p = g.player;
  if (p.swingT > 0.05 || p.mounted) return;
  p.swingT = 0.22;
  sfx.swing();
  for (const w of g.wolves) {
    if (dist(p.x, p.y, w.x, w.y) < 105) {
      w.hp -= swingDamage();
      w.x += (w.x - p.x) * 0.35; w.y += (w.y - p.y) * 0.35;
      burst(w.x, w.y - 10, '#e8ecf2', 10, 130);
      if (w.hp <= 0) {
        g.wolvesDown++;
        addItem(g.inv, 'coins', 8);
        sfx.wolfDown();
        burst(w.x, w.y - 10, '#ffd94a', 20, 160);
        toast('🐺 Wolf driven off! +8 coins');
        w.x = w.homeX; w.y = w.homeY; w.hp = w.maxHp; w.chasing = false;
      }
    }
  }
}

function drinkPotion() {
  const p = g.player;
  if (p.hp >= p.maxHp) { toast('Already at full health.'); return; }
  if (!spendItem(g.inv, 'potion', 1)) { toast('No potions — Wren brews them from moonherbs.'); return; }
  p.hp = clamp(p.hp + healAmount(), 0, p.maxHp);
  burst(p.x, p.y - 30, '#7fc97f', 18, 110);
  toast(`🧪 +${healAmount()} health`);
}

// ---- update ---------------------------------------------------------------

function tryMove(nx, ny) {
  const p = g.player;
  if (nx < 60 || nx > WORLD_W - 60 || ny < 60 || ny > WORLD_H - 60) return;
  if (inLake(nx, ny)) return; // Ember will not swim, and neither will you
  for (const s of SOLIDS) {
    if (Math.abs(s.x - nx) < s.r + 20 && Math.abs(s.y - ny) < s.r + 20 &&
        dist(nx, ny, s.x, s.y) < s.r * 0.72 + 14) return;
  }
  p.x = nx; p.y = ny;
}

function update(dt) {
  g.time += dt;
  if (g.toastT > 0) g.toastT -= dt;
  for (const part of g.particles) {
    part.life -= dt;
    part.x += part.vx * dt; part.y += part.vy * dt;
    part.vy += 160 * dt;
  }
  g.particles = g.particles.filter((part) => part.life > 0);

  // Day cycle + weather.
  g.dayT = (g.dayT + dt / DAY_LENGTH) % 1;
  g.phase = dayPhase(g.dayT);
  g.darkness = g.phase.darkness;
  g.rainT -= dt;
  if (g.rainT <= 0) {
    g.raining = !g.raining && rng() < 0.75;
    g.rainT = g.raining ? 26 + rng() * 20 : 55 + rng() * 60;
    if (g.raining) toast('🌧 Rain sweeps the vale…');
  }

  if (g.mode !== 'play') return;
  g.elapsed += dt;
  const p = g.player;
  if (p.swingT > 0) p.swingT -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;

  if (!g.dialog) {
    let dx = 0, dy = 0;
    if (g.keys.has('a') || g.keys.has('arrowleft')) dx -= 1;
    if (g.keys.has('d') || g.keys.has('arrowright')) dx += 1;
    if (g.keys.has('w') || g.keys.has('arrowup')) dy -= 1;
    if (g.keys.has('s') || g.keys.has('arrowdown')) dy += 1;
    p.moving = dx !== 0 || dy !== 0;
    if (p.moving) {
      const len = Math.hypot(dx, dy);
      const sprinting = g.keys.has('shift');
      const speed = playerSpeed({ sprinting, mounted: p.mounted, stamina: p.stamina });
      if (sprinting && !p.mounted) p.stamina = clamp(p.stamina - dt * 26, 0, 100);
      if (dx !== 0) p.dir = dx > 0 ? 1 : -1;
      tryMove(p.x + (dx / len) * speed * dt, p.y);
      tryMove(p.x, p.y + (dy / len) * speed * dt);
      if (p.mounted && rng() < dt * 14) {
        g.particles.push({
          x: p.x - p.dir * 40, y: p.y + 26, vx: -p.dir * 30, vy: -24,
          r: 4 + rng() * 4, color: 'rgba(210,190,150,0.8)', life: 0.55, maxLife: 0.55,
        });
      }
    }
  } else p.moving = false;
  if (!g.keys.has('shift') || p.mounted) p.stamina = clamp(p.stamina + dt * 17, 0, 100);
  if (p.mounted) { g.horse.x = p.x; g.horse.y = p.y; g.horse.dir = p.dir; }

  const biome = biomeAt(p.x, p.y);
  g.biomeName = dist(p.x, p.y, VILLAGE.x, VILLAGE.y) < 360 ? 'Lanternford' : biome.name;

  // Wolves: wander near their den, chase inside scent range, bite on contact.
  for (const w of g.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    w.chasing = d < (g.darkness > 0.3 ? 430 : 330) && !g.dialog;
    if (w.biteT > 0) w.biteT -= dt;
    let tx, ty, speed;
    if (w.chasing) { tx = p.x; ty = p.y; speed = wolfSpeed(g.darkness); }
    else {
      w.wanderA += (rng() - 0.5) * dt * 1.6;
      tx = w.homeX + Math.cos(w.wanderA) * 190;
      ty = w.homeY + Math.sin(w.wanderA) * 190;
      speed = 46;
    }
    const dd = dist(tx, ty, w.x, w.y);
    if (dd > 6) {
      w.dir = tx >= w.x ? 1 : -1;
      const step = Math.min(dd, speed * dt);
      const nx = w.x + ((tx - w.x) / dd) * step;
      const ny = w.y + ((ty - w.y) / dd) * step;
      if (!inLake(nx, ny)) { w.x = nx; w.y = ny; }
    }
    if (d < 58 && w.biteT <= 0 && p.hurtT <= 0) {
      w.biteT = 1.1; p.hurtT = 0.7;
      p.hp -= p.mounted ? 5 : 11;
      sfx.hurt();
      burst(p.x, p.y - 24, '#e05a4a', 12, 130);
      toast(p.mounted ? '🐺 A wolf snaps at Ember — ride on or fight!' : '🐺 Wolf bite! Space to swing, H for a potion.');
      if (p.hp <= 0) { g.mode = 'dead'; p.mounted = false; }
    }
  }

  for (const n of g.nodes) {
    if (n.amount <= 0 && n.respawn > 0) {
      n.respawn -= dt;
      if (n.respawn <= 0) n.amount = n.kind === 'shard' ? 1 : 3;
    }
  }

  const t = g.dialog ? null : currentTarget();
  g.prompt = t ? t.prompt : (p.mounted ? 'F — Dismount' : '');

  g.camera.x = clamp(p.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  g.camera.y = clamp(p.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
}

// ---- input ----------------------------------------------------------------

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  ensureAudio();
  if (g.mode === 'title' && (key === 'enter' || key === ' ')) { g.mode = 'play'; toast('Welcome to Lanternford — speak with Elder Maren (E)'); return; }
  if (g.mode === 'dead' && key === 'enter') {
    g.player.hp = g.player.maxHp;
    g.player.x = VILLAGE.x; g.player.y = VILLAGE.y + 130;
    g.horse.x = VILLAGE.x + 150; g.horse.y = VILLAGE.y + 120;
    g.mode = 'play'; toast('You wake in Lanternford, lantern still lit.');
    return;
  }
  if (g.mode === 'win' && key === 'enter') { g.mode = 'play'; return; }
  if (g.mode === 'win' && key === 'r') { g = freshGame(); spawnWolves(); g.mode = 'play'; return; }
  if (key === 'm' && (g.mode === 'play' || g.mode === 'map')) { g.mode = g.mode === 'map' ? 'play' : 'map'; return; }
  if (key === 'escape' && g.mode === 'map') { g.mode = 'play'; return; }
  if (g.mode !== 'play') return;
  g.keys.add(key === 'shift' ? 'shift' : key);
  if (key === 'e' || key === 'enter') interact();
  else if (key === 'f') toggleMount();
  else if (key === ' ') swing();
  else if (key === 'h') drinkPotion();
});
window.addEventListener('keyup', (e) => g.keys.delete(e.key.toLowerCase()));

// ---- screenshot poses (?shot=...) ------------------------------------------
// Deterministic staged scenes so screenshots show the real game at its best:
// title over the village, a quest conversation, the route map, a lit shrine
// at night on horseback.

function stageShot(name) {
  g.mode = 'play';
  if (name === 'title') {
    g.mode = 'title';
    g.player.x = VILLAGE.x - 60; g.player.y = VILLAGE.y + 210;
    g.horse.x = VILLAGE.x + 130; g.horse.y = VILLAGE.y + 190;
    g.dayT = 0.6; // golden dusk
  } else if (name === 'village') {
    g.quests.main = 'light-shrines'; g.quests.shrinesLit = 1;
    g.shrines[0].lit = true;
    g.inv.coins = 87; g.inv.wood = 6; g.inv.herb = 3; g.inv.shard = 2; g.inv.fish = 1; g.inv.potion = 2;
    g.player.x = VILLAGE.x - 90; g.player.y = VILLAGE.y + 60;
    g.horse.x = VILLAGE.x + 160; g.horse.y = VILLAGE.y + 110;
    g.dayT = 0.3;
    g.dialog = {
      name: 'Elder Maren', role: 'Keeper of the Lantern Road',
      text: 'Pinehollow burns again! Ride the gold road south to the Amber Dunes, then east to Mirror Lake and north to Frostspire. Press M to see the whole route.',
    };
    toast('✦ Pinehollow Shrine lit!  1 / 4');
  } else if (name === 'map') {
    g.quests.main = 'light-shrines'; g.quests.shrinesLit = 2;
    g.shrines[0].lit = true; g.shrines[1].lit = true;
    g.player.x = 1500; g.player.y = 3200;
    g.mode = 'map';
    g.dayT = 0.34;
  } else if (name === 'shrine') {
    g.quests.main = 'light-shrines'; g.quests.shrinesLit = 3;
    g.shrines[0].lit = true; g.shrines[1].lit = true; g.shrines[3].lit = true;
    g.inv.coins = 164; g.inv.shard = 4; g.inv.fish = 3; g.inv.herb = 4; g.inv.potion = 3;
    const s = g.shrines[2]; // Frostspire, the last one
    g.player.x = s.x - 150; g.player.y = s.y + 130;
    g.player.mounted = true; g.player.dir = 1;
    g.horse.x = g.player.x; g.horse.y = g.player.y;
    g.dayT = 0.78; // deep night, lanterns glowing
    toast('✦ Frostspire Shrine — the last lantern');
  }
  g.phase = dayPhase(g.dayT);
  g.darkness = g.phase.darkness;
  g.camera.x = clamp(g.player.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  g.camera.y = clamp(g.player.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  const biome = biomeAt(g.player.x, g.player.y);
  g.biomeName = dist(g.player.x, g.player.y, VILLAGE.x, VILLAGE.y) < 360 ? 'Lanternford' : biome.name;
  g.prompt = name === 'shrine' ? 'E — Light the Frostspire Shrine' : '';
}

const shot = params.get('shot');
if (shot) stageShot(shot);

// ---- loop -----------------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else { g.time += dt; if (g.toastT > 0) g.toastT -= dt; }
  drawWorld(ctx, g, g.time);
  if (g.mode !== 'title') drawHud(ctx, g);
  if (g.mode === 'map') drawFullMap(ctx, g);
  if (g.dialog && g.mode === 'play') drawDialog(ctx, g);
  if (g.mode === 'title') drawTitle(ctx, g);
  if (g.mode === 'win') drawWin(ctx, g);
  if (g.mode === 'dead') drawDeath(ctx, g);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
