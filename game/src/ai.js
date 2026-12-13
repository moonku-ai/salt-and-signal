// ai.js — Rustfleet AI: pick a target (taunt first, then weakest reachable),
// move to the best tile (cover + range), use abilities when charged, else attack.
import { CLASSES } from './config.js';
import { G, alive, reachableTiles, dist, effectiveRange, terrainAt, logLine } from './state.js';
import { forecast, performAttack, performAbility } from './combat.js';

function scoreTile(u, x, y, target) {
  const d = Math.abs(x - target.x) + Math.abs(y - target.y);
  const range = u.range + terrainAt(x, y).rangeBonus;
  let score = -Math.abs(d - range) * 10;           // sit at ideal range
  score += terrainAt(x, y).cover / 4;              // prefer cover
  score += terrainAt(x, y).def * 3;
  if (d <= range) score += 50;                     // can attack from here
  if (d === 1 && u.range > 1) score -= 25;         // ranged units keep distance
  return score;
}

export function planEnemyTurn(u) {
  const heroes = alive('hero');
  if (!heroes.length) return { type: 'wait' };
  const taunter = heroes.find(h => h.taunt);
  const target = taunter || [...heroes].sort((a, b) => a.hp - b.hp)[0];
  const { tiles } = reachableTiles(u);
  let best = { x: u.x, y: u.y, score: scoreTile(u, u.x, u.y, target) };
  for (const k of tiles.keys()) {
    const [x, y] = k.split(',').map(Number);
    const s = scoreTile(u, x, y, target);
    if (s > best.score) best = { x, y, score: s };
  }
  return { type: 'act', target, dest: best };
}

export function executeEnemyAction(u, plan) {
  if (plan.type === 'wait') { logLine(`${u.name} waits.`); return; }
  const { target } = plan;
  const ab = CLASSES[u.cls].ability;
  const inRange = dist(u, target) <= effectiveRange(u);
  // Signature abilities when charged and sensible.
  if (u.energy >= ab.cost) {
    if (u.cls === 'captain' && alive('hero').some(h => dist(u, h) <= 3)) { performAbility(u, null); return; }
    if (u.cls === 'gunner' && inRange && alive('hero').filter(h => dist(target, h) <= 1).length >= 2) { performAbility(u, target); return; }
    if (u.cls === 'witch' && dist(u, target) <= 2) { performAbility(u, target); return; }
    if (u.cls === 'brute' && dist(u, target) === 1 && forecast(u, target).damage + 3 >= target.hp) { performAbility(u, target); return; }
    if (u.cls === 'raider' && dist(u, target) === 2) { performAbility(u, target); return; }
  }
  if (inRange) { performAttack(u, target); return; }
  u.guarding = true;
  logLine(`${u.name} advances and guards.`);
}
