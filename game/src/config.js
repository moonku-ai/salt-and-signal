// config.js — board geometry, terrain table and class definitions for Salt & Signal.
export const COLS = 11;
export const ROWS = 8;
export const TILE = 80;
export const BOARD_W = COLS * TILE + 16;
export const BOARD_H = ROWS * TILE;

// Terrain: moveCost = movement points to enter (99 = blocked),
// cover = hit-chance penalty for attackers shooting a unit standing here,
// def = flat damage reduction, rangeBonus = extra attack range from high ground.
export const TERRAIN = {
  '.': { name: 'Boardwalk', moveCost: 1, cover: 0, def: 0, rangeBonus: 0, color: '#a3805a', edge: '#6e5436' },
  '~': { name: 'Shallows', moveCost: 2, cover: 0, def: 0, rangeBonus: 0, color: '#1d5f73', edge: '#2a7d94' },
  'R': { name: 'Reef', moveCost: 2, cover: 20, def: 1, rangeBonus: 0, color: '#3f6b5e', edge: '#5d8f7a' },
  'K': { name: 'Kelp bed', moveCost: 1, cover: 30, def: 0, rangeBonus: 0, color: '#1e5c46', edge: '#2f7d5c' },
  '^': { name: 'High rock', moveCost: 2, cover: 10, def: 1, rangeBonus: 1, color: '#6d6257', edge: '#8d8172' },
  'L': { name: 'Lantern shrine', moveCost: 1, cover: 10, def: 0, rangeBonus: 0, color: '#7a5a22', edge: '#c9973f', heal: 4 },
  '#': { name: 'Wreck hull', moveCost: 99, cover: 0, def: 0, rangeBonus: 0, color: '#4c3a28', edge: '#2e2115' },
};

// Unit classes. Heroes first, then the Rustfleet. glyph = silhouette drawn on canvas,
// face = turn-order chip, ability = the class signature move.
export const CLASSES = {
  warden:   { name: 'Warden',        side: 'hero', face: '🛡', glyph: 'spear',  hp: 30, atk: 9,  def: 4, move: 4, range: 1, speed: 6,  hit: 90,
              ability: { name: 'Shield Wall', desc: 'Guard: +4 DEF and taunt until next turn', cost: 2 } },
  keeper:   { name: 'Lantern Keeper',side: 'hero', face: '🏮', glyph: 'lantern',hp: 22, atk: 7,  def: 2, move: 4, range: 2, speed: 8,  hit: 85,
              ability: { name: 'Kindle', desc: 'Heal an ally in range 3 for 10 HP', cost: 3 } },
  tide:     { name: 'Tide Caller',   side: 'hero', face: '🌊', glyph: 'staff',  hp: 20, atk: 10, def: 1, move: 3, range: 3, speed: 5,  hit: 80,
              ability: { name: 'Riptide', desc: 'Push every adjacent enemy 1 tile + 4 dmg', cost: 3 } },
  gull:     { name: 'Gull Archer',   side: 'hero', face: '🏹', glyph: 'bow',    hp: 21, atk: 8,  def: 2, move: 5, range: 3, speed: 10, hit: 88,
              ability: { name: 'Pinning Shot', desc: 'Shot that roots the target (move 0)', cost: 3 } },
  crab:     { name: 'Crab Knight',   side: 'hero', face: '🦀', glyph: 'crab',   hp: 34, atk: 8,  def: 5, move: 3, range: 1, speed: 4,  hit: 88,
              ability: { name: 'Snap Counter', desc: 'Counterattack at full power this round', cost: 2 } },
  raider:   { name: 'Rust Raider',   side: 'foe',  face: '🪓', glyph: 'axe',    hp: 24, atk: 8,  def: 2, move: 4, range: 1, speed: 7,  hit: 85,
              ability: { name: 'Hook', desc: 'Drags the target 1 tile closer', cost: 3 } },
  gunner:   { name: 'Bilge Gunner',  side: 'foe',  face: '🔫', glyph: 'gun',    hp: 19, atk: 9,  def: 1, move: 3, range: 3, speed: 6,  hit: 78,
              ability: { name: 'Scatter', desc: 'Hits the target and neighbours for 5', cost: 3 } },
  brute:    { name: 'Drowned Brute', side: 'foe',  face: '⚓', glyph: 'anchor', hp: 40, atk: 11, def: 3, move: 3, range: 1, speed: 3,  hit: 82,
              ability: { name: 'Slam', desc: 'Heavy blow, pushes target back', cost: 3 } },
  witch:    { name: 'Eel Witch',     side: 'foe',  face: '🐍', glyph: 'eel',    hp: 18, atk: 10, def: 1, move: 4, range: 2, speed: 9,  hit: 84,
              ability: { name: 'Static Coil', desc: 'Zaps and drains 2 energy', cost: 3 } },
  captain:  { name: 'Capt. Verdigris',side: 'foe', face: '☠', glyph: 'captain',hp: 48, atk: 12, def: 4, move: 4, range: 2, speed: 8,  hit: 90,
              ability: { name: 'Broadside', desc: 'Cannon fire on every hero in range 3', cost: 4 } },
};

export const HERO_NAMES = { warden: 'Bram', keeper: 'Sella', tide: 'Maris', gull: 'Pip', crab: 'Old Nacre' };
