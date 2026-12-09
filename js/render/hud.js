// HUD: DOM updates for gold/wave/phase, build panel states, toast and
// phase overlays. Reads game.state defensively; never mutates it.

import { CONFIG, UNIT_TYPES } from '../config.js';

const TOAST_DURATION_MS = 2500;

const PHASE_LABELS = {
  menu: 'Menu',
  build: 'Build Phase',
  combat: 'Combat',
  victory: 'Victory',
  defeat: 'Defeat',
};

const OVERLAYS = {
  menu: {
    title: 'Goblin Siege',
    subtitle: 'Defend the castle through ten waves of goblins.',
    button: 'Start',
  },
  victory: {
    title: 'Victory!',
    subtitle: 'The castle stands and the goblin horde is broken.',
    button: 'Restart',
  },
  defeat: {
    title: 'Defeat',
    subtitle: 'The castle has fallen. Regroup and try again.',
    button: 'Restart',
  },
};

export class HUD {
  constructor(game, root = document) {
    this.game = game;
    this.root = root;
    this.goldEl = root.getElementById('gold-value');
    this.waveEl = root.getElementById('wave-value');
    this.phaseEl = root.getElementById('phase-value');
    this.toastEl = root.getElementById('toast');
    this.buildPanelEl = root.getElementById('build-panel');
    this.overlayEl = root.getElementById('overlay');
    this.overlayTitleEl = root.getElementById('overlay-title');
    this.overlaySubtitleEl = root.getElementById('overlay-subtitle');
    this.overlayButtonEl = root.getElementById('overlay-button');
    this.startWaveBtn = root.getElementById('btn-start-wave');
    this.wallBtn = root.getElementById('btn-wall');
    this.towerBtn = root.getElementById('btn-tower');
    this.repairBtn = root.getElementById('btn-repair');
    this.recruitBtns = Array.from(root.querySelectorAll('[data-recruit]'));
    this.toastTimer = null;
    this.cache = { gold: null, wave: null, phase: null, overlay: null };
    this.fillCostLabels();
  }

  bind() {
    this.game.on('phase', () => this.refresh());
    this.game.on('message', (message) => this.showMessage(message));
    this.game.on('gold', () => this.refresh());
  }

  fillCostLabels() {
    for (const btn of this.recruitBtns) {
      const type = UNIT_TYPES[btn.dataset.recruit];
      const slot = btn.querySelector('[data-cost]');
      if (type && slot) slot.textContent = String(type.cost);
    }
    const structureCosts = [
      [this.wallBtn, CONFIG.WALL_COST],
      [this.towerBtn, CONFIG.TOWER_COST],
      [this.repairBtn, CONFIG.REPAIR_COST],
    ];
    for (const [btn, cost] of structureCosts) {
      const slot = btn?.querySelector('[data-cost]');
      if (slot) slot.textContent = String(cost);
    }
  }

  // Called once per frame; change-guarded so DOM writes stay minimal.
  refresh() {
    const state = this.game.state;
    if (!state) return;
    this.updateGold(state.gold);
    this.updateWave(state.wave);
    this.updatePhase(state.phase);
    this.updateBuildPanel(state);
    this.updateOverlay(state.phase);
  }

  updateGold(gold) {
    const value = gold ?? 0;
    if (this.cache.gold === value || !this.goldEl) return;
    this.cache.gold = value;
    this.goldEl.textContent = String(value);
  }

  updateWave(wave) {
    const value = wave ?? 0;
    const label = `${value} / ${CONFIG.TOTAL_WAVES}`;
    if (this.cache.wave === label || !this.waveEl) return;
    this.cache.wave = label;
    this.waveEl.textContent = label;
  }

  updatePhase(phase) {
    const label = PHASE_LABELS[phase] ?? String(phase ?? '');
    if (this.cache.phase === label || !this.phaseEl) return;
    this.cache.phase = label;
    this.phaseEl.textContent = label;
  }

  updateBuildPanel(state) {
    const panel = this.buildPanelEl;
    if (!panel) return;
    const inBuild = state.phase === 'build';
    panel.classList.toggle('hidden', !inBuild);
    if (!inBuild) return;

    const gold = state.gold ?? 0;
    const towers = state.towers ?? [];
    for (const btn of this.recruitBtns) {
      const type = UNIT_TYPES[btn.dataset.recruit];
      btn.disabled = !type || gold < type.cost;
    }
    if (this.wallBtn) this.wallBtn.disabled = gold < CONFIG.WALL_COST || Boolean(state.wall);
    if (this.towerBtn) {
      this.towerBtn.disabled = gold < CONFIG.TOWER_COST || towers.length >= CONFIG.TOWER_MAX;
    }
    if (this.repairBtn) {
      const damaged = (state.castle?.hp ?? 0) < (state.castle?.maxHp ?? 1);
      this.repairBtn.disabled = gold < CONFIG.REPAIR_COST || !damaged;
    }
    if (this.startWaveBtn) this.startWaveBtn.disabled = false;
  }

  updateOverlay(phase) {
    const overlay = this.overlayEl;
    if (!overlay) return;
    const config = OVERLAYS[phase];
    if (!config) {
      overlay.classList.add('hidden');
      this.cache.overlay = null;
      return;
    }
    if (this.cache.overlay === phase) return;
    this.cache.overlay = phase;
    this.overlayTitleEl.textContent = config.title;
    this.overlaySubtitleEl.textContent = config.subtitle;
    this.overlayButtonEl.textContent = config.button;
    overlay.classList.remove('hidden');
  }

  showMessage(message) {
    const toast = this.toastEl;
    if (!toast || !message) return;
    toast.textContent = String(message);
    toast.classList.add('visible');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => toast.classList.remove('visible'), TOAST_DURATION_MS);
  }
}
