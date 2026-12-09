// Frame renderer. Reads game.state defensively; never mutates it.
// Draws background, structures, actors (depth-sorted), projectiles, drops
// and cheap combat flashes. Hot-loop friendly: cached gradients, reused
// scratch arrays, no per-frame object churn beyond transient flash entries.
//
// Optional sprite assets (see assets.js) are used when present; otherwise
// every entity falls back to its procedural shape. Renderer-owned bookkeeping
// (snapshots in this.known, fading ghosts) derives animation — bob, lunge,
// hit flash, death — from state fields without ever writing to game.state.

import { CONFIG } from '../config.js';
import {
  drawCastle,
  drawWall,
  drawTower,
  drawUnit,
  drawGoblin,
  drawProjectile,
  drawDrop,
  spriteFor,
  UNIT_SPRITE_H,
} from './sprites.js';

const FLASH_LIFETIME = 0.16; // seconds
const FLASH_RADIUS = 14;
const LUNGE_TIME = 0.18; // seconds; forward thrust after an attack
const LUNGE_DIST = 7; // px
const HIT_TIME = 0.16; // seconds; additive flash after taking damage
const HIT_ALPHA = 0.55;
const DEATH_TIME = 0.55; // seconds; fade + squash of a removed entity
const IDLE_BOB_SPEED = 2.4; // rad/s
const RUN_BOB_SPEED = 9; // rad/s
const IDLE_BOB_AMP = 1; // px
const RUN_BOB_AMP = 2.2; // px
const MOVING_EPSILON = 0.05; // px per frame that counts as movement

export class Renderer {
  constructor(ctx, assets = {}) {
    this.ctx = ctx;
    this.assets = assets;
    this.skyGradient = null;
    this.groundGradient = null;
    this.actors = []; // reused scratch buffer
    this.flashes = []; // { x, y, age }
    this.lastTime = 0;
    this.known = new Map(); // id -> renderer-owned actor snapshot
    this.ghosts = []; // { x, y, kind, type, side, age } dying bodies
    this.liveIds = new Set(); // reused scratch
    this.backgroundCache = null; // offscreen canvas with the cover-drawn bg
    this.backgroundFailed = false;
  }

  draw(state) {
    if (!state) return;
    const now = performance.now() / 1000;
    const dt = this.lastTime ? Math.min(now - this.lastTime, 0.05) : 0;
    this.lastTime = now;

    const ctx = this.ctx;
    this.drawBackground(ctx);
    this.drawStructures(ctx, state);
    this.drawDrops(ctx, state);
    this.drawActors(ctx, state, dt);
    this.drawProjectiles(ctx, state);
    this.updateFlashes(ctx, dt);
  }

  drawBackground(ctx) {
    const cache = this.getBackgroundCache();
    if (cache) {
      ctx.drawImage(cache, 0, 0);
      return;
    }
    this.drawProceduralBackground(ctx);
  }

  // Cover-draws background.png once into an offscreen canvas; null when the
  // asset is absent or a 2D context cannot be created (procedural fallback).
  getBackgroundCache() {
    if (this.backgroundCache) return this.backgroundCache;
    const img = this.assets.background;
    if (this.backgroundFailed || !img) return null;
    if (typeof document === 'undefined') return null;
    this.backgroundCache = this.buildBackgroundCache(img);
    if (!this.backgroundCache) this.backgroundFailed = true;
    return this.backgroundCache;
  }

  buildBackgroundCache(img) {
    const { CANVAS_W, CANVAS_H } = CONFIG;
    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const cctx = canvas.getContext('2d');
    if (!cctx) return null;
    const imgW = img.naturalWidth || CANVAS_W;
    const imgH = img.naturalHeight || CANVAS_H;
    const scale = Math.max(CANVAS_W / imgW, CANVAS_H / imgH);
    const w = imgW * scale;
    const h = imgH * scale;
    cctx.drawImage(img, (CANVAS_W - w) / 2, (CANVAS_H - h) / 2, w, h);
    return canvas;
  }

  drawProceduralBackground(ctx) {
    const { CANVAS_W, CANVAS_H, GROUND_Y } = CONFIG;
    if (!this.skyGradient) {
      this.skyGradient = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      this.skyGradient.addColorStop(0, '#2c3a52');
      this.skyGradient.addColorStop(0.55, '#5d5a6e');
      this.skyGradient.addColorStop(0.85, '#b98a5a');
      this.skyGradient.addColorStop(1, '#d9a05b');
      this.groundGradient = ctx.createLinearGradient(0, GROUND_Y, 0, CANVAS_H);
      this.groundGradient.addColorStop(0, '#5c4a32');
      this.groundGradient.addColorStop(1, '#3a2e1e');
    }
    ctx.fillStyle = this.skyGradient;
    ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);
    this.drawHills(ctx);
    ctx.fillStyle = this.groundGradient;
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
    ctx.strokeStyle = 'rgba(30, 24, 14, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(CANVAS_W, GROUND_Y);
    ctx.stroke();
  }

  drawHills(ctx) {
    const { CANVAS_W, GROUND_Y } = CONFIG;
    ctx.fillStyle = 'rgba(58, 62, 74, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(220, GROUND_Y - 130, 460, GROUND_Y);
    ctx.quadraticCurveTo(760, GROUND_Y - 170, 1030, GROUND_Y);
    ctx.lineTo(CANVAS_W, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(44, 48, 58, 0.5)';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(560, GROUND_Y - 80, 900, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  drawStructures(ctx, state) {
    const castle = state.castle;
    if (castle) drawCastle(ctx, castle, this.assets);

    const wall = state.wall;
    if (wall && castle) {
      const wallX = (castle.x ?? CONFIG.CASTLE_X) + 130;
      drawWall(ctx, wallX, castle.y ?? CONFIG.GROUND_Y, wall, this.assets);
    }

    const towers = state.towers;
    if (towers) {
      for (const tower of towers) drawTower(ctx, tower, this.assets);
    }
  }

  drawDrops(ctx, state) {
    const drops = state.drops;
    if (!drops) return;
    for (const drop of drops) drawDrop(ctx, drop, CONFIG.DROP_LIFETIME);
  }

  drawActors(ctx, state, dt) {
    const actors = this.actors;
    actors.length = 0;
    const units = state.units;
    const goblins = state.goblins;
    if (units) for (const unit of units) actors.push(unit);
    if (goblins) for (const goblin of goblins) actors.push(goblin);
    actors.sort((a, b) => (a.y ?? 0) - (b.y ?? 0));

    this.liveIds.clear();
    for (const actor of actors) {
      if (actor.id != null) this.liveIds.add(actor.id);
      this.drawActor(ctx, actor, dt);
    }
    this.reapGhosts();
    this.updateGhosts(ctx, dt);
  }

  // Draws one actor with renderer-derived animation: idle/run bob, attack
  // lunge (cooldown reset), hit flash (hp drop) — never touching state.
  drawActor(ctx, actor, dt) {
    if (actor.id == null) {
      this.drawActorBody(ctx, actor);
      return;
    }
    const anim = this.trackActor(actor, dt);
    ctx.save();
    ctx.translate(this.lungeOffset(actor, anim), this.bobOffset(anim));
    this.drawActorBody(ctx, actor);
    if (anim.hitLeft > 0) this.overlayHit(ctx, actor, anim.hitLeft / HIT_TIME);
    ctx.restore();
  }

  drawActorBody(ctx, actor) {
    if (actor.side === 'player') drawUnit(ctx, actor, this.assets);
    else drawGoblin(ctx, actor, this.assets);
  }

  // Per-frame bookkeeping on renderer-owned snapshots: detects attacks
  // (cooldown reset) and hits (hp drop), decays lunge/hit timers.
  trackActor(actor, dt = 0) {
    const snap = this.snapshotFor(actor);
    const cooldown = actor.cooldown ?? 0;
    const moved = Math.abs(actor.x - snap.x) > MOVING_EPSILON;
    if (cooldown > snap.cooldown + 0.001) {
      snap.lunge = LUNGE_TIME;
      this.addFlash(actor.x, (actor.y ?? CONFIG.GROUND_Y) - 30);
    }
    if (actor.hp < snap.hp - 0.001) snap.hit = HIT_TIME;
    snap.lunge = Math.max(0, snap.lunge - dt);
    snap.hit = Math.max(0, snap.hit - dt);
    snap.x = actor.x;
    snap.hp = actor.hp;
    snap.cooldown = cooldown;
    return { moved, lunge: snap.lunge, hit: snap.hit };
  }

  snapshotFor(actor) {
    let snap = this.known.get(actor.id);
    if (!snap) {
      snap = {
        x: actor.x, hp: actor.hp, cooldown: actor.cooldown ?? 0,
        lunge: 0, hit: 0, type: actor.type, side: actor.side,
        y: actor.y, dir: actor.dir,
      };
      this.known.set(actor.id, snap);
    }
    return snap;
  }

  lungeOffset(actor, anim) {
    if (anim.lunge <= 0) return 0;
    const dir = actor.dir === -1 ? -1 : actor.side === 'player' ? 1 : -1;
    return dir * LUNGE_DIST * (anim.lunge / LUNGE_TIME);
  }

  bobOffset(anim) {
    const speed = anim.moved ? RUN_BOB_SPEED : IDLE_BOB_SPEED;
    const amp = anim.moved ? RUN_BOB_AMP : IDLE_BOB_AMP;
    return Math.sin(this.lastTime * speed) * amp;
  }

  // Additive re-blit of the sprite silhouette while the hit flash fades.
  overlayHit(ctx, actor, t) {
    const img = spriteFor(this.assets, actor);
    if (!img) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = HIT_ALPHA * t;
    const dir = actor.dir === -1 ? -1 : actor.side === 'player' ? 1 : -1;
    const h = UNIT_SPRITE_H;
    const w = (img.naturalWidth || h) * (h / (img.naturalHeight || h));
    ctx.translate(actor.x, actor.y);
    if (dir === -1) ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore();
  }

  // Entities that vanished from state this frame become fading ghosts.
  reapGhosts() {
    for (const [id, snap] of this.known) {
      if (this.liveIds.has(id)) continue;
      this.known.delete(id);
      if (this.ghosts.length >= 32) this.ghosts.shift();
      this.ghosts.push({
        x: snap.x, y: snap.y, type: snap.type, side: snap.side,
        dir: snap.dir, hp: 1, maxHp: 1, age: 0,
      });
    }
    if (this.known.size > 256) this.known.clear();
  }

  // Death animation: fade + squash around the feet. Renderer-owned only.
  updateGhosts(ctx, dt) {
    const ghosts = this.ghosts;
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const ghost = ghosts[i];
      ghost.age += dt;
      if (ghost.age >= DEATH_TIME) {
        ghosts.splice(i, 1);
        continue;
      }
      this.drawGhost(ctx, ghost);
    }
  }

  drawGhost(ctx, ghost) {
    const t = ghost.age / DEATH_TIME;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.translate(ghost.x, ghost.y);
    ctx.scale(1 + t * 0.5, 1 - t * 0.6);
    ctx.translate(-ghost.x, -ghost.y);
    this.drawActorBody(ctx, ghost);
    ctx.restore();
  }

  drawProjectiles(ctx, state) {
    const projectiles = state.projectiles;
    if (!projectiles) return;
    for (const projectile of projectiles) drawProjectile(ctx, projectile);
  }

  updateFlashes(ctx, dt) {
    const flashes = this.flashes;
    for (let i = flashes.length - 1; i >= 0; i--) {
      const flash = flashes[i];
      flash.age += dt;
      if (flash.age >= FLASH_LIFETIME) {
        flashes.splice(i, 1);
        continue;
      }
      const t = flash.age / FLASH_LIFETIME;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = '#f2e8cf';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(flash.x, flash.y, 3 + t * FLASH_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  addFlash(x, y) {
    if (this.flashes.length > 24) this.flashes.shift();
    this.flashes.push({ x, y, age: 0 });
  }
}
