// Entity factories and deterministic per-unit lane geometry.
// Headless: plain data objects only.

import { CONFIG, UNIT_TYPES, GOBLIN_TYPES } from '../config.js';

// Engine-side layout constants (not part of the shared CONFIG contract).
const WALL_X = CONFIG.CASTLE_X + 150;
const TOWER_HP = 100;
const ARROW_SPEED = 420;
const TOWER_POSITIONS = [
  { x: 285, y: CONFIG.GROUND_Y },
  { x: 355, y: CONFIG.GROUND_Y },
  { x: 425, y: CONFIG.GROUND_Y },
];

// Small per-unit lane offset for visual depth; deterministic from the id.
export function laneY(id) {
  return CONFIG.GROUND_Y + ((id % 5) - 2) * 5;
}

export function makeUnit(id, typeId, x) {
  const type = UNIT_TYPES[typeId];
  return {
    id,
    side: 'player',
    type: typeId,
    x,
    y: laneY(id),
    hp: type.hp,
    maxHp: type.hp,
    cooldown: 0,
  };
}

export function makeGoblin(id, typeId, x) {
  const type = GOBLIN_TYPES[typeId];
  return {
    id,
    type: typeId,
    x,
    y: laneY(id),
    hp: type.hp,
    maxHp: type.hp,
    cooldown: 0,
  };
}

export function makeTower(id, slotIndex) {
  const position = TOWER_POSITIONS[slotIndex];
  return {
    id,
    x: position.x,
    y: position.y,
    hp: TOWER_HP,
    maxHp: TOWER_HP,
    cooldown: 0,
  };
}

export function makeProjectile(id, x, y, target, damage, side) {
  return {
    id,
    x,
    y,
    tx: target.x,
    ty: target.y,
    side,
    damage,
    speed: ARROW_SPEED,
    type: 'arrow',
  };
}

export function makeDrop(id, x, y, value) {
  return {
    id,
    x,
    y,
    value,
    life: CONFIG.DROP_LIFETIME,
  };
}

export { WALL_X, TOWER_HP };
