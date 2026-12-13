// render.js — canvas board: terrain, move/attack overlays, unit silhouettes, effects.
import { COLS, ROWS, TILE, TERRAIN, CLASSES } from './config.js';
import { G, currentUnit, reachableTiles, terrainAt, tileChar, effectiveRange, dist } from './state.js';

const OX = 8, OY = 0;
export const tileCenter = (x, y) => [OX + x * TILE + TILE / 2, OY + y * TILE + TILE / 2];
export function pixelToTile(px, py) {
  const x = Math.floor((px - OX) / TILE), y = Math.floor((py - OY) / TILE);
  return (x >= 0 && y >= 0 && x < COLS && y < ROWS) ? { x, y } : null;
}

function hash(x, y) { let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; }

function drawTerrain(ctx, x, y, t) {
  const ch = tileChar(x, y), ter = TERRAIN[ch];
  const px = OX + x * TILE, py = OY + y * TILE;
  ctx.fillStyle = ter.color; ctx.fillRect(px, py, TILE, TILE);
  const r = hash(x, y);
  if (ch === '.') { // boardwalk planks
    ctx.strokeStyle = '#00000033'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px, py + i * 20); ctx.lineTo(px + TILE, py + i * 20); ctx.stroke(); }
    ctx.fillStyle = '#5d4630'; ctx.fillRect(px + 6 + r * 60, py + 8, 4, 4); ctx.fillRect(px + 10 + r * 50, py + 62, 4, 4);
  } else if (ch === '~' || ch === 'K') { // animated water / kelp
    ctx.strokeStyle = ch === '~' ? '#7fd4e655' : '#57c78566'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const wy = py + 18 + i * 22 + Math.sin(t / 600 + x + i) * 3;
      ctx.beginPath(); ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + 28, wy - 7, px + 44, wy); ctx.quadraticCurveTo(px + 60, wy + 7, px + 72, wy); ctx.stroke();
    }
    if (ch === 'K') { ctx.fillStyle = '#2f7d5c'; for (let i = 0; i < 5; i++) { const kx = px + 12 + hash(x + i, y) * 56; ctx.beginPath(); ctx.ellipse(kx, py + 58, 6, 16, 0.3, 0, 7); ctx.fill(); } }
  } else if (ch === 'R') {
    ctx.fillStyle = '#8fb8a4';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(px + 16 + hash(x, y + i) * 48, py + 18 + hash(x + i, y) * 44, 8 + hash(i, x) * 7, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#e88ca0'; ctx.beginPath(); ctx.arc(px + 24 + r * 30, py + 30, 5, 0, 7); ctx.fill();
  } else if (ch === '^') {
    ctx.fillStyle = '#57504a'; ctx.beginPath();
    ctx.moveTo(px + 8, py + 68); ctx.lineTo(px + 34, py + 14); ctx.lineTo(px + 52, py + 40); ctx.lineTo(px + 66, py + 22); ctx.lineTo(px + 74, py + 68); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a89a86'; ctx.beginPath(); ctx.moveTo(px + 34, py + 14); ctx.lineTo(px + 44, py + 30); ctx.lineTo(px + 30, py + 32); ctx.closePath(); ctx.fill();
  } else if (ch === 'L') {
    const lit = G.litShrines.has(x + ',' + y);
    const glow = ctx.createRadialGradient(px + 40, py + 36, 4, px + 40, py + 36, 52);
    glow.addColorStop(0, lit ? '#ffe9a8cc' : '#ffd98a55'); glow.addColorStop(1, '#ffd98a00');
    ctx.fillStyle = glow; ctx.fillRect(px - 12, py - 12, TILE + 24, TILE + 24);
    ctx.fillStyle = '#3a2c18'; ctx.fillRect(px + 36, py + 34, 8, 34);
    ctx.fillStyle = lit ? '#fff3c4' : '#c9973f'; ctx.fillRect(px + 29, py + 14, 22, 24);
    ctx.strokeStyle = '#3a2c18'; ctx.lineWidth = 3; ctx.strokeRect(px + 29, py + 14, 22, 24);
    ctx.fillStyle = '#7c5510'; ctx.beginPath(); ctx.moveTo(px + 25, py + 14); ctx.lineTo(px + 40, py + 4); ctx.lineTo(px + 55, py + 14); ctx.closePath(); ctx.fill();
  } else if (ch === '#') {
    ctx.fillStyle = '#5d4630'; ctx.fillRect(px + 4, py + 10, TILE - 8, TILE - 16);
    ctx.strokeStyle = '#2e2115'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px + 6, py + 22 + i * 14); ctx.lineTo(px + TILE - 6, py + 16 + i * 14); ctx.stroke(); }
    ctx.strokeStyle = '#8a6b45'; ctx.beginPath(); ctx.moveTo(px + 40, py + 8); ctx.lineTo(px + 40, py + 66); ctx.stroke();
  }
  ctx.strokeStyle = '#0000002e'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

const CLOAK = { warden: '#2e6da4', keeper: '#d99a2b', tide: '#1f9e8f', gull: '#7fb069', crab: '#c75146',
  raider: '#8c3b2e', gunner: '#5b4a68', brute: '#3d5a52', witch: '#4a7c59', captain: '#6d2e46' };

function drawUnit(ctx, u, t) {
  const [cx, cy] = tileCenter(u.px, u.py);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(1.18, 1.18); ctx.translate(-cx, -cy);
  const bob = Math.sin(t / 420 + u.id * 1.7) * 2;
  const foe = u.side === 'foe';
  ctx.fillStyle = '#00000055'; ctx.beginPath(); ctx.ellipse(cx, cy + 26, 24, 8, 0, 0, 7); ctx.fill();
  // team ring
  ctx.strokeStyle = foe ? '#ff7a5c' : '#7fe0c3'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy + 25, 26, 10, 0, 0, 7); ctx.stroke();
  const body = u.flash > 0.4 ? '#ffffff' : CLOAK[u.cls];
  ctx.fillStyle = body;
  ctx.beginPath(); // cloak / hull silhouette, distinct per class family
  if (u.cls === 'crab' || u.cls === 'brute') {
    ctx.ellipse(cx, cy + 8 + bob, 27, 19, 0, 0, 7);
  } else if (u.cls === 'captain' || u.cls === 'warden') {
    ctx.moveTo(cx - 20, cy + 26); ctx.lineTo(cx - 13, cy - 16 + bob); ctx.lineTo(cx + 13, cy - 16 + bob); ctx.lineTo(cx + 20, cy + 26); ctx.closePath();
  } else {
    ctx.moveTo(cx - 16, cy + 26); ctx.quadraticCurveTo(cx, cy - 26 + bob, cx + 16, cy + 26); ctx.closePath();
  }
  ctx.fill(); ctx.strokeStyle = '#00000066'; ctx.lineWidth = 2; ctx.stroke();
  // head + hat/helm
  ctx.fillStyle = foe ? '#c9b8a3' : '#f2c99a';
  ctx.beginPath(); ctx.arc(cx, cy - 18 + bob, 11, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = body;
  if (u.cls === 'gull' || u.cls === 'keeper') { ctx.beginPath(); ctx.ellipse(cx, cy - 27 + bob, 15, 6, 0, 0, 7); ctx.fill(); }
  else if (u.cls === 'captain') { ctx.fillRect(cx - 15, cy - 32 + bob, 30, 9); ctx.fillStyle = '#ffd98a'; ctx.fillRect(cx - 3, cy - 30 + bob, 6, 6); }
  else if (u.cls === 'witch') { ctx.beginPath(); ctx.moveTo(cx - 13, cy - 24 + bob); ctx.lineTo(cx + 4, cy - 46 + bob); ctx.lineTo(cx + 13, cy - 24 + bob); ctx.closePath(); ctx.fill(); }
  else { ctx.beginPath(); ctx.arc(cx, cy - 21 + bob, 12, Math.PI, 0); ctx.fill(); }
  // weapon glyph — silhouette tells the class at a glance
  ctx.strokeStyle = '#f3e9d2'; ctx.fillStyle = '#f3e9d2'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  const wx = cx + 20, wy = cy + bob;
  const glyph = CLASSES[u.cls].glyph;
  ctx.beginPath();
  if (glyph === 'spear') { ctx.moveTo(wx, wy + 24); ctx.lineTo(wx, wy - 30); ctx.moveTo(wx - 6, wy - 22); ctx.lineTo(wx, wy - 34); ctx.lineTo(wx + 6, wy - 22); }
  else if (glyph === 'bow') { ctx.arc(wx, wy, 18, -1.2, 1.2); ctx.moveTo(wx + 6, wy - 17); ctx.lineTo(wx + 6, wy + 17); }
  else if (glyph === 'axe') { ctx.moveTo(wx, wy + 20); ctx.lineTo(wx, wy - 18); ctx.moveTo(wx, wy - 18); ctx.quadraticCurveTo(wx + 16, wy - 10, wx, wy + 2); }
  else if (glyph === 'gun') { ctx.moveTo(wx - 8, wy); ctx.lineTo(wx + 16, wy - 6); ctx.moveTo(wx, wy); ctx.lineTo(wx - 2, wy + 10); }
  else if (glyph === 'anchor') { ctx.moveTo(wx, wy - 20); ctx.lineTo(wx, wy + 18); ctx.moveTo(wx - 12, wy + 6); ctx.quadraticCurveTo(wx, wy + 24, wx + 12, wy + 6); }
  else if (glyph === 'staff' || glyph === 'eel') { ctx.moveTo(wx, wy + 22); ctx.quadraticCurveTo(wx + 12, wy, wx, wy - 24); }
  else if (glyph === 'crab') { ctx.arc(cx - 28, cy + bob, 10, 0, 7); ctx.moveTo(cx + 38, cy + bob); ctx.arc(cx + 28, cy + bob, 10, 0, 7); }
  else if (glyph === 'captain') { ctx.moveTo(wx - 6, wy + 14); ctx.lineTo(wx + 14, wy - 14); }
  ctx.stroke();
  if (glyph === 'lantern') {
    const glow = ctx.createRadialGradient(wx, wy - 6, 2, wx, wy - 6, 30);
    glow.addColorStop(0, '#ffe9a8'); glow.addColorStop(1, '#ffd98a00');
    ctx.fillStyle = glow; ctx.fillRect(wx - 30, wy - 36, 60, 60);
    ctx.fillStyle = '#fff3c4'; ctx.fillRect(wx - 7, wy - 16, 14, 18);
    ctx.strokeStyle = '#3a2c18'; ctx.lineWidth = 2; ctx.strokeRect(wx - 7, wy - 16, 14, 18);
  }
  if (u.guarding) { ctx.strokeStyle = '#9be7ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy + 2, 30, -0.6, 2.2); ctx.stroke(); }
  if (u.rooted) { ctx.strokeStyle = '#c9a2ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 18, cy + 26); ctx.lineTo(cx + 18, cy + 26); ctx.stroke(); }
  // HP bar + energy pips + name
  const bw = 52, bx = cx - bw / 2, by = cy - 44 + bob;
  ctx.fillStyle = '#07151ccc'; ctx.fillRect(bx - 1, by - 1, bw + 2, 9);
  ctx.fillStyle = u.hp / u.maxHp > 0.35 ? '#57c785' : '#e4572e';
  ctx.fillRect(bx, by, bw * Math.max(0, u.hp / u.maxHp), 7);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 10px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(`${u.hp}`, cx, by + 7);
  for (let i = 0; i < u.maxEnergy; i++) {
    ctx.fillStyle = i < u.energy ? '#9be7ff' : '#33505e';
    ctx.beginPath(); ctx.arc(cx - 16 + i * 8, by + 14, 3, 0, 7); ctx.fill();
  }
  ctx.font = 'bold 12px Georgia'; ctx.fillStyle = '#fff8e6';
  ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
  ctx.fillText(u.name, cx, cy + 40);
  ctx.shadowBlur = 0;
  ctx.restore();
}

export function drawBoard(ctx, t) {
  ctx.save();
  if (G.shake > 0.2) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  ctx.fillStyle = '#0e3547'; ctx.fillRect(0, 0, 896, 640);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrain(ctx, x, y, t);
  const cur = currentUnit();
  // overlays for the acting hero: blue move tiles, red attackable foes
  if (cur && cur.side === 'hero' && G.screen === 'play' && !G.busy) {
    if (!cur.moved && G.mode === 'move') {
      const { tiles } = reachableTiles(cur);
      for (const k of tiles.keys()) {
        const [x, y] = k.split(',').map(Number);
        ctx.fillStyle = '#2fa8e04d'; ctx.fillRect(OX + x * TILE + 3, OY + y * TILE + 3, TILE - 6, TILE - 6);
        ctx.strokeStyle = '#bfe9ff'; ctx.lineWidth = 2; ctx.strokeRect(OX + x * TILE + 3, OY + y * TILE + 3, TILE - 6, TILE - 6);
      }
    }
    if (!cur.acted) {
      for (const foe of G.units.filter(u => !u.dead && u.side === 'foe' && dist(cur, u) <= effectiveRange(cur))) {
        ctx.strokeStyle = '#ff5c39'; ctx.lineWidth = 4;
        ctx.strokeRect(OX + foe.x * TILE + 4, OY + foe.y * TILE + 4, TILE - 8, TILE - 8);
        ctx.fillStyle = '#ff5c3933'; ctx.fillRect(OX + foe.x * TILE + 4, OY + foe.y * TILE + 4, TILE - 8, TILE - 8);
      }
    }
    const [cx, cy] = tileCenter(cur.x, cur.y);
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy + 2, 34 + Math.sin(t / 200) * 3, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffd98a'; ctx.beginPath();
    ctx.moveTo(cx - 9, cy - 58); ctx.lineTo(cx + 9, cy - 58); ctx.lineTo(cx, cy - 46); ctx.closePath(); ctx.fill();
  }
  if (G.hover) {
    ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 2;
    ctx.strokeRect(OX + G.hover.x * TILE + 1, OY + G.hover.y * TILE + 1, TILE - 2, TILE - 2);
  }
  // keyboard cursor
  ctx.strokeStyle = '#ffe9b8'; ctx.setLineDash([6, 5]); ctx.lineWidth = 2;
  ctx.strokeRect(OX + G.cursor.x * TILE + 6, OY + G.cursor.y * TILE + 6, TILE - 12, TILE - 12);
  ctx.setLineDash([]);
  const sorted = [...G.units].filter(u => !u.dead).sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, u, t);
  for (const p of G.particles) {
    ctx.fillStyle = p.color; ctx.globalAlpha = Math.max(0, 1 - p.t);
    ctx.beginPath(); ctx.arc(OX + p.x * TILE, OY + p.y * TILE, 4, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 19px Georgia'; ctx.textAlign = 'center';
  for (const f of G.floaters) {
    const [cx, cy] = tileCenter(f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
    ctx.fillStyle = f.color; ctx.shadowColor = '#000'; ctx.shadowBlur = 5;
    ctx.fillText(f.text, cx, cy - 48 - f.t * 34);
  }
  ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  ctx.restore();
}
