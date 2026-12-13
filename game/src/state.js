// state.js — game state, unit factory, initiative queue, movement ranges (Dijkstra).
import { COLS, ROWS, TERRAIN, CLASSES, HERO_NAMES } from './config.js';
import { MAPS } from './maps.js';

export const G = {
  screen: 'title', mapIndex: 0, map: null, units: [], queue: [], turnIdx: 0, round: 1,
  mode: 'move', hover: null, cursor: { x: 1, y: 3 }, log: [], busy: false,
  particles: [], floaters: [], shake: 0, litShrines: new Set(), upgrades: {},
  rngState: 1234567, startedAt: 0,
};

export function rng() { // mulberry32 — reproducible fights, seed shown in log
  G.rngState |= 0; G.rngState = (G.rngState + 0x6D2B79F5) | 0;
  let t = Math.imul(G.rngState ^ (G.rngState >>> 15), 1 | G.rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

let nextId = 1;
export function makeUnit(cls, x, y) {
  const c = CLASSES[cls];
  const up = G.upgrades[cls] || {};
  return {
    id: nextId++, cls, side: c.side, x, y, px: x, py: y,
    name: c.side === 'hero' ? HERO_NAMES[cls] : c.name,
    maxHp: c.hp + (up.hp || 0), hp: c.hp + (up.hp || 0),
    atk: c.atk + (up.atk || 0), def: c.def, movePts: c.move, range: c.range,
    speed: c.speed, hit: c.hit, energy: 3, maxEnergy: 5,
    moved: false, acted: false, guarding: false, rooted: false, taunt: false,
    flash: 0, dead: false, level: 1 + (up.level || 0),
  };
}

export function terrainAt(x, y) { return TERRAIN[G.map.grid[y][x]]; }
export function tileChar(x, y) { return G.map.grid[y][x]; }
export function unitAt(x, y) { return G.units.find(u => !u.dead && u.x === x && u.y === y); }
export function inBoard(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
export function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
export function effectiveRange(u) { return u.range + terrainAt(u.x, u.y).rangeBonus; }
export function currentUnit() { return G.queue[G.turnIdx] || null; }
export function alive(side) { return G.units.filter(u => !u.dead && u.side === side); }

export function logLine(text) { G.log.unshift(text); G.log = G.log.slice(0, 9); }

// Dijkstra over terrain costs; occupied tiles block, enemies also block passing.
export function reachableTiles(unit) {
  const budget = unit.rooted ? 0 : unit.movePts;
  const best = new Map(); const prev = new Map();
  const key = (x, y) => x + ',' + y;
  const open = [{ x: unit.x, y: unit.y, cost: 0 }];
  best.set(key(unit.x, unit.y), 0);
  while (open.length) {
    open.sort((a, b) => a.cost - b.cost);
    const cur = open.shift();
    if (cur.cost > best.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBoard(nx, ny)) continue;
      const t = terrainAt(nx, ny);
      if (t.moveCost >= 99) continue;
      const occ = unitAt(nx, ny);
      if (occ && occ.id !== unit.id) continue;
      const cost = cur.cost + t.moveCost;
      if (cost > budget) continue;
      if (cost < (best.get(key(nx, ny)) ?? Infinity)) {
        best.set(key(nx, ny), cost);
        prev.set(key(nx, ny), cur);
        open.push({ x: nx, y: ny, cost });
      }
    }
  }
  best.delete(key(unit.x, unit.y));
  return { tiles: best, prev };
}

export function pathTo(unit, tx, ty) {
  const { prev } = reachableTiles(unit);
  const path = []; let cur = { x: tx, y: ty };
  const key = (x, y) => x + ',' + y;
  while (cur && !(cur.x === unit.x && cur.y === unit.y)) {
    path.unshift({ x: cur.x, y: cur.y });
    cur = prev.get(key(cur.x, cur.y));
  }
  return path;
}

export function startMap(index) {
  G.mapIndex = index; G.map = MAPS[index];
  G.units = [
    ...G.map.heroes.map(([c, x, y]) => makeUnit(c, x, y)),
    ...G.map.foes.map(([c, x, y]) => makeUnit(c, x, y)),
  ];
  G.round = 1; G.litShrines = new Set(); G.log = []; G.mode = 'move';
  G.screen = 'play'; G.busy = false;
  buildQueue();
  logLine(G.map.intro);
  logLine(`⚔ ${G.map.title} — ${G.map.objective}.`);
}

export function buildQueue() {
  G.queue = G.units.filter(u => !u.dead)
    .sort((a, b) => b.speed - a.speed || (a.side === 'hero' ? -1 : 1) || a.id - b.id);
  G.turnIdx = 0;
  for (const u of G.queue) { u.moved = false; u.acted = false; }
}

export function checkEnd() {
  if (alive('foe').length === 0) return 'win';
  if (G.map.winWhen === 'shrines' && G.litShrines.size >= 2) return 'win';
  if (alive('hero').length === 0) return 'lose';
  return null;
}
