# Graph Report - project  (2026-12-08)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 396 nodes · 864 edges · 25 communities (13 shown, 12 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 59 edges (avg confidence: 0.85)
- Token cost: 30,655 input · 364 output

## Community Hubs (Navigation)
- Toolchain Setup Script
- Game Config and Combat
- Go Scoring and Findings
- Procedural Sprite Generation
- Sprite Drawing Helpers
- OpenRouter Image API Client
- Canvas Game Renderer
- Game Boot and Assets
- Biome Lint Config
- Game State and Actions
- Multi-Language Run Script
- Pixel-Art Image Postprocessing
- WordPress Script Enqueue
- Stack Detection Script
- Log Aggregation Script
- Encoder Extraction Script
- GSAP Vendoring Script
- Image Optimization Script
- Sprite Frame Slicing
- Check Script
- Amaterasu UI Module

## God Nodes (most connected - your core abstractions)
1. `Renderer` - 26 edges
2. `Canvas` - 22 edges
3. `Game` - 20 edges
4. `line()` - 16 edges
5. `run.sh script` - 14 edges
6. `HUD` - 13 edges
7. `have()` - 11 edges
8. `setup.sh script` - 11 edges
9. `castle()` - 10 edges
10. `drawCastle()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `boot()` --calls--> `Game`  [EXTRACTED]
  js/main.js → js/engine/game.js
- `boot()` --calls--> `Renderer`  [EXTRACTED]
  js/main.js → js/render/renderer.js
- `searchFile()` --references--> `Index`  [EXTRACTED]
  .opencode/skills/amaterasu/_jutsu/ui-ux-pro-max/cli/internal/search/search.go → .opencode/skills/amaterasu/_jutsu/ui-ux-pro-max/cli/internal/bm25/bm25.go
- `boot()` --calls--> `HUD`  [EXTRACTED]
  js/main.js → js/render/hud.js
- `spawnArrow()` --calls--> `makeProjectile()`  [EXTRACTED]
  js/engine/combat.js → js/engine/entities.js

## Import Cycles
- None detected.

## Communities (25 total, 12 thin omitted)

### Community 0 - "Toolchain Setup Script"
Cohesion: 0.09
Nodes (44): arch_name(), baseline_value(), composer_tool(), download(), ensure_gitignore(), fail(), go_tool(), has_go() (+36 more)

### Community 1 - "Game Config and Combat"
Cohesion: 0.10
Nodes (34): CONFIG, ECONOMY, GOBLIN_TYPES, UNIT_TYPES, WAVES, applyImpact(), damageGoblin(), damageStructure() (+26 more)

### Community 2 - "Go Scoring and Findings"
Cohesion: 0.10
Nodes (27): checkDef, Finding, Result, ScoredDoc, Domain, checks(), discoverRoots(), mergeExts() (+19 more)

### Community 3 - "Procedural Sprite Generation"
Cohesion: 0.12
Nodes (20): background(), banded(), Canvas, castle(), contact_sheet(), displaced(), goblin_archer(), goblin_infantry() (+12 more)

### Community 4 - "Sprite Drawing Helpers"
Cohesion: 0.15
Nodes (36): assetFor(), blitSprite(), CASTLE_SPRITE, drawCastle(), drawCastleBanner(), drawCracks(), drawDrop(), drawGoblin() (+28 more)

### Community 5 - "OpenRouter Image API Client"
Cohesion: 0.17
Nodes (12): api_key(), cost(), data_url(), _headers(), request(), list_models(), main(), list_models() (+4 more)

### Community 7 - "Game Boot and Assets"
Cohesion: 0.18
Nodes (8): boot(), findCanvas(), startLoop(), attach(), loadAssets(), loadImage(), SPRITE_FILES, HUD

### Community 8 - "Biome Lint Config"
Cohesion: 0.11
Nodes (18): source, assist, actions, enabled, files, includes, formatter, enabled (+10 more)

### Community 10 - "Multi-Language Run Script"
Cohesion: 0.24
Nodes (17): baseline(), emit(), emit_text(), has_go(), has_js(), has_php(), has_python(), join_by() (+9 more)

### Community 11 - "Pixel-Art Image Postprocessing"
Cohesion: 0.27
Nodes (6): chroma_key(), fit_asset(), fit_background(), main(), posterize_rgba(), _touch_transparent()

### Community 12 - "WordPress Script Enqueue"
Cohesion: 0.38
Nodes (4): {closure#1}(), {closure#2}(), {closure#4}(), sugoi_is_page()

### Community 13 - "Stack Detection Script"
Cohesion: 0.60
Nodes (3): has(), rg_(), detect_stack.sh script

### Community 14 - "Log Aggregation Script"
Cohesion: 0.60
Nodes (3): aggregate.sh script, tool_error(), valid_json()

## Knowledge Gaps
- **2 isolated node(s):** `PATH`, `github.com/michelangelo/amaterasu-ui`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 72 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Renderer` connect `Canvas Game Renderer` to `Sprite Drawing Helpers`, `Game Boot and Assets`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **What connects `PATH`, `github.com/michelangelo/amaterasu-ui` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Toolchain Setup Script` be split into smaller, more focused modules?**
  _Cohesion score 0.08776595744680851 - nodes in this community are weakly interconnected._
- **Why does `Game` connect `Game State and Actions` to `Game Config and Combat`, `Game Boot and Assets`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **Should `Game Config and Combat` be split into smaller, more focused modules?**
  _Cohesion score 0.10144927536231885 - nodes in this community are weakly interconnected._
- **Why does `CONFIG` connect `Game Config and Combat` to `Sprite Drawing Helpers`, `Game Boot and Assets`?**
  _High betweenness centrality (0.014) - this node is a cross-community bridge._
- **Should `Go Scoring and Findings` be split into smaller, more focused modules?**
  _Cohesion score 0.09595959595959595 - nodes in this community are weakly interconnected._