// Screen-space UI: HUD, minimap, the full route map, dialog and end screens.

import { WORLD_W, WORLD_H, clamp, questText, finalScore } from './logic.js';
import { ROAD, LANDMARKS } from './world.js';
import { VIEW_W, VIEW_H } from './render.js';

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12);
  ctx.fillStyle = `rgba(12,17,26,${alpha})`; ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.55)'; ctx.lineWidth = 2; ctx.stroke();
}

function bar(ctx, x, y, w, frac, color, label) {
  ctx.beginPath(); ctx.roundRect(x, y, w, 16, 8);
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
  ctx.beginPath(); ctx.roundRect(x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), 12, 6);
  ctx.fillStyle = color; ctx.fill();
  ctx.font = '700 11px Georgia, serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#fff6dd';
  ctx.fillText(label, x + 8, y + 13);
}

export function objectivePoint(g) {
  const q = g.quests;
  if (q.main === 'meet-elder' || q.main === 'return-elder') return { x: 2400, y: 1880, name: 'Elder Maren' };
  if (q.main === 'light-shrines') {
    const next = g.shrines.find((s) => !s.lit);
    if (next) return { x: next.x, y: next.y, name: next.name };
  }
  return null;
}

export function drawHud(ctx, g) {
  const p = g.player;
  panel(ctx, 18, 16, 330, 118);
  ctx.font = '700 19px Georgia, serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#ffe9a8';
  ctx.fillText('✦ Emberfall Vale', 36, 44);
  bar(ctx, 36, 56, 200, p.hp / p.maxHp, '#c94a4a', `♥ ${Math.ceil(p.hp)}`);
  bar(ctx, 36, 78, 200, p.stamina / 100, '#5aa75a', '⚡ stamina');
  ctx.font = '600 15px Georgia, serif'; ctx.fillStyle = '#f2ead2';
  ctx.fillText(`🪙 ${g.inv.coins}    🧪 ${g.inv.potion} (H)`, 248, 70);
  ctx.fillText(`${g.phase.label} ${g.phase.clock}${g.raining ? '  🌧' : ''}`, 248, 94);
  ctx.fillStyle = '#cbbd9c'; ctx.font = '14px Georgia, serif';
  ctx.fillText(g.biomeName, 36, 120);

  // Quest tracker.
  panel(ctx, 18, 146, 400, 86);
  ctx.font = '700 14px Georgia, serif'; ctx.fillStyle = '#e8b34b';
  ctx.fillText('MAIN QUEST — THE LANTERN ROAD', 36, 172);
  ctx.font = '600 17px Georgia, serif'; ctx.fillStyle = '#fff6dd';
  ctx.fillText(questText(g.quests), 36, 198);
  const obj = objectivePoint(g);
  if (obj) {
    const d = Math.round(Math.hypot(obj.x - p.x, obj.y - p.y) / 10);
    ctx.font = '14px Georgia, serif'; ctx.fillStyle = '#cbbd9c';
    ctx.fillText(`➤ ${obj.name} · ${d} m — follow the gold marker (M for map)`, 36, 220);
  }

  // Inventory strip.
  panel(ctx, 18, VIEW_H - 64, 560, 48);
  ctx.font = '600 16px Georgia, serif'; ctx.fillStyle = '#f2ead2'; ctx.textAlign = 'left';
  const inv = g.inv;
  ctx.fillText(
    `🪵 ${inv.wood}   ◆ stone ${inv.stone}   ⛏ ore ${inv.ore}   ✿ herb ${inv.herb}   ✦ shard ${inv.shard}   🐟 ${inv.fish}`,
    36, VIEW_H - 34);

  // Controls reminder.
  panel(ctx, VIEW_W - 372, VIEW_H - 64, 354, 48);
  ctx.font = '14px Georgia, serif'; ctx.fillStyle = '#cbbd9c';
  ctx.fillText('WASD move · Shift sprint · E interact · F horse', VIEW_W - 354, VIEW_H - 42);
  ctx.fillText('Space swing · M map · H potion', VIEW_W - 354, VIEW_H - 22);

  drawMinimap(ctx, g);

  // Objective arrow at screen edge / marker in world.
  if (obj) {
    const sx = obj.x - g.camera.x, sy = obj.y - g.camera.y;
    if (sx > 30 && sx < VIEW_W - 30 && sy > 30 && sy < VIEW_H - 30) {
      const bob = Math.sin(g.time * 4) * 6;
      ctx.font = '30px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd94a';
      ctx.fillText('▼', sx, sy - 96 + bob);
    } else {
      const ang = Math.atan2(sy - VIEW_H / 2, sx - VIEW_W / 2);
      const ex = clamp(sx, 44, VIEW_W - 44), ey = clamp(sy, 44, VIEW_H - 44);
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-10, -11); ctx.lineTo(-10, 11); ctx.closePath();
      ctx.fillStyle = '#ffd94a'; ctx.fill();
      ctx.restore();
    }
  }

  if (g.prompt) {
    ctx.font = '700 19px Georgia, serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(g.prompt).width + 44;
    panel(ctx, VIEW_W / 2 - w / 2, VIEW_H - 128, w, 42, 0.85);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(g.prompt, VIEW_W / 2, VIEW_H - 100);
  }
  if (g.toast && g.toastT > 0) {
    ctx.globalAlpha = clamp(g.toastT, 0, 1);
    ctx.font = '700 22px Georgia, serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(g.toast).width + 56;
    panel(ctx, VIEW_W / 2 - w / 2, 96, w, 48, 0.88);
    ctx.fillStyle = '#fff6dd';
    ctx.fillText(g.toast, VIEW_W / 2, 128);
    ctx.globalAlpha = 1;
  }
}

function drawMinimap(ctx, g) {
  const mw = 216, mh = 162, x0 = VIEW_W - mw - 18, y0 = 16;
  panel(ctx, x0 - 6, y0 - 6, mw + 12, mh + 34);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x0, y0, mw, mh, 8); ctx.clip();
  ctx.fillStyle = '#5d8a4a'; ctx.fillRect(x0, y0, mw, mh);
  const sx = (x) => x0 + (x / WORLD_W) * mw;
  const sy = (y) => y0 + (y / WORLD_H) * mh;
  const disc = (x, y, r, c) => {
    ctx.beginPath(); ctx.arc(sx(x), sy(y), (r / WORLD_W) * mw, 0, Math.PI * 2);
    ctx.fillStyle = c; ctx.fill();
  };
  disc(1050, 750, 1050, '#3d6b3f'); disc(800, 2950, 980, '#d9b26a');
  disc(3950, 620, 900, '#dfe9f2'); disc(3450, 2350, 560, '#3a7ca5');
  ctx.strokeStyle = '#e8d9ae'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.beginPath();
  ROAD.forEach(([x, y], i) => (i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))));
  ctx.stroke();
  for (const s of g.shrines) {
    ctx.beginPath(); ctx.arc(sx(s.x), sy(s.y), 6, 0, Math.PI * 2);
    ctx.fillStyle = s.lit ? '#ffd94a' : '#8d9299'; ctx.fill();
    ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(sx(2400), sy(1950), 5, 0, Math.PI * 2);
  ctx.fillStyle = '#fff6dd'; ctx.fill();
  const obj = objectivePoint(g);
  if (obj) {
    ctx.beginPath(); ctx.arc(sx(obj.x), sy(obj.y), 9 + Math.sin(g.time * 5) * 2.5, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(sx(g.player.x), sy(g.player.y), 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#2ee6a8'; ctx.fill();
  ctx.strokeStyle = '#0b2a20'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  ctx.font = '700 13px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9a8';
  ctx.fillText('EMBERFALL VALE — press M', x0 + mw / 2, y0 + mh + 22);
}

export function drawFullMap(ctx, g) {
  ctx.fillStyle = 'rgba(8,12,20,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const mw = 980, mh = 660, x0 = (VIEW_W - mw) / 2, y0 = 84;
  panel(ctx, x0 - 14, y0 - 58, mw + 28, mh + 92, 0.95);
  ctx.font = '700 30px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9a8';
  ctx.fillText('🗺  Map of Emberfall Vale — The Lantern Road', VIEW_W / 2, y0 - 20);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x0, y0, mw, mh, 12); ctx.clip();
  ctx.fillStyle = '#5d8a4a'; ctx.fillRect(x0, y0, mw, mh);
  const sx = (x) => x0 + (x / WORLD_W) * mw;
  const sy = (y) => y0 + (y / WORLD_H) * mh;
  const disc = (x, y, r, c, label) => {
    ctx.beginPath(); ctx.arc(sx(x), sy(y), (r / WORLD_W) * mw, 0, Math.PI * 2);
    ctx.fillStyle = c; ctx.fill();
    if (label) {
      ctx.font = 'italic 600 19px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(20,30,20,0.75)';
      ctx.fillText(label, sx(x), sy(y) - (r / WORLD_W) * mw * 0.55);
    }
  };
  disc(1050, 750, 1050, '#3d6b3f', 'Pinehollow Wood');
  disc(800, 2950, 980, '#d9b26a', 'Amber Dunes');
  disc(3950, 620, 900, '#dfe9f2', 'Frostspire Peaks');
  disc(3450, 2350, 620, '#c9b183');
  disc(3450, 2350, 548, '#3a7ca5', 'Mirror Lake');
  ctx.font = 'italic 600 19px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(20,30,20,0.75)';
  ctx.fillText('Emberfall Meadow', sx(2400), sy(2650));
  // Route: the road, dashed gold over dirt.
  ctx.strokeStyle = '#a98a5c'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  ROAD.forEach(([x, y], i) => (i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))));
  ctx.stroke();
  ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 3.5; ctx.setLineDash([12, 9]);
  ctx.beginPath();
  ROAD.forEach(([x, y], i) => (i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))));
  ctx.stroke();
  ctx.setLineDash([]);
  for (const lm of LANDMARKS) {
    const shrine = g.shrines.find((s) => s.id === lm.id);
    ctx.font = '22px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = shrine ? (shrine.lit ? '#ffd94a' : '#5a6470') : '#2a2018';
    ctx.fillText(lm.icon, sx(lm.x), sy(lm.y) + 7);
    ctx.font = '600 15px Georgia, serif'; ctx.fillStyle = '#1c2618';
    ctx.fillText(lm.name + (shrine ? (shrine.lit ? ' ✓' : '') : ''), sx(lm.x), sy(lm.y) + 30);
  }
  const obj = objectivePoint(g);
  if (obj) {
    ctx.beginPath(); ctx.arc(sx(obj.x), sy(obj.y), 20 + Math.sin(g.time * 5) * 4, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffdf4a'; ctx.lineWidth = 4; ctx.stroke();
    ctx.font = '700 16px Georgia, serif'; ctx.fillStyle = '#7a4a12';
    ctx.fillText('QUEST', sx(obj.x), sy(obj.y) - 30);
  }
  // You are here.
  ctx.beginPath(); ctx.arc(sx(g.player.x), sy(g.player.y), 9, 0, Math.PI * 2);
  ctx.fillStyle = '#2ee6a8'; ctx.fill();
  ctx.strokeStyle = '#0b2a20'; ctx.lineWidth = 3; ctx.stroke();
  ctx.font = '700 16px Georgia, serif'; ctx.fillStyle = '#0b2a20';
  ctx.fillText('YOU', sx(g.player.x), sy(g.player.y) - 16);
  ctx.restore();
  ctx.font = '600 17px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#cbbd9c';
  ctx.fillText('Gold dashes = the Lantern Road route · ✦ shrines · M or Esc to close', VIEW_W / 2, y0 + mh + 28);
}

export function drawDialog(ctx, g) {
  const d = g.dialog;
  if (!d) return;
  panel(ctx, 190, VIEW_H - 236, VIEW_W - 380, 150, 0.94);
  ctx.font = '700 22px Georgia, serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#ffe9a8';
  ctx.fillText(d.name, 226, VIEW_H - 196);
  ctx.font = 'italic 15px Georgia, serif'; ctx.fillStyle = '#cbbd9c';
  ctx.fillText(d.role, 226, VIEW_H - 172);
  ctx.font = '19px Georgia, serif'; ctx.fillStyle = '#fff6dd';
  wrapText(ctx, d.text, 226, VIEW_H - 140, VIEW_W - 452, 26);
  ctx.font = '600 15px Georgia, serif'; ctx.fillStyle = '#e8b34b'; ctx.textAlign = 'right';
  ctx.fillText('E / Enter — continue', VIEW_W - 226, VIEW_H - 104);
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy); line = w; yy += lineH;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}

export function drawTitle(ctx, g) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, 'rgba(10,16,34,0.25)');
  grad.addColorStop(0.55, 'rgba(10,16,34,0.55)');
  grad.addColorStop(1, 'rgba(8,12,22,0.88)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = '700 76px Georgia, serif'; ctx.fillStyle = '#ffe9a8';
  ctx.shadowColor = 'rgba(255,170,60,0.65)'; ctx.shadowBlur = 34;
  ctx.fillText('EMBERFALL VALE', VIEW_W / 2, 238);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 600 30px Georgia, serif'; ctx.fillStyle = '#f2d492';
  ctx.fillText('— The Lantern Road —', VIEW_W / 2, 288);
  ctx.font = '20px Georgia, serif'; ctx.fillStyle = '#f2ead2';
  ctx.fillText('An open world of pine woods, amber dunes, frost peaks and a mirror lake.', VIEW_W / 2, 348);
  ctx.fillText('Ride the Lantern Road, help the vale folk, and relight the four shrines', VIEW_W / 2, 380);
  ctx.fillText('before the wolves own the night.', VIEW_W / 2, 410);
  panel(ctx, VIEW_W / 2 - 330, 452, 660, 150, 0.82);
  ctx.font = '600 18px Georgia, serif'; ctx.fillStyle = '#fff6dd';
  ctx.fillText('WASD / arrows — walk the vale        Shift — sprint', VIEW_W / 2, 492);
  ctx.fillText('E — talk · gather · light shrines        F — mount your horse', VIEW_W / 2, 524);
  ctx.fillText('Space — swing        M — map & route        H — potion', VIEW_W / 2, 556);
  const pulse = 0.75 + 0.25 * Math.sin(g.time * 3.4);
  ctx.globalAlpha = pulse;
  ctx.font = '700 28px Georgia, serif'; ctx.fillStyle = '#ffd94a';
  ctx.fillText('Press ENTER to begin in Lanternford', VIEW_W / 2, 672);
  ctx.globalAlpha = 1;
}

export function drawWin(ctx, g) {
  ctx.fillStyle = 'rgba(10,14,28,0.72)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = '64px Georgia, serif'; ctx.fillStyle = '#ffd94a';
  ctx.fillText('✦ ✦ ✦ ✦', VIEW_W / 2, 196);
  ctx.font = '700 58px Georgia, serif'; ctx.fillStyle = '#ffe9a8';
  ctx.shadowColor = 'rgba(255,170,60,0.7)'; ctx.shadowBlur = 30;
  ctx.fillText('THE ROAD BURNS BRIGHT', VIEW_W / 2, 278);
  ctx.shadowBlur = 0;
  ctx.font = '21px Georgia, serif'; ctx.fillStyle = '#f2ead2';
  ctx.fillText('All four lantern shrines are lit. Travellers cross Emberfall Vale safely again,', VIEW_W / 2, 332);
  ctx.fillText('and Elder Maren names you Lanternkeeper of the vale.', VIEW_W / 2, 364);
  panel(ctx, VIEW_W / 2 - 280, 404, 560, 190, 0.88);
  ctx.font = '600 20px Georgia, serif'; ctx.fillStyle = '#fff6dd';
  const mins = Math.floor(g.elapsed / 60), secs = Math.floor(g.elapsed % 60);
  ctx.fillText(`Shrines lit: ${g.quests.shrinesLit} / 4      Side quests: ${g.quests.completed}`, VIEW_W / 2, 452);
  ctx.fillText(`Coins: ${g.inv.coins}      Wolves driven off: ${g.wolvesDown}`, VIEW_W / 2, 490);
  ctx.fillText(`Time: ${mins}m ${String(secs).padStart(2, '0')}s`, VIEW_W / 2, 528);
  ctx.font = '700 30px Georgia, serif'; ctx.fillStyle = '#ffd94a';
  ctx.fillText(`Score: ${finalScore(g.quests, g.inv, g.elapsed).toLocaleString('en-US')}`, VIEW_W / 2, 572);
  ctx.font = '700 22px Georgia, serif'; ctx.fillStyle = '#ffe9a8';
  ctx.fillText('Press ENTER to keep exploring — or R for a new journey', VIEW_W / 2, 668);
}

export function drawDeath(ctx, g) {
  ctx.fillStyle = 'rgba(24,8,10,0.72)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = '700 54px Georgia, serif'; ctx.fillStyle = '#f0b8a8';
  ctx.fillText('The lantern gutters…', VIEW_W / 2, 340);
  ctx.font = '21px Georgia, serif'; ctx.fillStyle = '#f2ead2';
  ctx.fillText('Wren drags you back to Lanternford. The shrines you lit stay lit.', VIEW_W / 2, 396);
  ctx.font = '700 24px Georgia, serif'; ctx.fillStyle = '#ffd94a';
  ctx.fillText('Press ENTER to wake in the village', VIEW_W / 2, 472);
}
