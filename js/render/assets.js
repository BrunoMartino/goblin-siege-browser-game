// Optional sprite asset loader. Defensive by contract: every PNG that is
// missing, broken or undecodable is simply absent from the returned map;
// nothing here ever throws, and non-browser environments (no Image global)
// get an empty map instead of a crash. The renderer treats an absent image
// as "use the procedural fallback", so the game is fully playable with or
// without the assets/ directory.
//
// Map keys (entity -> HTMLImageElement once loaded):
//   lightCavalry, mountedArcher, heavyCavalry,
//   goblinInfantry, goblinArcher, siegeRam,
//   castle, wall, tower, background

// Entity key -> asset file path. Files are RGBA PNGs with transparent
// background, content anchored bottom-center, facing right.
const SPRITE_FILES = {
  lightCavalry: 'assets/sprites/light-cavalry.png',
  mountedArcher: 'assets/sprites/mounted-archer.png',
  heavyCavalry: 'assets/sprites/heavy-cavalry.png',
  goblinInfantry: 'assets/sprites/goblin-infantry.png',
  goblinArcher: 'assets/sprites/goblin-archer.png',
  siegeRam: 'assets/sprites/siege-ram.png',
  castle: 'assets/sprites/castle.png',
  wall: 'assets/sprites/wall.png',
  tower: 'assets/sprites/tower.png',
};

const BACKGROUND_FILE = 'assets/background.png';

// Resolves to the loaded image, or null on any failure (never rejects).
function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// Loads one entry into the map only when the image actually decoded.
async function attach(assets, key, src) {
  const img = await loadImage(src);
  if (img) assets[key] = img;
}

// Loads every sprite plus the background in parallel and returns the map.
// Resolves even when all loads fail; resolves empty when Image is undefined.
export async function loadAssets() {
  const assets = {};
  if (typeof Image === 'undefined') return assets;
  const jobs = Object.entries(SPRITE_FILES).map(([key, src]) => attach(assets, key, src));
  jobs.push(attach(assets, 'background', BACKGROUND_FILE));
  await Promise.all(jobs);
  return assets;
}
