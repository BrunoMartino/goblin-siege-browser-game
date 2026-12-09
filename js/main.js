// Bootstrap: wires canvas, Game engine, Renderer and HUD together.
// The frontend never mutates game.state — it reads it and calls the Game API.

import { Game } from './engine/game.js';
import { Renderer } from './render/renderer.js';
import { HUD } from './render/hud.js';
import { loadAssets } from './render/assets.js';
import { CONFIG } from './config.js';

const MAX_FRAME_SECONDS = 0.05;

function findCanvas() {
  const canvas = document.getElementById('game');
  if (!canvas) throw new Error('Canvas #game not found');
  canvas.width = CONFIG.CANVAS_W;
  canvas.height = CONFIG.CANVAS_H;
  return canvas;
}

function bindControls(game, hud) {
  const root = document;

  root.getElementById('btn-start-wave')?.addEventListener('click', () => {
    game.startWave();
    hud.refresh();
  });
  root.getElementById('btn-wall')?.addEventListener('click', () => {
    game.buildWall();
    hud.refresh();
  });
  root.getElementById('btn-tower')?.addEventListener('click', () => {
    game.buildTower();
    hud.refresh();
  });
  root.getElementById('btn-repair')?.addEventListener('click', () => {
    game.repairCastle();
    hud.refresh();
  });

  for (const btn of root.querySelectorAll('[data-recruit]')) {
    btn.addEventListener('click', () => {
      game.recruit(btn.dataset.recruit);
      hud.refresh();
    });
  }

  root.getElementById('overlay-button')?.addEventListener('click', () => {
    const phase = game.state?.phase;
    if (phase === 'menu') game.start();
    else if (phase === 'victory' || phase === 'defeat') window.location.reload();
  });
}

function startLoop(game, renderer, hud) {
  let lastTime = 0;

  function frame(now) {
    const dt = lastTime ? Math.min((now - lastTime) / 1000, MAX_FRAME_SECONDS) : 0;
    lastTime = now;
    game.update(dt);
    renderer.draw(game.state);
    hud.refresh();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

async function boot() {
  const canvas = findCanvas();
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // Assets are optional: loadAssets never throws and missing PNGs simply
  // fall back to the procedural shapes inside the renderer.
  const assets = await loadAssets();
  const game = new Game();
  const renderer = new Renderer(ctx, assets);
  const hud = new HUD(game);

  hud.bind();
  bindControls(game, hud);
  hud.refresh();
  startLoop(game, renderer, hud);
}

boot();
