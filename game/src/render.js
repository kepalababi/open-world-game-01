// Canvas rendering for Emberfall Vale: a painterly top-down world drawn
// entirely with paths and gradients — no images, no library.

import { WORLD_W, WORLD_H, biomeAt, clamp } from './logic.js';
import { ROAD, HOUSES, TREES, ROCKS, FLOWERS, TUFTS, LANDMARKS } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

const GROUND = {
  meadow: '#5d8a4a', forest: '#3d6b3f', desert: '#d9b26a',
  snow: '#dfe9f2', lake: '#3a7ca5',
};

function circle(ctx, x, y, r, fill) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
}

function roundRect(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill; ctx.fill();
}

export function drawWorld(ctx, g, time) {
  const cam = g.camera;
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Ground: meadow base, then biome discs with soft rims.
  ctx.fillStyle = GROUND.meadow;
  ctx.fillRect(cam.x - 40, cam.y - 40, VIEW_W + 80, VIEW_H + 80);
  const discs = [
    [1050, 750, 1050, GROUND.forest], [800, 2950, 980, GROUND.desert],
    [3950, 620, 900, GROUND.snow], [3450, 2350, 620, '#c9b183'],
  ];
  for (const [x, y, r, c] of discs) {
    const grad = ctx.createRadialGradient(x, y, r * 0.72, x, y, r);
    grad.addColorStop(0, c); grad.addColorStop(1, 'rgba(0,0,0,0)');
    circle(ctx, x, y, r, grad);
  }
  // Mirror Lake with a moving sparkle.
  const lakeGrad = ctx.createRadialGradient(3300, 2200, 80, 3450, 2350, 560);
  lakeGrad.addColorStop(0, '#6db3d6'); lakeGrad.addColorStop(1, '#2e6a94');
  circle(ctx, 3450, 2350, 548, lakeGrad);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const a = time * 0.12 + i * 0.9;
    const rx = 3450 + Math.cos(a) * (180 + i * 45);
    const ry = 2350 + Math.sin(a * 1.3) * (140 + i * 38);
    ctx.beginPath(); ctx.arc(rx, ry, 26 + i * 5, 0.2, 2.4); ctx.stroke();
  }
  // Twin Falls feeding the lake.
  ctx.strokeStyle = 'rgba(140,200,235,0.8)'; ctx.lineWidth = 16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(3350, 1500); ctx.quadraticCurveTo(3380, 1750, 3420, 1900); ctx.stroke();

  // The Lantern Road.
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [w, c] of [[46, '#a98a5c'], [34, '#c2a26e']]) {
    ctx.strokeStyle = c; ctx.lineWidth = w;
    ctx.beginPath();
    ROAD.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  // Lantern posts along the road.
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [ax, ay] = ROAD[i]; const [bx, by] = ROAD[i + 1];
    const steps = Math.floor(Math.hypot(bx - ax, by - ay) / 260);
    for (let s = 1; s <= steps; s++) {
      const x = ax + ((bx - ax) * s) / (steps + 1);
      const y = ay + ((by - ay) * s) / (steps + 1);
      drawLanternPost(ctx, x + 34, y - 10, g.darkness, time, x);
    }
  }

  const inView = (x, y, m = 90) => x > cam.x - m && x < cam.x + VIEW_W + m && y > cam.y - m && y < cam.y + VIEW_H + m;

  for (const t of TUFTS) if (inView(t.x, t.y)) {
    ctx.strokeStyle = 'rgba(40,80,40,0.55)'; ctx.lineWidth = 2;
    for (let b = -1; b <= 1; b++) {
      ctx.beginPath(); ctx.moveTo(t.x + b * 5, t.y);
      ctx.lineTo(t.x + b * 8, t.y - 13 * t.s); ctx.stroke();
    }
  }
  const petal = ['#e8e3f0', '#f2c94c', '#e88bb0', '#f0f0e8'];
  for (const f of FLOWERS) if (inView(f.x, f.y)) {
    circle(ctx, f.x, f.y, 4.5 * f.s, petal[Math.floor(f.seed * 4)]);
    circle(ctx, f.x, f.y, 1.8 * f.s, '#c9862b');
  }
  for (const r of ROCKS) if (inView(r.x, r.y)) {
    const b = biomeAt(r.x, r.y).id;
    circle(ctx, r.x, r.y + 4, 17 * r.s, 'rgba(0,0,0,0.18)');
    circle(ctx, r.x, r.y, 16 * r.s, b === 'snow' ? '#b9c9d6' : b === 'desert' ? '#c49a5e' : '#8d9299');
    circle(ctx, r.x - 5 * r.s, r.y - 5 * r.s, 9 * r.s, b === 'snow' ? '#e6f0f7' : '#a8adb3');
  }

  drawLandmarkStructures(ctx, g, time, inView);
  for (const h of HOUSES) if (inView(h.x + h.w / 2, h.y + h.h / 2, 220)) drawHouse(ctx, h, g.darkness, time);

  // Gatherable nodes.
  for (const n of g.nodes) {
    if (n.amount <= 0 || !inView(n.x, n.y)) continue;
    drawNode(ctx, n, time);
  }
  for (const c of g.chests) if (inView(c.x, c.y)) drawChest(ctx, c, time);
  for (const s of g.shrines) if (inView(s.x, s.y, 260)) drawShrine(ctx, s, g.darkness, time);

  // Trees after ground detail, sorted roughly by y with actors handled in main.
  const trees = TREES.filter((t) => inView(t.x, t.y, 120)).sort((a, b) => a.y - b.y);
  for (const t of trees) drawTree(ctx, t);

  for (const npc of g.npcs) if (inView(npc.x, npc.y)) drawPerson(ctx, npc.x, npc.y, npc.color, npc.name, time + npc.x, false);
  if (!g.player.mounted) drawHorse(ctx, g.horse.x, g.horse.y, g.horse.dir, time, false);
  for (const w of g.wolves) if (inView(w.x, w.y)) drawWolf(ctx, w, time);
  drawPlayer(ctx, g, time);

  // Particles (embers, sparkles, hit puffs).
  for (const p of g.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    circle(ctx, p.x, p.y, p.r, p.color);
  }
  ctx.globalAlpha = 1;

  // World edge: a ring of misty mountains so the vale feels bounded, not cut.
  ctx.strokeStyle = 'rgba(30,42,58,0.9)'; ctx.lineWidth = 26;
  ctx.strokeRect(13, 13, WORLD_W - 26, WORLD_H - 26);

  ctx.restore();

  // Night + weather overlays in screen space.
  if (g.darkness > 0.02) {
    ctx.fillStyle = `rgba(10,16,44,${g.darkness})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Lantern glow around the player and any lit shrine on screen.
    const glow = (x, y, r) => {
      const grad = ctx.createRadialGradient(x, y, 10, x, y, r);
      grad.addColorStop(0, 'rgba(255,190,90,0.34)');
      grad.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    };
    glow(g.player.x - cam.x, g.player.y - cam.y, 300);
    for (const s of g.shrines) if (s.lit) glow(s.x - cam.x, s.y - cam.y, 340);
    // Fireflies.
    ctx.fillStyle = 'rgba(255,240,160,0.9)';
    for (let i = 0; i < 26; i++) {
      const fx = ((i * 173 + Math.sin(time * 0.7 + i) * 60 + time * 14) % VIEW_W + VIEW_W) % VIEW_W;
      const fy = 120 + ((i * 97 + Math.cos(time * 0.5 + i * 2) * 40) % 560);
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.6 + i * 1.7));
      ctx.beginPath(); ctx.arc(fx, fy, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  if (g.raining) {
    ctx.strokeStyle = 'rgba(170,200,235,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx = ((i * 211 + time * 620) % (VIEW_W + 80)) - 40;
      const ry = ((i * 167 + time * 980) % (VIEW_H + 60)) - 30;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 22);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(40,55,80,0.16)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawLanternPost(ctx, x, y, darkness, time, seed) {
  ctx.strokeStyle = '#4a3826'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x, y + 22); ctx.lineTo(x, y - 26); ctx.stroke();
  const flicker = 0.85 + 0.15 * Math.sin(time * 9 + seed);
  if (darkness > 0.08) {
    const grad = ctx.createRadialGradient(x, y - 32, 2, x, y - 32, 74 * flicker);
    grad.addColorStop(0, 'rgba(255,196,96,0.55)');
    grad.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y - 32, 74 * flicker, 0, Math.PI * 2); ctx.fill();
  }
  roundRect(ctx, x - 8, y - 42, 16, 20, 4, '#2e2418');
  circle(ctx, x, y - 32, 5.5, darkness > 0.08 ? '#ffd98a' : '#c9b183');
}

function drawHouse(ctx, h, darkness, time) {
  circle(ctx, h.x + h.w / 2, h.y + h.h + 8, h.w * 0.52, 'rgba(0,0,0,0.16)');
  roundRect(ctx, h.x, h.y + 26, h.w, h.h - 26, 8, '#e6d7b8');
  ctx.strokeStyle = '#b39b72'; ctx.lineWidth = 3;
  ctx.strokeRect(h.x + 4, h.y + 30, h.w - 8, h.h - 34);
  // Roof.
  ctx.beginPath();
  ctx.moveTo(h.x - 14, h.y + 34); ctx.lineTo(h.x + h.w / 2, h.y - 30); ctx.lineTo(h.x + h.w + 14, h.y + 34);
  ctx.closePath(); ctx.fillStyle = h.roof; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 3; ctx.stroke();
  // Door + glowing windows.
  roundRect(ctx, h.x + h.w / 2 - 15, h.y + h.h - 52, 30, 52, 12, '#6a4a2e');
  const win = darkness > 0.08 ? '#ffd98a' : '#9fc4d8';
  roundRect(ctx, h.x + 20, h.y + 52, 26, 26, 4, win);
  roundRect(ctx, h.x + h.w - 46, h.y + 52, 26, 26, 4, win);
  // Chimney smoke.
  for (let i = 0; i < 3; i++) {
    const t = (time * 0.35 + i / 3 + h.x * 0.001) % 1;
    ctx.globalAlpha = 0.4 * (1 - t);
    circle(ctx, h.x + h.w - 26 + t * 22, h.y - 18 - t * 52, 7 + t * 11, '#e8ecf2');
  }
  ctx.globalAlpha = 1;
  ctx.font = '600 15px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(20,26,18,0.75)';
  ctx.fillText(h.label, h.x + h.w / 2, h.y + h.h + 24);
}

function drawLandmarkStructures(ctx, g, time, inView) {
  // Old Watchtower.
  if (inView(1750, 1150, 260)) {
    circle(ctx, 1750, 1196, 86, 'rgba(0,0,0,0.18)');
    roundRect(ctx, 1696, 1010, 108, 180, 10, '#9aa0a6');
    ctx.fillStyle = '#7d838a';
    for (let i = 0; i < 5; i++) ctx.fillRect(1690 + i * 24, 986, 16, 30);
    ctx.beginPath();
    ctx.moveTo(1682, 992); ctx.lineTo(1750, 922); ctx.lineTo(1818, 992); ctx.closePath();
    ctx.fillStyle = '#5a6e8a'; ctx.fill();
    roundRect(ctx, 1732, 1108, 36, 82, 14, '#4a3826');
    roundRect(ctx, 1736, 1044, 28, 34, 6, g.darkness > 0.08 ? '#ffd98a' : '#33404e');
    label(ctx, 'Old Watchtower', 1750, 1230);
  }
  // Sunken Ruin: broken pillars around a mossy dais.
  if (inView(3100, 1150, 280)) {
    circle(ctx, 3100, 1150, 118, '#7d8a72');
    circle(ctx, 3100, 1150, 92, '#93a184');
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const x = 3100 + Math.cos(a) * 96, y = 1150 + Math.sin(a) * 96;
      const hgt = i % 3 === 0 ? 34 : 74;
      roundRect(ctx, x - 13, y - hgt, 26, hgt, 5, '#c8c4b4');
      roundRect(ctx, x - 17, y - hgt - 10, 34, 12, 4, '#b0ab98');
    }
    label(ctx, 'Sunken Ruin', 3100, 1306);
  }
  // Frostspire summit marker.
  if (inView(4200, 420, 320)) {
    ctx.beginPath();
    ctx.moveTo(4040, 560); ctx.lineTo(4200, 300); ctx.lineTo(4360, 560); ctx.closePath();
    ctx.fillStyle = '#aebfd0'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(4138, 404); ctx.lineTo(4200, 300); ctx.lineTo(4262, 404);
    ctx.lineTo(4224, 380); ctx.lineTo(4200, 402); ctx.lineTo(4176, 380); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill();
  }
}

function label(ctx, text, x, y) {
  ctx.font = '600 16px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(16,22,16,0.78)';
  ctx.fillText(text, x, y);
}

function drawTree(ctx, t) {
  const b = biomeAt(t.x, t.y).id;
  circle(ctx, t.x, t.y + 8 * t.s, 24 * t.s, 'rgba(0,0,0,0.18)');
  if (b === 'desert') { // cactus
    ctx.strokeStyle = '#4a8a5a'; ctx.lineWidth = 13 * t.s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(t.x, t.y + 14 * t.s); ctx.lineTo(t.x, t.y - 34 * t.s); ctx.stroke();
    ctx.lineWidth = 9 * t.s;
    ctx.beginPath(); ctx.moveTo(t.x, t.y - 8 * t.s); ctx.lineTo(t.x - 20 * t.s, t.y - 8 * t.s); ctx.lineTo(t.x - 20 * t.s, t.y - 26 * t.s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(t.x, t.y - 18 * t.s); ctx.lineTo(t.x + 20 * t.s, t.y - 18 * t.s); ctx.lineTo(t.x + 20 * t.s, t.y - 36 * t.s); ctx.stroke();
    circle(ctx, t.x, t.y - 40 * t.s, 5 * t.s, '#e88bb0');
    return;
  }
  ctx.fillStyle = '#5a4230';
  ctx.fillRect(t.x - 5 * t.s, t.y - 6 * t.s, 10 * t.s, 22 * t.s);
  if (b === 'forest' || b === 'snow') { // pine
    const greens = b === 'snow' ? ['#3d6b5a', '#4a7d68', '#eef6fb'] : ['#2c5a38', '#35704a', '#41855a'];
    for (let i = 0; i < 3; i++) {
      const w = (44 - i * 11) * t.s, top = t.y - (34 + i * 30) * t.s;
      ctx.beginPath();
      ctx.moveTo(t.x - w / 2, top + 44 * t.s); ctx.lineTo(t.x, top); ctx.lineTo(t.x + w / 2, top + 44 * t.s);
      ctx.closePath(); ctx.fillStyle = greens[i]; ctx.fill();
    }
  } else { // round meadow oak
    circle(ctx, t.x, t.y - 34 * t.s, 34 * t.s, '#3f7a3a');
    circle(ctx, t.x - 22 * t.s, t.y - 18 * t.s, 23 * t.s, '#4c8a44');
    circle(ctx, t.x + 22 * t.s, t.y - 20 * t.s, 24 * t.s, '#478242');
    circle(ctx, t.x - 8 * t.s, t.y - 46 * t.s, 15 * t.s, '#5a9a50');
    for (let i = 0; i < 4; i++) {
      circle(ctx, t.x + Math.sin(t.seed * 20 + i * 2.4) * 24 * t.s,
        t.y - 30 * t.s + Math.cos(t.seed * 14 + i * 1.9) * 16 * t.s, 4 * t.s, '#d94f4f');
    }
  }
}

const NODE_STYLE = {
  wood: ['#7a5a38', '🪵'], stone: ['#8d9299', '◆'], ore: ['#c9862b', '◆'],
  herb: ['#7fc97f', '✿'], shard: ['#ff9a3c', '✦'], fish: ['#5aa7c9', '≈'],
};

function drawNode(ctx, n, time) {
  const [color, glyph] = NODE_STYLE[n.kind];
  const bob = Math.sin(time * 2.4 + n.x * 0.01) * 3;
  circle(ctx, n.x, n.y + 8, 17, 'rgba(0,0,0,0.2)');
  if (n.kind === 'fish') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(n.x, n.y, 20 + Math.sin(time * 2 + n.seed * 9) * 5, 0, Math.PI * 2); ctx.stroke();
  }
  circle(ctx, n.x, n.y + bob, 15, color);
  ctx.font = '17px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff8ea';
  ctx.fillText(glyph, n.x, n.y + bob + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawChest(ctx, c, time) {
  circle(ctx, c.x, c.y + 14, 30, 'rgba(0,0,0,0.22)');
  roundRect(ctx, c.x - 28, c.y - 12, 56, 34, 6, c.opened ? '#6a5138' : '#8a6238');
  roundRect(ctx, c.x - 28, c.y - 26, 56, 20, 9, c.opened ? '#7d6042' : '#a2763f');
  ctx.fillStyle = '#f2c94c';
  ctx.fillRect(c.x - 4, c.y - 24, 8, 42);
  if (!c.opened) {
    const sparkle = 0.6 + 0.4 * Math.sin(time * 3.4 + c.x);
    ctx.globalAlpha = sparkle;
    ctx.font = '20px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9a8';
    ctx.fillText('✦', c.x + 24, c.y - 30 + Math.sin(time * 2) * 4);
    ctx.globalAlpha = 1;
  }
}

function drawShrine(ctx, s, darkness, time) {
  circle(ctx, s.x, s.y + 16, 78, 'rgba(0,0,0,0.2)');
  circle(ctx, s.x, s.y + 10, 66, '#b8ab8d');
  circle(ctx, s.x, s.y + 10, 52, '#cbbd9c');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    roundRect(ctx, s.x + Math.cos(a) * 56 - 7, s.y + 10 + Math.sin(a) * 56 - 26, 14, 34, 4, '#9a8c6e');
  }
  // Stone lantern tower.
  roundRect(ctx, s.x - 17, s.y - 62, 34, 78, 6, '#8d8272');
  roundRect(ctx, s.x - 27, s.y - 88, 54, 30, 8, '#6e6353');
  ctx.beginPath();
  ctx.moveTo(s.x - 36, s.y - 86); ctx.lineTo(s.x, s.y - 122); ctx.lineTo(s.x + 36, s.y - 86);
  ctx.closePath(); ctx.fillStyle = '#4a5a6e'; ctx.fill();
  const flicker = 0.85 + 0.15 * Math.sin(time * 8 + s.x);
  if (s.lit) {
    const grad = ctx.createRadialGradient(s.x, s.y - 73, 4, s.x, s.y - 73, 150 * flicker);
    grad.addColorStop(0, 'rgba(255,196,96,0.6)');
    grad.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(s.x, s.y - 73, 150 * flicker, 0, Math.PI * 2); ctx.fill();
    circle(ctx, s.x, s.y - 73, 15, '#ffdf9e');
    circle(ctx, s.x, s.y - 73, 8, '#fff6dd');
    ctx.font = '700 17px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#7a4a12';
    ctx.fillText('✦ LIT ✦', s.x, s.y + 58);
  } else {
    circle(ctx, s.x, s.y - 73, 13, '#3a4250');
    ctx.font = '600 15px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(20,26,18,0.8)';
    ctx.fillText('unlit — press E', s.x, s.y + 58);
  }
  label(ctx, s.name, s.x, s.y + 84);
}

export function drawPerson(ctx, x, y, color, name, phase, isPlayer) {
  const bob = Math.abs(Math.sin(phase * 6)) * 3;
  circle(ctx, x, y + 16, 17, 'rgba(0,0,0,0.25)');
  // Cloak / body.
  ctx.beginPath();
  ctx.moveTo(x - 15, y + 16); ctx.quadraticCurveTo(x - 17, y - 18 - bob, x, y - 22 - bob);
  ctx.quadraticCurveTo(x + 17, y - 18 - bob, x + 15, y + 16);
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2; ctx.stroke();
  // Head + hood.
  circle(ctx, x, y - 30 - bob, 12, '#f0c8a0');
  ctx.beginPath(); ctx.arc(x, y - 33 - bob, 13.5, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fillStyle = color; ctx.fill();
  circle(ctx, x - 4, y - 29 - bob, 1.8, '#2a2018');
  circle(ctx, x + 4, y - 29 - bob, 1.8, '#2a2018');
  if (name) {
    ctx.font = '600 14px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,14,10,0.72)';
    const w = ctx.measureText(name).width + 14;
    roundRect(ctx, x - w / 2, y - 66 - bob, w, 20, 9, 'rgba(12,16,24,0.62)');
    ctx.fillStyle = isPlayer ? '#ffe9a8' : '#f2ead2';
    ctx.fillText(name, x, y - 52 - bob);
  }
}

function drawHorse(ctx, x, y, dir, time, ridden) {
  const gallop = ridden ? Math.abs(Math.sin(time * 11)) * 5 : Math.sin(time * 1.6) * 1.5;
  ctx.save();
  ctx.translate(x, y - gallop);
  ctx.scale(dir < 0 ? -1 : 1, 1);
  circle(ctx, 0, 30 + gallop, 42, 'rgba(0,0,0,0.22)');
  // Legs.
  ctx.strokeStyle = '#6a4a30'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  const legSwing = ridden ? Math.sin(time * 11) * 16 : 0;
  for (const [lx, ph] of [[-28, 0], [-16, Math.PI], [24, Math.PI], [36, 0]]) {
    ctx.beginPath(); ctx.moveTo(lx, 12);
    ctx.lineTo(lx + Math.sin(time * 11 + ph) * (ridden ? 14 : 0) + legSwing * 0.2, 34);
    ctx.stroke();
  }
  // Body, neck, head, mane, tail.
  ctx.beginPath(); ctx.ellipse(2, 0, 46, 24, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#8a623e'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(30, -14); ctx.quadraticCurveTo(56, -42, 70, -38);
  ctx.lineTo(84, -24); ctx.quadraticCurveTo(62, -8, 42, 4); ctx.closePath();
  ctx.fillStyle = '#8a623e'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(34, -20); ctx.quadraticCurveTo(52, -50, 66, -46);
  ctx.quadraticCurveTo(48, -26, 40, -6); ctx.closePath();
  ctx.fillStyle = '#4a3220'; ctx.fill();
  circle(ctx, 68, -32, 3, '#201812');
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(-42, -10);
  ctx.quadraticCurveTo(-62, 8 + Math.sin(time * 3) * 5, -56, 30); ctx.stroke();
  // Saddle + lantern.
  roundRect(ctx, -16, -26, 34, 16, 6, '#b03a3a');
  roundRect(ctx, -12, -30, 26, 8, 4, '#7a4a2a');
  circle(ctx, 44, -2, 6, '#ffd98a');
  ctx.restore();
}

function drawWolf(ctx, w, time) {
  const run = w.chasing ? Math.sin(time * 13 + w.seed * 9) * 4 : Math.sin(time * 2 + w.seed * 9) * 1.5;
  ctx.save();
  ctx.translate(w.x, w.y - Math.abs(run) * 0.4);
  ctx.scale(w.dir < 0 ? -1 : 1, 1);
  circle(ctx, 0, 18, 30, 'rgba(0,0,0,0.22)');
  ctx.strokeStyle = '#4e5763'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const lx of [-16, -6, 14, 24]) {
    ctx.beginPath(); ctx.moveTo(lx, 8); ctx.lineTo(lx + run, 22); ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(2, 0, 32, 16, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#626c78'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(22, -10); ctx.lineTo(44, -6); ctx.lineTo(50, 2); ctx.lineTo(30, 8); ctx.closePath();
  ctx.fillStyle = '#565f6a'; ctx.fill();
  // Ears + angry eye.
  ctx.beginPath(); ctx.moveTo(24, -12); ctx.lineTo(28, -24); ctx.lineTo(34, -12); ctx.closePath();
  ctx.fillStyle = '#454e58'; ctx.fill();
  circle(ctx, 38, -3, 2.6, w.chasing ? '#ff5a4a' : '#20262e');
  ctx.strokeStyle = '#454e58'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-28, -6); ctx.quadraticCurveTo(-44, 2, -40, 16); ctx.stroke();
  ctx.restore();
  if (w.hp < w.maxHp) {
    roundRect(ctx, w.x - 26, w.y - 44, 52, 8, 4, 'rgba(10,12,16,0.7)');
    roundRect(ctx, w.x - 24, w.y - 42, 48 * clamp(w.hp / w.maxHp, 0, 1), 4, 2, '#e05a4a');
  }
}

function drawPlayer(ctx, g, time) {
  const p = g.player;
  if (p.mounted) {
    drawHorse(ctx, p.x, p.y + 6, p.dir, time, p.moving);
    drawPerson(ctx, p.x, p.y - 34, '#2e7d6b', 'You', time, true);
  } else {
    drawPerson(ctx, p.x, p.y, '#2e7d6b', 'You', p.moving ? time : 0, true);
    // Lantern in hand.
    const lx = p.x + 20 * p.dir, ly = p.y - 6 + Math.sin(time * 3) * 2;
    ctx.strokeStyle = '#4a3826'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(p.x + 12 * p.dir, p.y - 14); ctx.lineTo(lx, ly - 10); ctx.stroke();
    roundRect(ctx, lx - 7, ly - 10, 14, 18, 4, '#2e2418');
    circle(ctx, lx, ly - 1, 4.5, '#ffd98a');
  }
  if (p.swingT > 0) {
    const a = p.dir > 0 ? -0.9 + (0.22 - p.swingT) * 7 : Math.PI + 0.9 - (0.22 - p.swingT) * 7;
    ctx.strokeStyle = 'rgba(240,248,255,0.9)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 14, 52, a - 0.7, a + 0.7);
    ctx.stroke();
  }
}

export { LANDMARKS };
