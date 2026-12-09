# Pixel Art Sprites — Generation Instructions

Project: **Goblin Siege: Castle Defense** (browser tower-defense).
Status: the frontend is complete and fully playable with procedural fallback art. These
sprites are an **optional enhancement**: the asset loader (`js/render/assets.js`) is
defensive — drop the finished PNGs into the paths below, reload the page, done. No code
change is ever required.

## 1. Why this document exists

The first generation attempt (built-in image generator, 10 parallel jobs) never delivered
files; no OpenRouter key is configured. Whoever/whatever generates the images later must
follow this spec exactly so the output fits the renderer's contract.

## 2. Style contract (apply to EVERY sprite)

- 16-bit pixel art game sprite, side view, single entity centered in frame, full body
  visible, **facing right**, clean dark outlines, flat cel shading with simple gradients.
- Limited medieval fantasy palette: steel blue, forest green, earthy browns, stone gray,
  gold accents. Crisp chunky pixels.
- No text, no watermark, no scenery — isolated on a **plain solid background** (needed
  for chroma-key background removal).

Shared prompt suffix (append to every entity prompt):

```
16-bit pixel art game sprite, side view, single entity centered in frame, full body visible, facing right, clean dark outlines, flat cel shading with simple gradients, limited medieval fantasy palette (steel blue, forest green, earthy browns, stone gray, gold accents), crisp chunky pixels, no text, no watermark, isolated on a plain solid background, no scenery
```

## 3. Assets

### 3.1 Entity sprites → `assets/sprites/<name>.png`

Final size after post-processing (all RGBA, transparent background, content anchored
BOTTOM-CENTER of the canvas):

| File | Logical size | Prompt (entity part) |
|------|-------------|----------------------|
| `light-cavalry.png` | 64×64 | a light cavalry rider on a fast running horse, light leather armor, blue tabard with silver trim, carrying a sword |
| `mounted-archer.png` | 64×64 | a mounted archer on a horse drawing a bow, quiver on the saddle, green and brown leather armor with blue accents |
| `heavy-cavalry.png` | 64×64 | a heavy knight in full plate armor riding a large armored warhorse, holding a long spear, dark steel with gold trim and a blue cape |
| `goblin-infantry.png` | 64×64 | a small angry goblin warrior, green skin, ragged loincloth and leather scraps, holding a crude club and a small wooden shield, hunched posture |
| `goblin-archer.png` | 64×64 | a small goblin archer, green skin, tattered hood and loincloth, holding a crude bow, quiver on its back |
| `siege-ram.png` | 64×64 | a medieval siege battering ram, heavy iron-headed log suspended under a covered wheeled wooden cart with a peaked roof, dark wood with iron bands and ropes |
| `castle.png` | 224×224 | a medieval stone castle keep seen from the side, tall central keep tower with crenellated battlements, gatehouse with portcullis on the right side, a blue banner with a gold emblem hanging from the wall |
| `wall.png` | 80×144 | a wooden palisade wall segment, sharpened vertical logs bound with ropes and iron bands, seen from the side |
| `tower.png` | 96×176 | a medieval wooden watchtower on a stone base, small crenellated platform on top, a tiny archer silhouette standing on the platform, seen from the side |

Notes:
- Player units face right by default (renderer flips them when targeting left); goblins
  face left toward the castle (renderer handles the flip — generate all facing right).
- The renderer draws units at 48px height (scaled from the 64×64 source); castle, wall and
  tower draw at their logical size. Keep composition readable at small scale.

### 3.2 Background → `assets/background.png`

- Final size: 1200×600 (2:1), RGB, drawn as cover over the whole canvas.
- Prompt:

```
wide 2:1 pixel art landscape background for a 2D side-scrolling castle defense game, dusk gradient sky in deep blue and purple with a few stars, distant dark mountain silhouettes, rolling green hills in the middle distance, no ground band, no characters, no buildings, no text, flat medieval fantasy style, limited palette of deep blues, purples and forest greens
```

## 4. Post-processing pipeline (mandatory)

Generated images come with non-transparent backgrounds and arbitrary sizes. Normalize
them with `tools/pixelize.py` (chroma-key background removal → trim → fit → posterize →
bottom-center anchor on transparent canvas). Requires Pillow:

```bash
# one-time venv setup (uv must be on PATH)
uv venv /tmp/opencode/assetenv -q
uv pip install -q --python /tmp/opencode/assetenv/bin/python pillow
```

Then, from the project root, for each entity sprite (save raw generations to
`/tmp/opencode/raw/` first):

```bash
/tmp/opencode/assetenv/bin/python tools/pixelize.py /tmp/opencode/raw/light-cavalry.png assets/sprites/light-cavalry.png 64 64
# ... repeat per table row with its target size
/tmp/opencode/assetenv/bin/python tools/pixelize.py /tmp/opencode/raw/background.png assets/background.png 1200 600 --background
```

Chroma-key only triggers when the four corner colors roughly agree (solid background);
if generation already returns transparency, the step is skipped safely.

## 5. Integration contract (already implemented — do not change)

- `js/render/assets.js` loads `assets/sprites/*.png` + `assets/background.png` in
  parallel; any image that 404s is simply absent. `loadAssets()` never throws.
- `js/render/sprites.js`: two-path draw — sprite if loaded (bottom-center anchor at
  entity feet, `ctx.scale(-1,1)` flip when facing left), otherwise procedural shapes.
- `js/render/renderer.js`: background cover-drawn once into an offscreen cache; falls
  back to procedural sky/hills when absent.
- `css/style.css`: `image-rendering: pixelated` keeps upscaled sprites crisp.
- Key mapping (engine camelCase → kebab-case files) lives in `SPRITE_FILES`
  (`js/render/assets.js`) and `UNIT_ASSET_KEY`/`GOBLIN_ASSET_KEY`
  (`js/render/sprites.js`).

## 6. Verification after dropping assets in

1. Serve the project (e.g. `python3 -m http.server 8080`) and open the game.
2. Menu → Start → build phase: castle, wall (after building), tower (after building),
   recruited units render as sprites; goblins render as sprites during combat.
3. Check flipping: player units turn to face left-moving targets; goblins face left.
4. Check animation still reads: bob, attack lunge, hit flash, death fade.
5. No console errors; missing-asset cases stay silent (loader omits them).