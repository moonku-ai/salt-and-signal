// main.js — turn flow, input (mouse + keyboard), HUD panels, overlays, screenshot staging.
import { CLASSES } from './config.js';
import { MAPS } from './maps.js';
import { G, startMap, buildQueue, currentUnit, unitAt, reachableTiles, pathTo, dist,
         effectiveRange, terrainAt, logLine, checkEnd, alive } from './state.js';
import { forecast, performAttack, performAbility, endOfUnitTurn } from './combat.js';
import { planEnemyTurn, executeEnemyAction } from './ai.js';
import { drawBoard, pixelToTile } from './render.js';
import { ensureAudio, sfx } from './audio.js';

const $ = id => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d');
let undoState = null;

function refreshHUD() {
  const cur = currentUnit();
  $('objective').innerHTML = G.map
    ? `<b>${G.map.title}</b> · Round ${G.round}<br>${G.map.objective}` : '';
  $('turnOrder').innerHTML = G.queue.map((u, i) =>
    `<div class="chip ${u.side === 'foe' ? 'foe' : ''} ${i === G.turnIdx ? 'now' : ''} ${i < G.turnIdx || u.dead ? 'done' : ''}" title="${u.name}">
       <span class="face">${CLASSES[u.cls].face}</span>${u.name.split(' ')[0]}<br>${u.dead ? 'down' : u.hp + ' HP'}</div>`).join('');
  const shown = (G.hover && unitAt(G.hover.x, G.hover.y)) || cur;
  if (shown) {
    const c = CLASSES[shown.cls], ter = terrainAt(shown.x, shown.y);
    $('unitCard').innerHTML = `
      <div class="name">${c.face} ${shown.name} <span class="cls">${c.name} · Lv${shown.level}${shown.side === 'foe' ? ' · Rustfleet' : ''}</span></div>
      <div class="bar"><i style="width:${100 * shown.hp / shown.maxHp}%"></i></div>
      <div class="stats"><span>HP <b>${shown.hp}/${shown.maxHp}</b></span><span>ATK <b>${shown.atk}</b></span>
      <span>DEF <b>${shown.def}</b></span><span>MOVE <b>${shown.movePts}</b></span><span>RNG <b>${effectiveRange(shown)}</b></span></div>
      <div class="bar energy"><i style="width:${100 * shown.energy / shown.maxEnergy}%"></i></div>
      <div style="font-size:13px">✦ <b>${c.ability.name}</b> (${c.ability.cost}⚡) — ${c.ability.desc}<br>
      Standing on <b>${ter.name}</b>${ter.cover ? ` · ${ter.cover}% cover` : ''}${ter.def ? ` · +${ter.def} DEF` : ''}${ter.rangeBonus ? ' · +1 range, +10% hit' : ''}${ter.heal ? ' · heals 4/turn' : ''}</div>`;
  }
  const heroTurn = cur && cur.side === 'hero' && G.screen === 'play' && !G.busy;
  $('btnAttack').disabled = !heroTurn || cur.acted;
  $('btnAbility').disabled = !heroTurn || cur.acted || cur.energy < CLASSES[cur.cls].ability.cost;
  $('btnAbility').textContent = cur ? `✦ ${CLASSES[cur.cls].ability.name} (${CLASSES[cur.cls].ability.cost}⚡)` : '✦ Ability';
  $('btnWait').disabled = !heroTurn;
  $('btnUndo').disabled = !heroTurn || !undoState;
  $('btnEnd').disabled = !heroTurn;
  $('btnAttack').classList.toggle('armed', G.mode === 'attack');
  $('btnAbility').classList.toggle('armed', G.mode === 'ability');
  $('log').innerHTML = G.log.map(l => `<div>${l}</div>`).join('');
  updateForecast();
}

function updateForecast() {
  const cur = currentUnit();
  const hovered = G.hover && unitAt(G.hover.x, G.hover.y);
  const el = $('forecast');
  if (cur && cur.side === 'hero' && hovered && hovered.side === 'foe' && !cur.acted) {
    if (dist(cur, hovered) <= effectiveRange(cur)) {
      const f = forecast(cur, hovered);
      el.innerHTML = `<span class="big">${cur.name} → ${hovered.name}: ${f.damage} dmg · ${f.hitChance}% hit</span><br>
        ${f.cover ? `Cover on ${terrainAt(hovered.x, hovered.y).name} cuts hit chance by ${f.cover}%. ` : 'No cover. '}
        ${f.lethal ? '<b>Lethal!</b> ' : ''}${f.canCounter ? `Counterattack: ${f.counterDamage} dmg back.` : 'No counterattack at this range.'}`;
      return;
    }
    el.innerHTML = `${hovered.name} is out of range (${dist(cur, hovered)} tiles, range ${effectiveRange(cur)}). Move closer — blue tiles are reachable.`;
    return;
  }
  if (cur && cur.side === 'hero') {
    el.innerHTML = G.mode === 'ability'
      ? `✦ <b>${CLASSES[cur.cls].ability.name}</b>: ${CLASSES[cur.cls].ability.desc}. Click a valid target${['warden','crab','tide'].includes(cur.cls) ? ' (or press Ability again — it targets self/area)' : ''}.`
      : `${cur.name}'s turn. ${cur.moved ? '' : 'Click a <b>blue tile</b> to move. '}${cur.acted ? '' : 'Click a <b>red-outlined enemy</b> to attack.'} Hover foes for the forecast.`;
  } else if (cur) el.textContent = `${cur.name} (Rustfleet) is acting…`;
}

function showOverlay(html) { $('overlayCard').innerHTML = html; $('overlay').classList.add('show'); }
function hideOverlay() { $('overlay').classList.remove('show'); }

function titleScreen() {
  G.screen = 'title';
  showOverlay(`<h2>SALT &amp; SIGNAL</h2>
    <p>The Rustfleet is drowning the coast road, lantern by lantern. Lead five tide-wardens across
    three flooded battlefields — positioning, cover and initiative decide who keeps the light.</p>
    <p class="keys">Mouse: click blue tiles to move, red enemies to attack · Keys: arrows/WASD cursor, Enter confirm,
    A attack, Q ability, Space end turn · Terrain matters: kelp hides, reefs guard, high rock extends range, shrines heal.</p>
    <div class="row"><button class="primary" id="ovStart">⚔ Begin the campaign</button>
    <button id="ovHow">How to play</button></div>`);
  $('ovStart').onclick = () => { ensureAudio(); hideOverlay(); startMap(0); beginTurn(); };
  $('ovHow').onclick = howToPlay;
}

function howToPlay() {
  showOverlay(`<h2>How to play</h2>
    <p>Units act in <b>initiative order</b> (top-right). On a hero's turn: move once (blue tiles, terrain costs movement),
    then attack, use the class ability, or guard. Hover any enemy for the <b>combat forecast</b> — damage, hit chance,
    cover and counterattack — before you commit.</p>
    <p>🌊 Shallows cost 2 move · 🪸 Reef: 20% cover +1 DEF · 🌿 Kelp: 30% cover · ⛰ High rock: +1 range, +10% hit ·
    🏮 Lantern shrine: heals 4 and heroes light it. Energy builds each turn and pays for abilities.
    Win each map to advance; between battles your crew levels up.</p>
    <div class="row"><button class="primary" id="ovBack">Back</button></div>`);
  $('ovBack').onclick = () => { if (G.screen === 'play') hideOverlay(); else titleScreen(); };
}

function battleEnd(result) {
  G.screen = 'end'; sfx(result === 'win' ? 'win' : 'lose');
  if (result === 'lose') {
    showOverlay(`<h2>The lanterns go dark</h2><p>Your crew is scattered to the shallows on ${G.map.title}.</p>
      <div class="row"><button class="primary" id="ovRetry">↻ Retry this battle</button>
      <button id="ovTitle">Title</button></div>`);
    $('ovRetry').onclick = () => { hideOverlay(); startMap(G.mapIndex); beginTurn(); };
    $('ovTitle').onclick = titleScreen;
    return;
  }
  if (G.mapIndex >= MAPS.length - 1) {
    showOverlay(`<h2>🏮 The coast road burns bright</h2>
      <p>Captain Verdigris' bell sinks silent. Every lantern from Gullspit to the Verdigris wreck is lit,
      and the tide-wardens walk home over shining boardwalks. <b>Campaign complete in ${G.round} rounds.</b></p>
      <div class="row"><button class="primary" id="ovAgain">↻ Play again</button></div>`);
    $('ovAgain').onclick = () => { G.upgrades = {}; hideOverlay(); startMap(0); beginTurn(); };
    return;
  }
  showOverlay(`<h2>Victory — ${G.map.title}</h2>
    <p>The crew rests, mends sails and sharpens hooks. Everyone levels up: <b>+3 max HP, +1 ATK</b>.</p>
    <div class="row"><button class="primary" id="ovNext">Sail on: ${MAPS[G.mapIndex + 1].title} ▸</button></div>`);
  $('ovNext').onclick = () => {
    for (const cls of Object.keys(CLASSES)) if (CLASSES[cls].side === 'hero') {
      const up = G.upgrades[cls] || (G.upgrades[cls] = { hp: 0, atk: 0, level: 0 });
      up.hp += 3; up.atk += 1; up.level += 1;
    }
    hideOverlay(); startMap(G.mapIndex + 1); beginTurn();
  };
}

async function animateMove(u, path) {
  G.busy = true;
  for (const step of path) {
    const sx = u.px, sy = u.py;
    for (let i = 1; i <= 6; i++) { u.px = sx + (step.x - sx) * i / 6; u.py = sy + (step.y - sy) * i / 6; await frame(); }
    u.x = step.x; u.y = step.y; sfx('move');
  }
  u.px = u.x; u.py = u.y; G.busy = false;
}
const frame = () => new Promise(r => requestAnimationFrame(r));
const wait = ms => new Promise(r => setTimeout(r, ms));

async function beginTurn() {
  refreshHUD();
  const cur = currentUnit();
  if (!cur) { // round over
    G.round++; buildQueue();
    logLine(`— Round ${G.round} —`);
    for (const u of G.units) { u.guarding = false; u.taunt = false; }
    return beginTurn();
  }
  if (cur.dead) { G.turnIdx++; return beginTurn(); }
  cur.guarding = false; cur.taunt = false;
  undoState = null; G.mode = 'move';
  G.cursor = { x: cur.x, y: cur.y };
  if (cur.side === 'foe') {
    G.busy = true; refreshHUD();
    await wait(420);
    const plan = planEnemyTurn(cur);
    if (plan.dest && (plan.dest.x !== cur.x || plan.dest.y !== cur.y) && !cur.rooted) {
      const path = pathTo(cur, plan.dest.x, plan.dest.y);
      if (path.length) { cur.moved = true; await animateMove(cur, path); }
    }
    G.busy = true; refreshHUD();
    await wait(300);
    executeEnemyAction(cur, plan);
    cur.rooted = false;
    G.busy = false;
    await wait(380);
    finishTurn(cur);
  } else {
    sfx('turn');
    logLine(`▸ ${cur.name}'s turn (${CLASSES[cur.cls].name}).`);
    refreshHUD();
  }
}

function finishTurn(u) {
  endOfUnitTurn(u);
  const end = checkEnd();
  refreshHUD();
  if (end) { battleEnd(end); return; }
  G.turnIdx++;
  beginTurn();
}

async function heroClick(tile) {
  const cur = currentUnit();
  if (!cur || cur.side !== 'hero' || G.busy || G.screen !== 'play') return;
  ensureAudio();
  const clicked = unitAt(tile.x, tile.y);
  if (G.mode === 'ability') {
    if (performAbility(cur, clicked)) { G.mode = 'move'; afterHeroAction(cur); }
    else { logLine('That is not a valid ability target.'); refreshHUD(); }
    return;
  }
  if (clicked && clicked.side === 'foe' && !cur.acted && dist(cur, clicked) <= effectiveRange(cur)) {
    performAttack(cur, clicked);
    afterHeroAction(cur);
    return;
  }
  if (!cur.moved && !clicked) {
    const { tiles } = reachableTiles(cur);
    if (tiles.has(tile.x + ',' + tile.y)) {
      undoState = { x: cur.x, y: cur.y };
      const path = pathTo(cur, tile.x, tile.y);
      cur.moved = true;
      await animateMove(cur, path);
      logLine(`${cur.name} moves to ${terrainAt(cur.x, cur.y).name.toLowerCase()}.`);
      const end = checkEnd(); if (end) { battleEnd(end); return; }
      refreshHUD();
      return;
    }
  }
  refreshHUD();
}

function afterHeroAction(cur) {
  refreshHUD();
  const end = checkEnd();
  if (end) { battleEnd(end); return; }
  // A hero who has both moved and acted ends automatically after a beat.
  if (cur.moved && cur.acted) setTimeout(() => { if (currentUnit() === cur) finishTurn(cur); }, 650);
}

canvas.addEventListener('mousemove', e => {
  const r = canvas.getBoundingClientRect();
  G.hover = pixelToTile((e.clientX - r.left) * canvas.width / r.width, (e.clientY - r.top) * canvas.height / r.height);
  refreshHUD();
});
canvas.addEventListener('click', e => {
  const r = canvas.getBoundingClientRect();
  const tile = pixelToTile((e.clientX - r.left) * canvas.width / r.width, (e.clientY - r.top) * canvas.height / r.height);
  if (tile) { G.cursor = tile; heroClick(tile); }
});

$('btnAttack').onclick = () => { G.mode = G.mode === 'attack' ? 'move' : 'attack'; ensureAudio(); refreshHUD(); };
$('btnAbility').onclick = () => {
  const cur = currentUnit(); if (!cur) return;
  ensureAudio();
  if (['warden', 'crab', 'tide'].includes(cur.cls)) {
    if (performAbility(cur, null)) afterHeroAction(cur);
  } else { G.mode = G.mode === 'ability' ? 'move' : 'ability'; refreshHUD(); }
};
$('btnWait').onclick = () => {
  const cur = currentUnit(); if (!cur || cur.side !== 'hero') return;
  cur.guarding = true; cur.acted = true;
  logLine(`◷ ${cur.name} guards (+4 DEF vs attacks, weaker counters).`);
  finishTurn(cur);
};
$('btnUndo').onclick = () => {
  const cur = currentUnit();
  if (cur && undoState && !cur.acted) {
    cur.x = undoState.x; cur.y = undoState.y; cur.px = cur.x; cur.py = cur.y;
    cur.moved = false; undoState = null; refreshHUD();
  }
};
$('btnEnd').onclick = () => { const cur = currentUnit(); if (cur && cur.side === 'hero') finishTurn(cur); };
$('btnHelp').onclick = howToPlay;

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: null, arrowright: [1, 0], d: [1, 0] };
  if (k === 'a') { $('btnAttack').click(); return; }
  if (k === 'q') { $('btnAbility').click(); return; }
  if (k === ' ') { e.preventDefault(); $('btnEnd').click(); return; }
  if (k === 'enter') { heroClick({ ...G.cursor }); return; }
  const m = moves[k];
  if (m) {
    e.preventDefault();
    G.cursor.x = Math.max(0, Math.min(10, G.cursor.x + m[0]));
    G.cursor.y = Math.max(0, Math.min(7, G.cursor.y + m[1]));
    G.hover = { ...G.cursor };
    refreshHUD();
  }
});

// Screenshot staging: ?shot=cover|forecast|shrine|boss sets a real mid-battle state.
function stageShot(kind) {
  hideOverlay();
  if (kind === 'boss') { startMap(2); }
  else if (kind === 'shrine') { startMap(1); }
  else startMap(0);
  const byCls = c => G.units.find(u => u.cls === c);
  if (kind === 'cover' || kind === 'forecast') {
    // Mid-action: heroes advanced, one raider wounded, gull about to shoot the gunner.
    Object.assign(byCls('warden'), { x: 5, y: 3, px: 5, py: 3, hp: 24 });
    Object.assign(byCls('keeper'), { x: 4, y: 4, px: 4, py: 4, hp: 19, energy: 5 });
    Object.assign(byCls('gull'), { x: 6, y: 2, px: 6, py: 2 });
    Object.assign(byCls('tide'), { x: 4, y: 2, px: 4, py: 2, energy: 4 });
    const raiders = G.units.filter(u => u.cls === 'raider');
    Object.assign(raiders[0], { x: 7, y: 3, px: 7, py: 3, hp: 13 });
    Object.assign(raiders[1], { x: 8, y: 5, px: 8, py: 5, hp: 24 });
    Object.assign(byCls('gunner'), { x: 8, y: 2, px: 8, py: 2, hp: 15 });
    Object.assign(byCls('witch'), { x: 8, y: 1, px: 8, py: 1 });
    G.round = 3;
    G.queue.sort((a, b) => (a.cls === 'gull' ? -1 : b.cls === 'gull' ? 1 : b.speed - a.speed));
    G.turnIdx = 0;
    G.hover = { x: 8, y: 2 }; G.cursor = { x: 8, y: 2 };
    G.log = ['▸ Pip\'s turn (Gull Archer).', '🛡 Bram raises Shield Wall — +4 DEF, enemies must face him.',
      'Bram hits Rust Raider for 7.', '🏮 Sella lights a lantern shrine! (1 lit)', '— Round 3 —'];
    G.litShrines.add('4,3');
  } else if (kind === 'shrine') {
    Object.assign(byCls('keeper'), { x: 5, y: 1, px: 5, py: 1, energy: 5 });
    Object.assign(byCls('warden'), { x: 4, y: 3, px: 4, py: 3, hp: 21, guarding: true });
    Object.assign(byCls('crab'), { x: 5, y: 4, px: 5, py: 4, hp: 29 });
    Object.assign(byCls('gull'), { x: 3, y: 2, px: 3, py: 2 });
    Object.assign(byCls('tide'), { x: 3, y: 5, px: 3, py: 5 });
    Object.assign(byCls('brute'), { x: 7, y: 4, px: 7, py: 4, hp: 31 });
    G.round = 2; G.litShrines.add('5,1');
    G.queue.sort((a, b) => (a.cls === 'keeper' ? -1 : b.cls === 'keeper' ? 1 : b.speed - a.speed));
    G.turnIdx = 0; G.hover = { x: 4, y: 3 }; G.cursor = { x: 5, y: 1 };
    G.log = ['▸ Sella\'s turn (Lantern Keeper).', '🏮 Sella lights a lantern shrine! (1 lit)',
      'Eel Witch hits Bram for 5.', '🌊 Riptide shoves the Rustfleet back!', '— Round 2 —'];
  } else if (kind === 'boss') {
    Object.assign(byCls('warden'), { x: 6, y: 3, px: 6, py: 3, hp: 18, guarding: true });
    Object.assign(byCls('crab'), { x: 6, y: 5, px: 6, py: 5, hp: 26 });
    Object.assign(byCls('gull'), { x: 6, y: 2, px: 6, py: 2 });
    const bossRaiders = G.units.filter(u => u.cls === 'raider');
    Object.assign(bossRaiders[0], { x: 7, y: 1, px: 7, py: 1 });
    Object.assign(byCls('keeper'), { x: 4, y: 4, px: 4, py: 4, energy: 5 });
    Object.assign(byCls('tide'), { x: 5, y: 6, px: 5, py: 6, hp: 14 });
    Object.assign(byCls('captain'), { x: 8, y: 3, px: 8, py: 3, hp: 33 });
    G.round = 4; G.litShrines.add('5,2');
    G.queue.sort((a, b) => (a.cls === 'gull' ? -1 : b.cls === 'gull' ? 1 : b.speed - a.speed));
    G.turnIdx = 0; G.hover = { x: 8, y: 3 }; G.cursor = { x: 8, y: 3 };
    G.log = ['▸ Pip\'s turn (Gull Archer).', '☠ BROADSIDE! Cannon fire rakes the coast road!',
      'Old Nacre hits Drowned Brute for 5.', '🏮 Sella kindles Bram for 10 HP.', '— Round 4 —'];
  }
  G.screen = 'play'; G.busy = false;
  refreshHUD();
}

function loop(t) {
  for (const u of G.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - 0.04);
  G.shake *= 0.85;
  G.particles = G.particles.filter(p => (p.t += 0.03) < 1);
  for (const p of G.particles) { p.x += p.vx * 0.03; p.y += p.vy * 0.03; p.vy += 0.06; }
  G.floaters = G.floaters.filter(f => (f.t += 0.016) < 1.4);
  if (G.map) drawBoard(ctx, t);
  requestAnimationFrame(loop);
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);
else { startMap(0); G.screen = 'title'; titleScreen(); refreshHUD(); }
requestAnimationFrame(loop);
window.__saltSignal = { G, startMap, currentUnit, alive }; // playtest hook
