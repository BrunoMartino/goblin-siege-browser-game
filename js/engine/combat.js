// Combat simulation: movement, targeting, attacks, projectiles and deaths.
// Pure logic on plain state objects; deaths route through the context so the
// Game owns event emission and gold collection.
//
// Targeting rules (from the contract):
// - Player units and towers target the nearest alive goblin.
// - Goblins target the castle; if a wall exists, the wall absorbs damage first.
//   Siege rams ignore units (all goblins focus structures, never units).
// - Melee hits apply instantly; ranged attacks spawn traveling projectiles.

import { CONFIG, UNIT_TYPES, GOBLIN_TYPES } from '../config.js';
import { makeProjectile, WALL_X } from './entities.js';

const IMPACT_RADIUS = 24; // splash radius for arrow impact on arrival

export function stepCombat(state, dt, ctx) {
  stepProjectiles(state, dt, ctx);
  stepTowers(state, dt, ctx);
  stepPlayerUnits(state, dt, ctx);
  stepGoblins(state, dt, ctx);
}

// --- geometry helpers -------------------------------------------------------

function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function nearestGoblin(state, x, y, maxRange) {
  let best = null;
  let bestDist = Infinity;
  for (const goblin of state.goblins) {
    const d = distance(x, y, goblin.x, goblin.y);
    if (d < bestDist) {
      bestDist = d;
      best = goblin;
    }
  }
  if (best && bestDist <= maxRange) {
    return best;
  }
  return null;
}

function structureTarget(state) {
  // The wall absorbs damage first while it stands.
  if (state.wall) {
    return { x: WALL_X, y: CONFIG.GROUND_Y, isWall: true };
  }
  return { x: state.castle.x, y: state.castle.y, isWall: false };
}

// --- damage application and deaths ------------------------------------------

function damageGoblin(state, goblin, amount, ctx) {
  if (goblin.hp <= 0) {
    return;
  }
  goblin.hp -= amount;
  if (goblin.hp > 0) {
    return;
  }
  const index = state.goblins.indexOf(goblin);
  if (index !== -1) {
    state.goblins.splice(index, 1);
  }
  ctx.dropGold(goblin);
}

function damageUnit(state, unit, amount) {
  if (unit.hp <= 0) {
    return;
  }
  unit.hp -= amount;
  if (unit.hp > 0) {
    return;
  }
  const index = state.units.indexOf(unit);
  if (index !== -1) {
    state.units.splice(index, 1);
  }
}

function damageStructure(state, amount) {
  if (state.wall) {
    state.wall.hp -= amount;
    if (state.wall.hp <= 0) {
      state.wall = null;
    }
    return;
  }
  state.castle.hp -= amount;
}

// --- projectiles -------------------------------------------------------------

function stepProjectiles(state, dt, ctx) {
  for (let i = state.projectiles.length - 1; i >= 0; i -= 1) {
    const projectile = state.projectiles[i];
    const dx = projectile.tx - projectile.x;
    const dy = projectile.ty - projectile.y;
    const dist = Math.hypot(dx, dy);
    const step = projectile.speed * dt;
    if (step >= dist) {
      applyImpact(state, projectile, ctx);
      state.projectiles.splice(i, 1);
      continue;
    }
    projectile.x += (dx / dist) * step;
    projectile.y += (dy / dist) * step;
  }
}

function applyImpact(state, projectile, ctx) {
  if (projectile.side === 'player') {
    const target = nearestGoblinAt(state, projectile.tx, projectile.ty, IMPACT_RADIUS);
    if (target) {
      damageGoblin(state, target, projectile.damage, ctx);
    }
    return;
  }
  // Goblin arrows always strike the structure line (wall first, else castle).
  damageStructure(state, projectile.damage);
}

function nearestGoblinAt(state, x, y, radius) {
  let best = null;
  let bestDist = radius;
  for (const goblin of state.goblins) {
    const d = distance(x, y, goblin.x, goblin.y);
    if (d <= bestDist) {
      bestDist = d;
      best = goblin;
    }
  }
  return best;
}

function spawnArrow(state, ctx, from, target, damage, side) {
  state.projectiles.push(
    makeProjectile(ctx.nextId(), from.x, from.y - 18, target, damage, side),
  );
}

// --- towers --------------------------------------------------------------------

function stepTowers(state, dt, ctx) {
  for (const tower of state.towers) {
    tower.cooldown = Math.max(0, tower.cooldown - dt);
    if (tower.cooldown > 0) {
      continue;
    }
    const target = nearestGoblin(state, tower.x, tower.y, CONFIG.TOWER_RANGE);
    if (!target) {
      continue;
    }
    tower.cooldown = CONFIG.TOWER_COOLDOWN;
    spawnArrow(state, ctx, tower, target, CONFIG.TOWER_DAMAGE, 'player');
  }
}

// --- player units ---------------------------------------------------------------

function stepPlayerUnits(state, dt, ctx) {
  for (const unit of state.units) {
    unit.cooldown = Math.max(0, unit.cooldown - dt);
    const type = UNIT_TYPES[unit.type];
    const target = nearestGoblin(state, unit.x, unit.y, Infinity);
    if (!target) {
      continue;
    }
    moveHorizontally(unit, target.x, type.speed, dt);
    const d = distance(unit.x, unit.y, target.x, target.y);
    if (d > type.range || unit.cooldown > 0) {
      continue;
    }
    unit.cooldown = type.cooldown;
    if (type.ranged) {
      spawnArrow(state, ctx, unit, target, type.damage, 'player');
    } else {
      damageGoblin(state, target, type.damage, ctx);
    }
  }
}

// --- goblins ---------------------------------------------------------------------

function stepGoblins(state, dt, ctx) {
  const target = structureTarget(state);
  for (const goblin of state.goblins) {
    goblin.cooldown = Math.max(0, goblin.cooldown - dt);
    const type = GOBLIN_TYPES[goblin.type];
    const d = distance(goblin.x, goblin.y, target.x, target.y);
    if (d > type.range) {
      moveHorizontally(goblin, target.x, type.speed, dt);
      continue;
    }
    if (goblin.cooldown > 0) {
      continue;
    }
    goblin.cooldown = type.cooldown;
    if (type.ranged) {
      spawnArrow(state, ctx, goblin, target, type.damage, 'goblin');
    } else {
      damageStructure(state, type.damage);
    }
  }
}

// --- movement -----------------------------------------------------------------------

function moveHorizontally(entity, targetX, speed, dt) {
  const direction = Math.sign(targetX - entity.x);
  if (direction === 0) {
    return;
  }
  entity.x += direction * speed * dt;
}
