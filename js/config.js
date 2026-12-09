// Central game configuration shared by engine and frontend.
// No DOM, no side effects: pure data.

export const CONFIG = {
  CANVAS_W: 1200, CANVAS_H: 600,
  GROUND_Y: 460,
  CASTLE_X: 150, SPAWN_X: 1130,
  TOTAL_WAVES: 10,
  CASTLE_MAX_HP: 500,
  START_GOLD: 100,
  WALL_COST: 60, WALL_MAX_HP: 150,
  TOWER_COST: 100, TOWER_MAX: 3, TOWER_RANGE: 260, TOWER_DAMAGE: 12, TOWER_COOLDOWN: 1.2,
  REPAIR_COST: 40, REPAIR_AMOUNT: 80,
  MELEE_RANGE: 34, ARCHER_RANGE: 190,
  DROP_LIFETIME: 0.9,
};

export const UNIT_TYPES = {
  lightCavalry:  { name: 'Light Cavalry',  cost: 50,  hp: 70,  damage: 9,  speed: 95, range: 34,  cooldown: 0.7, radius: 12 },
  mountedArcher: { name: 'Mounted Archer', cost: 75,  hp: 45,  damage: 8,  speed: 75, range: 190, cooldown: 1.0, radius: 11, ranged: true },
  heavyCavalry:  { name: 'Heavy Cavalry',  cost: 120, hp: 170, damage: 22, speed: 55, range: 34,  cooldown: 1.1, radius: 14 },
};

export const GOBLIN_TYPES = {
  infantry: { name: 'Goblin Infantry', hp: 45,  damage: 7,  speed: 60, range: 34,  cooldown: 0.9, radius: 11, gold: 5 },
  archer:   { name: 'Goblin Archer',   hp: 28,  damage: 6,  speed: 55, range: 170, cooldown: 1.3, radius: 10, gold: 8, ranged: true },
  siege:    { name: 'Siege Ram',       hp: 240, damage: 34, speed: 32,  cooldown: 1.6, radius: 20, gold: 25, siege: true },
};

// WAVES: array of 10 entries; each entry is an array of groups { type, count, interval }.
// interval = seconds between spawns inside a group; groups run sequentially
// (the first spawn of the next group happens one interval after the last spawn
// of the previous group). Siege rams first appear in wave 3; wave 10 is the finale.
export const WAVES = [
  // Wave 1 — small scouting force of infantry.
  [ { type: 'infantry', count: 6, interval: 1.6 } ],
  // Wave 2 — more infantry, first goblin archers.
  [ { type: 'infantry', count: 8, interval: 1.2 }, { type: 'archer', count: 3, interval: 1.8 } ],
  // Wave 3 — siege ram debut alongside infantry.
  [ { type: 'infantry', count: 6, interval: 1.1 }, { type: 'siege', count: 1, interval: 3.0 } ],
  // Wave 4 — mixed push with a second ram.
  [ { type: 'infantry', count: 8, interval: 1.0 }, { type: 'archer', count: 4, interval: 1.5 }, { type: 'siege', count: 1, interval: 3.0 } ],
  // Wave 5 — archer-heavy, two rams.
  [ { type: 'archer', count: 6, interval: 1.2 }, { type: 'infantry', count: 8, interval: 0.9 }, { type: 'siege', count: 2, interval: 4.0 } ],
  // Wave 6 — sustained infantry pressure.
  [ { type: 'infantry', count: 10, interval: 0.8 }, { type: 'siege', count: 2, interval: 3.5 }, { type: 'archer', count: 5, interval: 1.4 } ],
  // Wave 7 — ram column supported by infantry.
  [ { type: 'siege', count: 3, interval: 3.0 }, { type: 'infantry', count: 8, interval: 0.8 }, { type: 'archer', count: 6, interval: 1.2 } ],
  // Wave 8 — large combined assault.
  [ { type: 'infantry', count: 12, interval: 0.7 }, { type: 'archer', count: 8, interval: 1.0 }, { type: 'siege', count: 2, interval: 3.0 } ],
  // Wave 9 — heavy ram escort before the finale.
  [ { type: 'siege', count: 3, interval: 2.5 }, { type: 'infantry', count: 10, interval: 0.7 }, { type: 'archer', count: 8, interval: 1.0 } ],
  // Wave 10 — heavy finale: four rams and full infantry/archer support.
  [ { type: 'siege', count: 4, interval: 2.2 }, { type: 'infantry', count: 12, interval: 0.6 }, { type: 'archer', count: 8, interval: 0.9 } ],
];

export const ECONOMY = { waveBonusBase: 25, waveBonusPer: 10 }; // bonus = base + wave * per
