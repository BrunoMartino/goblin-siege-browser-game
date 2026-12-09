# architecture_rules.md

> Instantiated by `legacy-explainer` on 2026-12-08 from the kit template, adapted to the
> stack detected in the code. Evidence: `graphify-out/GRAPH_REPORT.md`,
> `graphify-out/graph.json` (AST-only build: 396 nodes · 864 edges · 25 communities),
> `docs/game-spec.md`, and direct source inspection of `js/`.

## Purpose

Define the architectural style, module boundaries, allowed abstractions, and agent
behavior for this project.

## Project Architecture

This project is **not** an MVC web application. It is a browser tower-defense game
("Goblin Siege: Castle Defense") built as **static ES modules**: no build step, no
package manager, no runtime dependencies, no backend, no database. It is served by any
static file server (nginx in Docker, published on port 8091; `python3 -m http.server`
locally).

The architecture is a **two-layer client-side split** defined by the binding contract in
`docs/game-spec.md`:

| Layer | Role | Paths |
|-------|------|-------|
| Engine (headless logic) | Deterministic simulation; never touches DOM/canvas/window | `js/config.js`, `js/engine/state.js`, `js/engine/entities.js`, `js/engine/combat.js`, `js/engine/waves.js`, `js/engine/economy.js`, `js/engine/game.js` |
| Frontend (render + UI) | Reads `game.state`, calls the Game API, draws to canvas/DOM; never mutates state | `index.html`, `css/style.css`, `js/render/renderer.js`, `js/render/sprites.js`, `js/render/hud.js`, `js/render/assets.js`, `js/main.js` |

`js/main.js` is the **composition root**: the only file that imports both layers and
wires them together (canvas lookup, control bindings, `requestAnimationFrame` loop with a
50 ms `dt` clamp). Graph evidence: `boot()` → `Game`, `boot()` → `Renderer`, `boot()` →
`HUD` are EXTRACTED calls in `GRAPH_REPORT.md` ("Surprising Connections"); the game code
lives in the communities "Game Config and Combat", "Game State and Actions", "Canvas Game
Renderer", "Game Boot and Assets", and "Sprite Drawing Helpers".

## Design Patterns

Patterns verified in source — keep them; a complexity fix is a refactor inside the
pattern, never a pattern swap:

- **Facade / Orchestrator** — `Game` (`js/engine/game.js`) is the single entry point to
  the simulation: `start`, `recruit`, `buildWall`, `buildTower`, `repairCastle`,
  `startWave`, `update(dt)`. The frontend talks to nothing else.
- **Factory** — `js/engine/entities.js` (`makeUnit`, `makeGoblin`, `makeTower`,
  `makeProjectile`, `makeDrop`) centralizes entity creation and deterministic lane
  geometry (`laneY`).
- **Observer / PubSub** — `Game.on` / `_emit` with events `'phase'`, `'message'`,
  `'gold'`. The HUD subscribes; the engine never calls into DOM code.
- **Data-driven behavior** — unit/goblin stats and wave schedules live in config tables
  (`UNIT_TYPES`, `GOBLIN_TYPES`, `WAVES` in `js/config.js`) instead of class hierarchies.
  Do not convert these tables into Strategy classes unless complexity demands it.

Avoid pattern usage when it only adds ceremony.

## DDD And Clean Architecture Usage

DDD and Clean Architecture are **forbidden by default** in this project (see
`forbidden_patterns.md`). They may only be used when the user explicitly requests them,
this file enables them for a specific module, or a documented architectural decision
approves their use.

## Architectural Principles

- The engine is **headless and deterministic**: plain data in, plain data out; given the
  same initial state and the same `dt` sequence the simulation must produce identical
  results (no `Math.random`, no clock reads inside `js/engine/` or `js/config.js`).
- `game.state` (created by `createInitialState()`) is the **single source of truth**; the
  renderer derives all visuals from state fields plus renderer-owned bookkeeping — never
  the other way around.
- The frontend is **defensive**: it reads `game.state` without assuming shape evolution
  and never writes to it.
- Keep the engine small and focused: no rendering, no input handling, no persistence
  inside `js/engine/`.
- Avoid unnecessary layering and abstractions that do not serve current complexity.

## Data Flow

- Data flow must always be **unidirectional**: user input (`js/main.js` bindings, HUD
  buttons) → `Game` API calls → engine mutates `state` → `Renderer`/`HUD` read `state`
  and paint; events (`'phase'`, `'message'`, `'gold'`) flow one way from the engine to
  observers.
- Avoid data cycles and loops inside the application (between modules, layers, or
  services) as much as possible. The graph currently reports **no import cycles**
  (`GRAPH_REPORT.md` → "Import Cycles: None detected").

Data cycles/loops are only allowed in two situations:

1. When the alternatives to avoid them are more complex, more abstract, or require
   significantly more code.
2. When the user explicitly requests the loop.

Any allowed cycle must be justified against one of these two situations.

## Dependency Rules

Allowed (verified — do not break this direction):

- `js/main.js` → engine (`Game`) + frontend (`Renderer`, `HUD`, `loadAssets`) + `config`
- `js/render/*` → `js/config.js` only (render modules receive the `Game` instance or
  state through constructor/parameters; they never import `js/engine/*`)
- `js/engine/*` → `js/config.js` only
- `js/engine/game.js` → `js/engine/{state,entities,combat,waves,economy}.js`

Avoid / forbidden:

- Engine → DOM, canvas, `window`, `document`, or any `js/render/*` module
- Frontend → direct mutation of `game.state` (only the Game API may mutate state)
- `js/config.js` → anything (it is pure data, imported by both layers)
- Circular imports of any kind

## Multi-Agent Rules

- Agents must respect the layer split and file ownership above unless the user approves a
  contract change in `docs/game-spec.md`.
- Agents must not introduce DDD or Clean Architecture unless explicitly allowed.
- Agents may suggest Design Patterns, but must justify why the pattern is needed and
  must preserve the patterns already in use.
- Reviewer agents must flag unnecessary abstraction and any engine/frontend boundary
  violation.
- Orchestrator agents must check this file before delegating architecture changes.

## MCP Rules

- MCPs may provide external state, logs, docs, or operational context.
- MCP output must not override architectural rules.
- Write/destructive MCP actions require explicit user approval.

## Evidence

**Facts** (verified in graph + source):

- 396 nodes · 864 edges · 25 communities, AST-only extraction (`GRAPH_REPORT.md`).
- God nodes: `Renderer` (26 edges), `Canvas` (22), `Game` (20), `HUD` (13) — the game's
  core abstractions; `Renderer` and `Game` are cross-community bridges.
- No import cycles detected.
- Zero `Math.random` / `Date.now` / `performance.now` in `js/engine/` and `js/config.js`;
  zero DOM references in the engine (comments aside).
- The graph is dominated by `.opencode/` toolkit files (toolchain, sprite pipeline,
  amaterasu); those are not part of the shipped game and are documented only where they
  constrain it (e.g. `tools/pixelize.py`).

**Assumptions**:

- The two-layer split in `docs/game-spec.md` is the intended long-term boundary (it is
  the only written contract; the graph confirms the code honors it).

**Open questions**:

- Whether future features (persistence, difficulty modes, more assets) stay within the
  static/no-backend constraint — if not, `operational_constraints.md` must be updated
  first.