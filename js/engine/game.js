// Game orchestrator: implements the Game API from the architecture contract.
// Headless engine — no DOM, no canvas, no window references. Deterministic
// given dt; the caller clamps dt.

import { CONFIG, UNIT_TYPES } from '../config.js';
import { createInitialState } from './state.js';
import { makeUnit, makeGoblin, makeTower } from './entities.js';
import { stepCombat } from './combat.js';
import { buildSpawnSchedule } from './waves.js';
import { waveBonus, collectGoblinGold, stepDrops } from './economy.js';

export class Game {
  constructor() {
    this.state = createInitialState();
    this._idCounter = 0;
    this._listeners = new Map();
    this._combatTime = 0;
    this._spawnSchedule = [];
    this._spawnCursor = 0;
  }

  // --- event bus ---------------------------------------------------------------

  on(eventName, cb) {
    if (!this._listeners.has(eventName)) {
      this._listeners.set(eventName, []);
    }
    this._listeners.get(eventName).push(cb);
  }

  _emit(eventName, payload) {
    const listeners = this._listeners.get(eventName);
    if (!listeners) {
      return;
    }
    for (const cb of listeners) {
      cb(payload);
    }
  }

  _setMessage(text) {
    this.state.message = text;
    this._emit('message', text);
  }

  _setPhase(phase) {
    this.state.phase = phase;
    this._emit('phase', phase);
  }

  _nextId() {
    this._idCounter += 1;
    return this._idCounter;
  }

  // --- lifecycle ---------------------------------------------------------------

  start() {
    if (this.state.phase !== 'menu') {
      return false;
    }
    this.state.wave = 1;
    this._setPhase('build');
    this._setMessage('Recruit units, fortify the castle, then start the wave.');
    return true;
  }

  // --- build-phase actions --------------------------------------------------------

  recruit(typeId) {
    if (!this._requireBuildPhase()) {
      return false;
    }
    const type = UNIT_TYPES[typeId];
    if (!type) {
      this._setMessage(`Unknown unit type: ${typeId}`);
      return false;
    }
    if (this.state.gold < type.cost) {
      this._setMessage(`Not enough gold for ${type.name} (need ${type.cost}).`);
      return false;
    }
    this.state.gold -= type.cost;
    const spawnX = CONFIG.CASTLE_X + 60 + this.state.units.length * 30;
    this.state.units.push(makeUnit(this._nextId(), typeId, spawnX));
    this._setMessage(`${type.name} recruited (-${type.cost} gold).`);
    return true;
  }

  buildWall() {
    if (!this._requireBuildPhase()) {
      return false;
    }
    if (this.state.wall) {
      this._setMessage('The wall is already built.');
      return false;
    }
    if (this.state.gold < CONFIG.WALL_COST) {
      this._setMessage(`Not enough gold for the wall (need ${CONFIG.WALL_COST}).`);
      return false;
    }
    this.state.gold -= CONFIG.WALL_COST;
    this.state.wall = { hp: CONFIG.WALL_MAX_HP, maxHp: CONFIG.WALL_MAX_HP };
    this._setMessage(`Wall built (-${CONFIG.WALL_COST} gold).`);
    return true;
  }

  buildTower() {
    if (!this._requireBuildPhase()) {
      return false;
    }
    if (this.state.towers.length >= CONFIG.TOWER_MAX) {
      this._setMessage(`Maximum ${CONFIG.TOWER_MAX} towers reached.`);
      return false;
    }
    if (this.state.gold < CONFIG.TOWER_COST) {
      this._setMessage(`Not enough gold for a tower (need ${CONFIG.TOWER_COST}).`);
      return false;
    }
    this.state.gold -= CONFIG.TOWER_COST;
    this.state.towers.push(makeTower(this._nextId(), this.state.towers.length));
    this._setMessage(`Arrow tower built (-${CONFIG.TOWER_COST} gold).`);
    return true;
  }

  repairCastle() {
    if (!this._requireBuildPhase()) {
      return false;
    }
    if (this.state.castle.hp >= this.state.castle.maxHp) {
      this._setMessage('The castle is already at full health.');
      return false;
    }
    if (this.state.gold < CONFIG.REPAIR_COST) {
      this._setMessage(`Not enough gold to repair (need ${CONFIG.REPAIR_COST}).`);
      return false;
    }
    this.state.gold -= CONFIG.REPAIR_COST;
    this.state.castle.hp = Math.min(
      this.state.castle.maxHp,
      this.state.castle.hp + CONFIG.REPAIR_AMOUNT,
    );
    this._setMessage(`Castle repaired (+${CONFIG.REPAIR_AMOUNT} HP, -${CONFIG.REPAIR_COST} gold).`);
    return true;
  }

  _requireBuildPhase() {
    if (this.state.phase !== 'build') {
      this._setMessage('Available only during the build phase.');
      return false;
    }
    return true;
  }

  // --- wave control -----------------------------------------------------------------

  startWave() {
    if (!this._requireBuildPhase()) {
      return false;
    }
    this._combatTime = 0;
    this._spawnSchedule = buildSpawnSchedule(this.state.wave);
    this._spawnCursor = 0;
    this._setPhase('combat');
    this._setMessage(`Wave ${this.state.wave} incoming!`);
    return true;
  }

  // --- simulation ---------------------------------------------------------------------

  update(dt) {
    stepDrops(this.state, dt);
    if (this.state.phase !== 'combat') {
      return;
    }
    this._combatTime += dt;
    this._spawnDueGoblins();
    const ctx = {
      nextId: () => this._nextId(),
      dropGold: (goblin) => this._dropGold(goblin),
    };
    stepCombat(this.state, dt, ctx);
    this._resolveWaveOutcome();
  }

  _spawnDueGoblins() {
    while (
      this._spawnCursor < this._spawnSchedule.length &&
      this._spawnSchedule[this._spawnCursor].at <= this._combatTime
    ) {
      const entry = this._spawnSchedule[this._spawnCursor];
      this.state.goblins.push(makeGoblin(this._nextId(), entry.type, CONFIG.SPAWN_X));
      this._spawnCursor += 1;
    }
  }

  _dropGold(goblin) {
    const amount = collectGoblinGold(this.state, goblin, () => this._nextId());
    this._emit('gold', amount);
  }

  _resolveWaveOutcome() {
    if (this.state.castle.hp <= 0) {
      this.state.castle.hp = 0;
      this._setPhase('defeat');
      return;
    }
    const waveStillFighting =
      this.state.goblins.length > 0 || this._spawnCursor < this._spawnSchedule.length;
    if (waveStillFighting) {
      return;
    }
    const clearedWave = this.state.wave;
    const bonus = waveBonus(clearedWave);
    this.state.gold += bonus;
    this._emit('gold', bonus);
    this.state.wave += 1;
    this._setMessage(`Wave ${clearedWave} cleared! +${bonus} gold.`);
    this._setPhase(clearedWave >= CONFIG.TOTAL_WAVES ? 'victory' : 'build');
  }
}
