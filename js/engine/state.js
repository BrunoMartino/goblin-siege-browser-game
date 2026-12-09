// Initial game state construction. Single source of truth for the renderer.
// Headless: no DOM, no canvas, no window.

import { CONFIG } from '../config.js';

export function createInitialState() {
  return {
    phase: 'menu',
    gold: CONFIG.START_GOLD,
    wave: 0, // 0 before first wave; during combat = wave being fought
    castle: {
      x: CONFIG.CASTLE_X,
      y: CONFIG.GROUND_Y,
      hp: CONFIG.CASTLE_MAX_HP,
      maxHp: CONFIG.CASTLE_MAX_HP,
    },
    wall: null,
    towers: [],
    units: [],
    goblins: [],
    projectiles: [],
    drops: [],
    message: null,
  };
}
