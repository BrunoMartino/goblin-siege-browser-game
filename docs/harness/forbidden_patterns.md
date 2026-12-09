# forbidden_patterns.md

> Instantiated by `legacy-explainer` on 2026-12-08 from the kit template, extended with
> the project-specific prohibitions of this static ES-module game (evidence:
> `docs/game-spec.md`, `js/engine/*`, `js/render/*`, `graphify-out/GRAPH_REPORT.md`).

## Purpose

List patterns, architectures, and implementation habits that are forbidden by default.

## Forbidden Architectures By Default

The following are forbidden unless explicitly requested by the user or enabled in
`architecture_rules.md`:

- Domain-Driven Design / DDD
- Clean Architecture
- Hexagonal Architecture
- Onion Architecture
- Ports and Adapters as a global architecture
- CQRS as a global architecture
- Event Sourcing as a global architecture

These patterns may be valid in other contexts, but they are not default choices for this
project.

## Forbidden Tooling And Dependency Patterns

- Adding a build step, bundler, transpiler, or framework (React/Vue/etc.) without
  explicit user approval — the project is static ES modules by contract.
- Adding any runtime or dev dependency (no `package.json` today) without explicit user
  approval.
- Installing language runtimes or global CLIs into the project; CLIs go on the machine
  PATH only (babylon-gardens rule).
- Polyfills for ES modules / Canvas 2D; supported browsers only.

## Forbidden Layer Violations (project-specific)

- Engine (`js/engine/*`, `js/config.js`) importing or referencing `document`, `window`,
  `canvas`, `requestAnimationFrame`, or any `js/render/*` module (INV-010).
- Frontend (`js/render/*`, `js/main.js`) mutating `game.state` — only the Game API may
  mutate state (INV-009). Renderer bookkeeping stays in renderer fields.
- `js/config.js` importing anything (it is pure data shared by both layers).
- Circular imports between engine and frontend, or any cycle (see data-flow rules; the
  graph currently reports none).
- `Math.random`, `Date.now`, or `performance.now` inside the engine (INV-006 —
  determinism).
- Duplicating balance numbers outside `js/config.js` (costs, HP, ranges, wave schedules).
- Re-implementing engine invariants in frontend code (e.g. the HUD re-checking gold
  instead of trusting the Game API return value).

## Forbidden Abstraction Patterns

- Creating interfaces or base classes for every class by default.
- Creating factories for simple object literals (the existing `make*` factories exist
  because entity creation has real branching/geometry rules).
- Creating service layers that only pass through to one method.
- Converting the config tables (`UNIT_TYPES`, `GOBLIN_TYPES`, `WAVES`) into class
  hierarchies without a documented complexity need.
- Using "Manager", "Helper", or "Util" as vague dumping grounds.
- Adding patterns because they are fashionable rather than needed.

## Forbidden Data Patterns

- Updating game state from outside the Game API (e.g. direct `state.gold -= x` in UI
  handlers).
- Persisting derived values without invalidation rules (N/A today: no persistence; if
  added, follow this rule).
- Mixing engine and render state in one object.

## Forbidden Data Flow Patterns

- Non-unidirectional data flow: data must always flow in one direction through the
  application (input → Game API → engine state → renderer reads).
- Data cycles and loops between modules, layers, or services.

Exceptions — cycles/loops are only allowed when:

1. The alternatives to avoid them are more complex, more abstract, or require
   significantly more code.
2. The user explicitly requests the loop.

## Forbidden Error Patterns

- Catching errors and returning success.
- Swallowing exceptions without logs or recovery — the only sanctioned silence is the
  asset loader's documented resolve-`null` contract (`js/render/assets.js`).
- Retrying non-idempotent operations blindly.
- Logging secrets, tokens, passwords, or sensitive PII (N/A today: no secrets exist).
- Throwing generic errors for known business failures (use `false` + `message`).
- Silent failures in the boot path (`js/main.js` must throw loudly on missing
  canvas/context).

## Forbidden Agent Patterns

- Introducing DDD/Clean Architecture without permission.
- Expanding task scope beyond the user request.
- Performing broad refactors for small changes.
- Adding dependencies without justification.
- Changing architecture because a generic best practice suggests it.
- Editing `docs/harness/*`, `especs/design-docs/*` or `implementation.md` (Ingegnere
  rule; the only exception is the babylon-gate violation record).
- Never create, edit or read `.env` (project rule).