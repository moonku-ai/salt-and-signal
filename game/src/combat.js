// combat.js — hit/damage forecast, attacks, counterattacks, abilities, status effects.
import { CLASSES } from './config.js';
import { G, rng, terrainAt, dist, effectiveRange, logLine, unitAt, inBoard, tileChar } from './state.js';
import { sfx } from './audio.js';

export function forecast(att, def) {
  const cover = terrainAt(def.x, def.y).cover;
  const highBonus = terrainAt(att.x, att.y).rangeBonus ? 10 : 0;
  const hitChance = Math.max(30, Math.min(98, att.hit - cover + highBonus));
  const guardDef = def.guarding ? 4 : 0;
  const damage = Math.max(1, att.atk - def.def - terrainAt(def.x, def.y).def - guardDef);
  const canCounter = !def.dead && dist(att, def) <= effectiveRange(def);
  const counterDamage = canCounter
    ? Math.max(1, Math.floor((def.atk - att.def - terrainAt(att.x, att.y).def) * (def.cls === 'crab' && def.guarding ? 1 : 0.6)))
    : 0;
  return { hitChance, damage, cover, canCounter, counterDamage, lethal: damage >= def.hp };
}

export function addFloater(u, text, color) {
  G.floaters.push({ x: u.x, y: u.y, text, color, t: 0 });
}
export function burst(u, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, s = 0.5 + rng() * 2.2;
    G.particles.push({ x: u.x + 0.5, y: u.y + 0.5, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, t: 0, color });
  }
}

function dealDamage(target, amount, sourceName) {
  target.hp -= amount; target.flash = 1;
  addFloater(target, '-' + amount, '#ff9d7a');
  burst(target, '#ffb199');
  if (target.hp <= 0 && !target.dead) {
    target.dead = true; target.hp = 0;
    logLine(`💀 ${target.name} (${CLASSES[target.cls].name}) is down!`);
    burst(target, '#ffd98a', 30); sfx('die');
  } else if (amount > 0) {
    logLine(`${sourceName} hits ${target.name} for ${amount}.`);
  }
}

export function performAttack(att, def, opts = {}) {
  const f = forecast(att, def);
  att.acted = true;
  const roll = Math.floor(rng() * 100) + 1;
  sfx(att.range > 1 ? 'shoot' : 'hit');
  if (roll > f.hitChance) {
    addFloater(def, 'MISS', '#b9d6d2');
    logLine(`${att.name} misses ${def.name} — ${terrainAt(def.x, def.y).name.toLowerCase()} cover (${f.hitChance}% to hit, rolled ${roll}).`);
    return { hit: false };
  }
  const crit = roll <= 10;
  const dmg = crit ? Math.ceil(f.damage * 1.5) : f.damage;
  if (crit) addFloater(def, 'CRIT!', '#ffd98a');
  dealDamage(def, dmg, att.name);
  G.shake = Math.min(6, 2 + dmg / 3);
  if (!def.dead && f.canCounter && !opts.noCounter) {
    const cf = forecast(def, att);
    if (Math.floor(rng() * 100) + 1 <= cf.hitChance) {
      logLine(`↩ ${def.name} counterattacks!`);
      dealDamage(att, f.counterDamage, def.name);
    } else {
      addFloater(att, 'counter misses', '#b9d6d2');
    }
  }
  return { hit: true, damage: dmg };
}

function pushUnit(u, dx, dy) {
  const nx = u.x + dx, ny = u.y + dy;
  if (inBoard(nx, ny) && terrainAt(nx, ny).moveCost < 99 && !unitAt(nx, ny)) { u.x = nx; u.y = ny; return true; }
  return false;
}

// Returns true if the ability resolved (target may be null for self/area abilities).
export function performAbility(u, target) {
  const ab = CLASSES[u.cls].ability;
  if (u.energy < ab.cost) { logLine(`${u.name} needs ${ab.cost} energy for ${ab.name}.`); return false; }
  const spend = () => { u.energy -= ab.cost; u.acted = true; sfx('ability'); };
  switch (u.cls) {
    case 'warden': spend(); u.guarding = true; u.taunt = true;
      logLine(`🛡 ${u.name} raises Shield Wall — +4 DEF, enemies must face him.`); addFloater(u, 'GUARD', '#9be7ff'); return true;
    case 'crab': spend(); u.guarding = true;
      logLine(`🦀 ${u.name} braces — full-power counters this round.`); addFloater(u, 'BRACED', '#9be7ff'); return true;
    case 'keeper': {
      if (!target || target.side !== 'hero' || dist(u, target) > 3) return false;
      spend(); const healed = Math.min(10, target.maxHp - target.hp);
      target.hp += healed; addFloater(target, '+' + healed, '#8fe388'); burst(target, '#ffe9a8');
      logLine(`🏮 ${u.name} kindles ${target.name} for ${healed} HP.`); return true;
    }
    case 'tide': {
      spend(); let hitAny = false;
      for (const e of G.units.filter(v => !v.dead && v.side === 'foe' && dist(u, v) === 1)) {
        hitAny = true; pushUnit(e, Math.sign(e.x - u.x), Math.sign(e.y - u.y));
        dealDamage(e, 4, 'Riptide');
      }
      logLine(hitAny ? `🌊 Riptide shoves the Rustfleet back!` : `🌊 Riptide churns empty water.`);
      return true;
    }
    case 'gull': {
      if (!target || target.side !== 'foe' || dist(u, target) > effectiveRange(u)) return false;
      spend(); const r = performAttack(u, target, { noCounter: true });
      if (r.hit && !target.dead) { target.rooted = true; addFloater(target, 'ROOTED', '#c9a2ff'); logLine(`🏹 ${target.name} is pinned — cannot move next turn.`); }
      return true;
    }
    case 'raider': {
      if (!target || dist(u, target) > 2) return false;
      spend(); pushUnit(target, Math.sign(u.x - target.x), Math.sign(u.y - target.y));
      dealDamage(target, 3, 'Hook'); logLine(`🪝 ${u.name} hooks ${target.name} closer!`); return true;
    }
    case 'gunner': {
      if (!target || dist(u, target) > effectiveRange(u)) return false;
      spend();
      for (const v of G.units.filter(v => !v.dead && v.side === 'hero' && dist(target, v) <= 1)) dealDamage(v, 5, 'Scatter');
      logLine(`💥 Scatter fire shreds the boardwalk!`); return true;
    }
    case 'brute': {
      if (!target || dist(u, target) > 1) return false;
      spend(); dealDamage(target, Math.max(1, u.atk + 3 - target.def), 'Slam');
      if (!target.dead) pushUnit(target, Math.sign(target.x - u.x), Math.sign(target.y - u.y));
      return true;
    }
    case 'witch': {
      if (!target || dist(u, target) > 2) return false;
      spend(); target.energy = Math.max(0, target.energy - 2);
      dealDamage(target, 5, 'Static Coil'); logLine(`🐍 Static Coil drains ${target.name}'s energy.`); return true;
    }
    case 'captain': {
      spend();
      for (const v of G.units.filter(v => !v.dead && v.side === 'hero' && dist(u, v) <= 3)) dealDamage(v, 6, 'Broadside');
      G.shake = 7; logLine(`☠ BROADSIDE! Cannon fire rakes the coast road!`); return true;
    }
  }
  return false;
}

export function endOfUnitTurn(u) {
  // Lantern shrines heal whoever ends a turn on them; heroes light them for good.
  if (tileChar(u.x, u.y) === 'L' && !u.dead) {
    const healed = Math.min(4, u.maxHp - u.hp);
    if (healed > 0) { u.hp += healed; addFloater(u, '+' + healed, '#8fe388'); }
    if (u.side === 'hero' && !G.litShrines.has(u.x + ',' + u.y)) {
      G.litShrines.add(u.x + ',' + u.y);
      logLine(`🏮 ${u.name} lights a lantern shrine! (${G.litShrines.size} lit)`);
      burst(u, '#ffd98a', 24); sfx('ability');
    }
  }
  u.energy = Math.min(u.maxEnergy, u.energy + 1);
}
