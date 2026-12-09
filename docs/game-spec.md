# Goblin Siege: Castle Defense — Game Spec & Architecture Contract

Browser tower-defense game. No build step, no dependencies, ES modules, runs from any static server (`python3 -m http.server`). UI language: English.

## Layers & ownership

| Layer | Owner | Paths |
|-------|-------|-------|
| Engine (headless logic) | Scultore | `js/config.js`, `js/engine/state.js`, `js/engine/entities.js`, `js/engine/combat.js`, `js/engine/waves.js`, `js/engine/economy.js`, `js/engine/game.js` |
| Frontend (render + UI) | Pittore | `index.html`, `css/style.css`, `js/render/renderer.js`, `js/render/sprites.js`, `js/render/hud.js`, `js/main.js` |

The engine never touches DOM/canvas/window. The frontend never mutates game state — it reads `game.state` and calls the Game API.

## Game flow

1. `menu` → player clicks Start → `build` (wave 1).
2. `build` phase: spend gold — recruit units (persist between waves), build wall (once), build tower (max 3), repair castle. Button "Start Wave".
3. `combat` phase: goblins spawn from the right and march to the castle. Player units intercept. Arrow towers auto-fire. Dead goblins drop gold (auto-collected). Wave cleared → wave bonus gold → back to `build` with next wave.
4. Castle HP ≤ 0 → `defeat`. Wave 10 cleared → `victory`.

## Combat model

- Side view, ground line `GROUND_Y`. Units move horizontally; small per-unit lane offset for depth.
- Melee range ~34px, archer range ~190px, tower range ~260px. Ranged attacks spawn projectiles that travel visually.
- Goblins target the castle (siege rams ignore units; if a wall exists, wall absorbs damage first).
- Player units target the nearest alive goblin; mounted archers keep their range.
- Cooldown-based attacks; `update(dt)` in seconds, deterministic given dt.

## Contract — constants (`js/config.js`, written by Scultore, read by Pittore)

```js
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

// WAVES: array of 10 entries; each entry is an array of groups { type, count, interval }
// (interval = seconds between spawns inside a group; groups run sequentially).
export const WAVES = [ /* 10 waves, escalating; siege appears wave 3+; wave 10 = finale */ ];

export const ECONOMY = { waveBonusBase: 25, waveBonusPer: 10 }; // bonus = base + wave * per
```

## Contract — state shape (`game.state`, single source of truth for the renderer)

```js
{
  phase: 'menu' | 'build' | 'combat' | 'victory' | 'defeat',
  gold: number,
  wave: number,               // 0 before first wave; during combat = wave being fought
  castle: { x, y, hp, maxHp },
  wall: null | { hp, maxHp },
  towers: [ { id, x, y, hp, maxHp, cooldown } ],
  units:  [ { id, side: 'player', type, x, y, hp, maxHp, cooldown } ],
  goblins:[ { id, type, x, y, hp, maxHp, cooldown } ],
  projectiles: [ { id, x, y, tx, ty, side, damage, speed, type: 'arrow' } ],
  drops: [ { id, x, y, value, life } ],   // visual-only gold pops, engine decrements life
  message: string | null,                 // transient UI message (set by engine, cleared by HUD after ~2.5s)
}
```

## Contract — Game API (`js/engine/game.js`)

```js
export class Game {
  constructor();            // phase = 'menu'
  start();                 // menu -> build, wave = 1
  recruit(typeId);         // build phase only; spends cost; returns boolean
  buildWall();             // build phase; only if no wall yet; returns boolean
  buildTower();            // build phase; max TOWER_MAX; returns boolean
  repairCastle();          // build phase; returns boolean
  startWave();             // build -> combat; spawns wave `wave`
  update(dt);              // seconds; advances simulation; handles phase transitions
  on(eventName, cb);       // events: 'phase' (phase string), 'message' (string), 'gold' (amount)
}
```

Wave cleared during combat → gold bonus, wave += 1, phase 'build' (or 'victory' if wave was TOTAL_WAVES). Castle hp ≤ 0 → 'defeat'.

## Economy

- Goblins drop gold on death: infantry 5, archer 8, siege 25 (auto-collected; `drops` entries are visual pops only).
- Wave bonus: `25 + wave * 10`.
- Start gold: 100.
