// Pure canvas draw functions for entities. No state mutation, no imports
// beyond CONFIG (for drop animation). Side view: player units face right,
// goblins face left. An optional entity.dir overrides the default facing.
//
// Dual path per entity: when an optional sprite PNG is present in the asset
// map it is blitted bottom-center anchored (feet on the ground y) and flipped
// via ctx.scale(-1, 1) when facing left; otherwise the procedural shape code
// below is used unchanged.

const TAU = Math.PI * 2;

// ---------- sprite assets ----------

// Engine type -> asset map key (see assets.js for the file mapping).
const UNIT_ASSET_KEY = {
  lightCavalry: 'lightCavalry',
  mountedArcher: 'mountedArcher',
  heavyCavalry: 'heavyCavalry',
};

const GOBLIN_ASSET_KEY = {
  infantry: 'goblinInfantry',
  archer: 'goblinArcher',
  siege: 'siegeRam',
};

// Logical asset sizes from the asset contract (px). Units are scaled from
// their 64x64 source down into the 44-52px on-screen band; structures are
// drawn at their native logical size.
export const UNIT_SPRITE_H = 48;
const CASTLE_SPRITE = { w: 224, h: 224 };
const WALL_SPRITE = { w: 80, h: 144 };
const TOWER_SPRITE = { w: 96, h: 176 };

function assetFor(assets, key) {
  const img = assets ? assets[key] : null;
  return img ? img : null;
}

// Resolves the sprite image for an actor (unit or goblin) from the asset map.
export function spriteFor(assets, actor) {
  const key = actor.side === 'player'
    ? UNIT_ASSET_KEY[actor.type]
    : GOBLIN_ASSET_KEY[actor.type];
  return assetFor(assets, key);
}

// Blits a sprite bottom-center anchored at (cx, feetY), flipped when dir is
// -1. Height drives the scale; width follows the source aspect ratio.
function blitSprite(ctx, img, cx, feetY, dir, sizeW, sizeH) {
  const srcW = img.naturalWidth || sizeW;
  const srcH = img.naturalHeight || sizeH;
  const scale = sizeH / srcH;
  const w = srcW * scale;
  ctx.save();
  ctx.translate(cx, feetY);
  if (dir === -1) ctx.scale(-1, 1);
  ctx.drawImage(img, -w / 2, -sizeH, w, sizeH);
  ctx.restore();
}

// ---------- shared helpers ----------

function facing(entity, defaultDir) {
  return entity && entity.dir === -1 ? -1 : defaultDir;
}

function hpRatio(entity) {
  const max = entity.maxHp || 1;
  const ratio = entity.hp / max;
  return ratio < 0 ? 0 : ratio > 1 ? 1 : ratio;
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function poly(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
}

function drawHpBar(ctx, cx, topY, width, entity) {
  if (entity.hp >= entity.maxHp) return;
  const ratio = hpRatio(entity);
  const x = cx - width / 2;
  ctx.fillStyle = 'rgba(12, 10, 7, 0.8)';
  ctx.fillRect(x - 1, topY - 1, width + 2, 6);
  ctx.fillStyle = ratio > 0.5 ? '#6d8a3c' : ratio > 0.25 ? '#d9a92c' : '#a4372a';
  ctx.fillRect(x, topY, width * ratio, 4);
}

// ---------- castle ----------

function stoneTone(ratio) {
  if (ratio > 0.66) return '#8a8172';
  if (ratio > 0.33) return '#756c5d';
  return '#5f574a';
}

function drawCracks(ctx, x, y, ratio) {
  if (ratio > 0.66) return;
  ctx.strokeStyle = 'rgba(28, 22, 14, 0.75)';
  ctx.lineWidth = 2;
  line(ctx, x - 40, y - 120, x - 28, y - 96);
  line(ctx, x - 28, y - 96, x - 38, y - 74);
  if (ratio <= 0.33) {
    line(ctx, x + 34, y - 132, x + 22, y - 104);
    line(ctx, x + 22, y - 104, x + 32, y - 78);
    line(ctx, x + 22, y - 104, x + 8, y - 88);
    line(ctx, x - 8, y - 40, x + 4, y - 22);
  }
}

function drawCastleBanner(ctx, x, y) {
  ctx.strokeStyle = '#3a3122';
  ctx.lineWidth = 3;
  line(ctx, x, y - 148, x, y - 196);
  ctx.fillStyle = '#d9a92c';
  ctx.beginPath();
  ctx.arc(x, y - 198, 3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#a4372a';
  poly(ctx, [x + 2, y - 194, x + 38, y - 184, x + 2, y - 172]);
  ctx.fill();
}

export function drawCastle(ctx, castle, assets) {
  const img = assetFor(assets, 'castle');
  if (img) {
    blitSprite(ctx, img, castle.x, castle.y, 1, CASTLE_SPRITE.w, CASTLE_SPRITE.h);
    return;
  }

  const x = castle.x;
  const y = castle.y;
  const ratio = hpRatio(castle);
  const tone = stoneTone(ratio);

  // Side turrets
  ctx.fillStyle = tone;
  ctx.fillRect(x - 88, y - 168, 20, 168);
  ctx.fillRect(x + 68, y - 168, 20, 168);
  ctx.fillStyle = '#4c4130';
  for (let i = 0; i < 2; i++) {
    ctx.fillRect(x - 88 + i * 11, y - 178, 8, 10);
    ctx.fillRect(x + 68 + i * 11, y - 178, 8, 10);
  }

  // Main keep
  ctx.fillStyle = tone;
  ctx.fillRect(x - 70, y - 148, 140, 148);

  // Battlements
  ctx.fillStyle = tone;
  for (let i = 0; i < 7; i++) ctx.fillRect(x - 70 + i * 21, y - 162, 13, 14);

  // Stone joints
  ctx.strokeStyle = 'rgba(40, 33, 22, 0.35)';
  ctx.lineWidth = 1;
  for (let row = 1; row < 5; row++) line(ctx, x - 70, y - row * 30, x + 70, y - row * 30);
  line(ctx, x - 24, y - 148, x - 24, y);
  line(ctx, x + 30, y - 148, x + 30, y);

  // Gate
  ctx.fillStyle = '#2a2118';
  ctx.beginPath();
  ctx.moveTo(x - 20, y);
  ctx.lineTo(x - 20, y - 44);
  ctx.arc(x, y - 44, 20, Math.PI, 0);
  ctx.lineTo(x + 20, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4c4130';
  ctx.lineWidth = 2;
  line(ctx, x, y - 62, x, y);
  line(ctx, x - 18, y - 20, x + 18, y - 20);

  // Arrow slits
  ctx.fillStyle = '#241d12';
  ctx.fillRect(x - 44, y - 118, 5, 16);
  ctx.fillRect(x + 40, y - 118, 5, 16);

  drawCastleBanner(ctx, x, y);
  drawCracks(ctx, x, y, ratio);

  // Darkening as the keep takes damage
  if (ratio < 1) {
    ctx.fillStyle = `rgba(18, 13, 8, ${(1 - ratio) * 0.35})`;
    ctx.fillRect(x - 88, y - 178, 176, 178);
  }
}

// ---------- wall ----------

export function drawWall(ctx, x, groundY, wall, assets) {
  const img = assetFor(assets, 'wall');
  if (img) {
    blitSprite(ctx, img, x, groundY, 1, WALL_SPRITE.w, WALL_SPRITE.h);
    drawHpBar(ctx, x, groundY - WALL_SPRITE.h - 8, 56, wall);
    return;
  }

  const ratio = hpRatio(wall);
  const coats = ['#6b4f2f', '#7a5a36', '#63482a'];
  for (let i = 0; i < 5; i++) {
    const lx = x - 26 + i * 11;
    ctx.fillStyle = coats[i % coats.length];
    ctx.fillRect(lx, groundY - 78, 10, 78);
    poly(ctx, [lx, groundY - 78, lx + 5, groundY - 90, lx + 10, groundY - 78]);
    ctx.fill();
  }
  ctx.fillStyle = '#4c3a22';
  ctx.fillRect(x - 30, groundY - 58, 60, 7);
  if (ratio < 0.5) {
    ctx.strokeStyle = 'rgba(24, 17, 9, 0.7)';
    ctx.lineWidth = 2;
    line(ctx, x - 12, groundY - 70, x - 4, groundY - 46);
  }
  if (ratio < 1) {
    ctx.fillStyle = `rgba(18, 13, 8, ${(1 - ratio) * 0.35})`;
    ctx.fillRect(x - 30, groundY - 90, 60, 90);
  }
  drawHpBar(ctx, x, groundY - 102, 56, wall);
}

// ---------- tower ----------

function drawTowerArcher(ctx, x, y) {
  ctx.strokeStyle = '#5c4a32';
  ctx.lineWidth = 2;
  line(ctx, x - 3, y - 104, x + 3, y - 118); // body
  ctx.fillStyle = '#c9a06a';
  ctx.beginPath();
  ctx.arc(x + 4, y - 122, 4, 0, TAU); // head
  ctx.fill();
  ctx.strokeStyle = '#7a5a36';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + 12, y - 114, 8, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  line(ctx, x + 12, y - 122, x + 12, y - 106); // bowstring
}

export function drawTower(ctx, tower, assets) {
  const img = assetFor(assets, 'tower');
  if (img) {
    blitSprite(ctx, img, tower.x, tower.y, 1, TOWER_SPRITE.w, TOWER_SPRITE.h);
    drawHpBar(ctx, tower.x, tower.y - TOWER_SPRITE.h - 8, 44, tower);
    return;
  }

  const x = tower.x;
  const y = tower.y;
  const ratio = hpRatio(tower);

  // Tapered wooden body
  ctx.fillStyle = '#6b4f2f';
  poly(ctx, [x - 23, y, x + 23, y, x + 16, y - 96, x - 16, y - 96]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 30, 16, 0.5)';
  ctx.lineWidth = 1;
  for (let row = 1; row < 5; row++) {
    const t = row / 5;
    const half = 23 - 7 * t;
    line(ctx, x - half, y - 96 * t, x + half, y - 96 * t);
  }

  // Platform + railing
  ctx.fillStyle = '#7a5a36';
  ctx.fillRect(x - 22, y - 104, 44, 8);
  ctx.fillStyle = '#5c4326';
  ctx.fillRect(x - 22, y - 112, 4, 8);
  ctx.fillRect(x + 18, y - 112, 4, 8);

  drawTowerArcher(ctx, x, y);

  if (ratio < 0.5) {
    ctx.strokeStyle = 'rgba(24, 17, 9, 0.7)';
    ctx.lineWidth = 2;
    line(ctx, x - 6, y - 80, x + 2, y - 54);
  }
  drawHpBar(ctx, x, y - 134, 44, tower);
}

// ---------- player units ----------

function drawHorse(ctx, x, y, scale, coat, legCoat) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = legCoat;
  ctx.lineWidth = 3.5;
  line(ctx, -12, -22, -15, 0);
  line(ctx, -6, -22, -4, 0);
  line(ctx, 8, -22, 6, 0);
  line(ctx, 14, -22, 17, 0);
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.ellipse(0, -26, 19, 9, 0, 0, TAU);
  ctx.fill();
  // Neck + head
  ctx.strokeStyle = coat;
  ctx.lineWidth = 7;
  line(ctx, 14, -30, 22, -44);
  ctx.beginPath();
  ctx.ellipse(25, -46, 7, 4.5, -0.5, 0, TAU);
  ctx.fill();
  // Tail
  ctx.strokeStyle = legCoat;
  ctx.lineWidth = 3;
  line(ctx, -18, -28, -24, -14);
  ctx.restore();
}

function drawRiderBody(ctx, x, y, scale, torso, trim) {
  ctx.fillStyle = torso;
  ctx.fillRect(x - 4 * scale, y - 52 * scale, 9 * scale, 22 * scale);
  ctx.fillStyle = trim;
  ctx.fillRect(x - 4 * scale, y - 36 * scale, 9 * scale, 4 * scale);
  ctx.fillStyle = '#c9a06a';
  ctx.beginPath();
  ctx.arc(x + 1 * scale, y - 58 * scale, 5 * scale, 0, TAU);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.arc(x + 1 * scale, y - 59 * scale, 5.5 * scale, Math.PI, 0);
  ctx.fill();
}

function drawLightCavalry(ctx, unit) {
  const dir = facing(unit, 1);
  const { x, y } = unit;
  drawHorse(ctx, x, y, 0.85, '#4a5568', '#333c4a');
  drawRiderBody(ctx, x, y, 0.85, '#9fb0c8', '#3f5f9e');
  // Lance
  ctx.strokeStyle = '#7a5a36';
  ctx.lineWidth = 2.5;
  line(ctx, x - 14 * dir, y - 50, x + 26 * dir, y - 56);
}

function drawMountedArcher(ctx, unit) {
  const dir = facing(unit, 1);
  const { x, y } = unit;
  drawHorse(ctx, x, y, 0.8, '#3d4757', '#2b3340');
  drawRiderBody(ctx, x, y, 0.8, '#7d8ea8', '#3f5f9e');
  // Bow held forward
  ctx.strokeStyle = '#7a5a36';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + 16 * dir, y - 46, 9, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  line(ctx, x + 16 * dir, y - 55, x + 16 * dir, y - 37);
  // Arrow nocked
  ctx.strokeStyle = '#d9cba6';
  ctx.lineWidth = 1.5;
  line(ctx, x + 8 * dir, y - 46, x + 24 * dir, y - 46);
}

function drawHeavyCavalry(ctx, unit) {
  const dir = facing(unit, 1);
  const { x, y } = unit;
  // Cape behind the rider
  ctx.fillStyle = '#3f5f9e';
  poly(ctx, [x - 2 * dir, y - 54, x - 16 * dir, y - 30, x - 6 * dir, y - 28]);
  ctx.fill();
  drawHorse(ctx, x, y, 1.1, '#5c6e8c', '#3c4a61');
  // Barding
  ctx.fillStyle = 'rgba(125, 142, 168, 0.55)';
  ctx.beginPath();
  ctx.ellipse(x, y - 26, 17, 8, 0, 0, TAU);
  ctx.fill();
  drawRiderBody(ctx, x, y, 1.05, '#8fa2bd', '#5c6e8c');
  // Mace
  ctx.strokeStyle = '#5c4a32';
  ctx.lineWidth = 3;
  line(ctx, x + 6 * dir, y - 48, x + 18 * dir, y - 62);
  ctx.fillStyle = '#9fb0c8';
  ctx.beginPath();
  ctx.arc(x + 20 * dir, y - 64, 4.5, 0, TAU);
  ctx.fill();
}

const UNIT_DRAW = {
  lightCavalry: drawLightCavalry,
  mountedArcher: drawMountedArcher,
  heavyCavalry: drawHeavyCavalry,
};

export function drawUnit(ctx, unit, assets) {
  const img = assetFor(assets, UNIT_ASSET_KEY[unit.type]);
  if (img) {
    blitSprite(ctx, img, unit.x, unit.y, facing(unit, 1), UNIT_SPRITE_H, UNIT_SPRITE_H);
    drawHpBar(ctx, unit.x, unit.y - UNIT_SPRITE_H - 8, 30, unit);
    return;
  }
  const draw = UNIT_DRAW[unit.type] || drawLightCavalry;
  draw(ctx, unit);
  const height = unit.type === 'heavyCavalry' ? 74 : 66;
  drawHpBar(ctx, unit.x, unit.y - height, 30, unit);
}

// ---------- goblins ----------

function drawGoblinBody(ctx, x, y, scale, body, trim) {
  ctx.strokeStyle = trim;
  ctx.lineWidth = 3;
  line(ctx, x - 4 * scale, y - 14 * scale, x - 7 * scale, y);
  line(ctx, x + 4 * scale, y - 14 * scale, x + 7 * scale, y);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(x, y - 22 * scale, 9 * scale, 11 * scale, 0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(x - 7 * scale, y - 18 * scale, 14 * scale, 5 * scale); // loincloth
  // Head + ears
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x + 2 * scale, y - 38 * scale, 7 * scale, 0, TAU);
  ctx.fill();
  poly(ctx, [x + 7 * scale, y - 42 * scale, x + 15 * scale, y - 50 * scale, x + 8 * scale, y - 36 * scale]);
  ctx.fill();
  poly(ctx, [x - 3 * scale, y - 42 * scale, x - 11 * scale, y - 48 * scale, x - 4 * scale, y - 36 * scale]);
  ctx.fill();
  // Eye
  ctx.fillStyle = '#d9a92c';
  ctx.beginPath();
  ctx.arc(x + 5 * scale, y - 39 * scale, 1.4 * scale, 0, TAU);
  ctx.fill();
}

function drawGoblinInfantry(ctx, goblin) {
  const dir = facing(goblin, -1);
  const { x, y } = goblin;
  drawGoblinBody(ctx, x, y, 1, '#5a8f3c', '#3e6b28');
  // Raised club
  ctx.strokeStyle = '#6b4f2f';
  ctx.lineWidth = 3.5;
  line(ctx, x + 6 * dir, y - 28, x + 14 * dir, y - 44);
  ctx.fillStyle = '#7a5a36';
  ctx.beginPath();
  ctx.arc(x + 16 * dir, y - 47, 5, 0, TAU);
  ctx.fill();
  drawHpBar(ctx, x, y - 58, 26, goblin);
}

function drawGoblinArcher(ctx, goblin) {
  const dir = facing(goblin, -1);
  const { x, y } = goblin;
  drawGoblinBody(ctx, x, y, 0.9, '#4f7f34', '#365c22');
  // Bow held toward the direction of travel; arc bulges outward
  const bx = x + 14 * dir;
  ctx.strokeStyle = '#7a5a36';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(bx, y - 30, 9, -Math.PI / 2, Math.PI / 2, dir === -1);
  ctx.stroke();
  line(ctx, bx, y - 39, bx, y - 21); // bowstring
  ctx.strokeStyle = '#d9cba6';
  ctx.lineWidth = 1.5;
  line(ctx, bx, y - 30, bx + 12 * dir, y - 30); // arrow
  drawHpBar(ctx, x, y - 54, 24, goblin);
}

function drawSiegeRam(ctx, goblin) {
  const dir = facing(goblin, -1);
  const { x, y } = goblin;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);

  // Wheels
  for (const wx of [-16, 16]) {
    ctx.strokeStyle = '#4c3a22';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(wx, -10, 10, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 2;
    line(ctx, wx - 8, -10, wx + 8, -10);
    line(ctx, wx, -18, wx, -2);
  }

  // Chassis + roof
  ctx.fillStyle = '#5c4326';
  ctx.fillRect(-26, -24, 52, 8);
  ctx.fillStyle = '#4c3a22';
  poly(ctx, [-28, -24, 28, -24, 16, -48, -16, -48]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 22, 12, 0.6)';
  ctx.lineWidth = 1;
  line(ctx, -20, -36, 20, -36);

  // Ram log with metal head (front on local +x; scale(dir) aims it)
  ctx.fillStyle = '#6b4f2f';
  ctx.fillRect(-6, -36, 44, 8);
  ctx.fillStyle = '#8fa2bd';
  ctx.fillRect(35, -37, 7, 10);

  ctx.restore();
  drawHpBar(ctx, x, y - 60, 44, goblin);
}

const GOBLIN_DRAW = {
  infantry: drawGoblinInfantry,
  archer: drawGoblinArcher,
  siege: drawSiegeRam,
};

export function drawGoblin(ctx, goblin, assets) {
  const img = assetFor(assets, GOBLIN_ASSET_KEY[goblin.type]);
  if (img) {
    blitSprite(ctx, img, goblin.x, goblin.y, facing(goblin, -1), UNIT_SPRITE_H, UNIT_SPRITE_H);
    drawHpBar(ctx, goblin.x, goblin.y - UNIT_SPRITE_H - 8, 26, goblin);
    return;
  }
  const draw = GOBLIN_DRAW[goblin.type] || drawGoblinInfantry;
  draw(ctx, goblin);
}

// ---------- projectiles & drops ----------

export function drawProjectile(ctx, proj) {
  const dx = (proj.tx ?? proj.x) - proj.x;
  const dy = (proj.ty ?? proj.y) - proj.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = dx / len;
  const ny = dy / len;
  const tailX = proj.x - nx * 14;
  const tailY = proj.y - ny * 14;

  ctx.strokeStyle = proj.side === 'player' ? '#d9cba6' : '#9fb06a';
  ctx.lineWidth = 2;
  line(ctx, tailX, tailY, proj.x, proj.y);
  // Head
  ctx.fillStyle = ctx.strokeStyle;
  poly(ctx, [
    proj.x + nx * 5, proj.y + ny * 5,
    proj.x - ny * 3, proj.y + nx * 3,
    proj.x + ny * 3, proj.y - nx * 3,
  ]);
  ctx.fill();
}

export function drawDrop(ctx, drop, lifetime) {
  const total = lifetime || 0.9;
  const progress = 1 - (drop.life ?? total) / total;
  const rise = progress * 26;
  const alpha = Math.min(1, (drop.life ?? 0) / 0.3);
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#d9a92c';
  ctx.beginPath();
  ctx.arc(drop.x, drop.y - 10 - rise, 5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#a87c1a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.globalAlpha = 1;
}
