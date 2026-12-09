// Gold economy: drops on death, wave bonuses, transient gold event amounts.
// Headless: operates on plain state objects only.

import { CONFIG, GOBLIN_TYPES, ECONOMY } from '../config.js';
import { makeDrop } from './entities.js';

export function waveBonus(waveNumber) {
  return ECONOMY.waveBonusBase + waveNumber * ECONOMY.waveBonusPer;
}

// Auto-collects the goblin's gold and spawns a visual-only drop pop.
export function collectGoblinGold(state, goblin, idForDrop) {
  const value = GOBLIN_TYPES[goblin.type].gold;
  state.gold += value;
  state.drops.push(makeDrop(idForDrop(), goblin.x, goblin.y, value));
  return value;
}

// Decrements drop lifetimes and removes expired pops (visual-only).
export function stepDrops(state, dt) {
  for (let i = state.drops.length - 1; i >= 0; i -= 1) {
    const drop = state.drops[i];
    drop.life -= dt;
    if (drop.life <= 0) {
      state.drops.splice(i, 1);
    }
  }
}

export function hasGold(state, amount) {
  return state.gold >= amount;
}

export { CONFIG };
