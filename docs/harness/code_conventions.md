# JavaScript (ES modules, no build step) — Code conventions

> Instantiated by `legacy-explainer` on 2026-12-08 from the kit's
> `code_conventions/generic_template.md` for the stack detected in the code (no JS
> template exists in the kit; the project is vanilla JavaScript ES modules with no
> package manager — see `docs/game-spec.md`). The seven pillars are kept exactly as in
> the template. Every `TBD:` is replaced with a decision taken from the code or from the
> babylon-gardens stack table.

## Formatting

- No formatter is configured today (no build tooling by design). Until `babylon-gardens`
  SETUP installs one, match the established style: **2-space indentation, single quotes,
  semicolons, trailing commas in multiline structures**, ~100-character lines. Never
  hand-reformat code outside the change at hand.
- When SETUP runs, **Biome** (`biome format`) becomes the canonical formatter for this
  stack and its configuration owns indentation, line length and spacing.
- Formatting runs on every commit (`babylon-gardens` pre-commit) and is checked by the
  Quality Run; a file that is not formatter-clean fails the gate.
- Comments explain *why*, never *what* the code already says. Doc comments on exported
  symbols use `//` line comments above the declaration (the module-header comments in
  `js/engine/*.js` are the model: purpose, contract, invariants); JSDoc blocks are
  welcome but not mandatory for small factories.
- Block comments are reserved for module/package headers and for functions that were
  allowed to exceed the complexity thresholds (see "Quality and Static Analysis"); the
  comment states why.

## Naming

- Names are declarative and self-explanatory: they state what the thing is or does,
  combining the action with the object it handles (`buildSpawnSchedule`,
  `damageStructure`, `nearestGoblin`), readable by a human without AI assistance.
- No abbreviations beyond the project's universal game/math ones already in use: `id`,
  `hp`, `x`, `y`, `dt`, `px`, `ctx`, `cfg`. Short is good; ambiguous is not.
- Casing rules:
  - Files: `camelCase.js` for JS modules; `kebab-case.png` for asset files (contract:
    `SPRITE_FILES` in `js/render/assets.js`).
  - Classes: `PascalCase` (`Game`, `Renderer`, `HUD`).
  - Functions, variables, properties: `camelCase`.
  - Exported constants and config tables: `UPPER_SNAKE_CASE` (`CONFIG`, `UNIT_TYPES`,
    `GOBLIN_TYPES`, `WAVES`, `ECONOMY`).
  - Event names: lowercase single words (`'phase'`, `'message'`, `'gold'`).
- Factories name what they create (`makeUnit`, `makeGoblin`, `makeTower`,
  `makeProjectile`, `makeDrop`); draw functions name the entity they draw (`drawCastle`,
  `drawGoblin`).
- Forbidden as dumping-ground names: `Manager`, `Processor`, `Handler`, `Helper`, `Util`,
  unless the responsibility is unmistakable.
- No `Get`/`Set` prefix unless the underlying concept is literally a get/set; prefer the
  noun (`hasGold`, not `getHasGold`). Use `Compute`/`Fetch` when the call may block, fail
  or be slow.
- Do not repeat in a name what the context already says: the module name, the
  receiver/class name, the parameter names or the return types.

## Errors

- Expected business failures are **explicit return values**: Game API methods return
  `false` and set `state.message` with a human-readable reason (insufficient gold, wrong
  phase, cap reached). They are part of the function's contract and are handled by the
  caller; the HUD shows the message via the `'message'` event. Never throw for expected
  business failures.
- Unexpected startup errors preserve context and throw with a clear message (`Canvas
  #game not found`, `Canvas 2D context unavailable`) — boot must fail loudly. Never
  annotate with "failed" alone.
- Never catch an error and return success; never swallow an error without logging or
  recovery. The single sanctioned exception is the asset loader: `loadImage` resolves
  `null` on any failure **by documented contract** (the renderer falls back to procedural
  shapes). Do not "fix" it, and never swallow other errors this way.
- Never leak secrets, stack traces or internal identifiers to users; `state.message`
  strings are user-facing and must stay readable.
- Compare errors by type/identity, never by message string.

## Structure

- Framework-native, vanilla JS first; readable before clever; no premature abstraction;
  follow the existing conventions of the project before inventing new ones.
- Respect the two-layer split and file ownership from `architecture_rules.md`:
  - Engine modules (`js/engine/*`, `js/config.js`): pure data + logic, no DOM, no
    randomness, no clocks.
  - Frontend modules (`js/render/*`, `js/main.js`): read state, call the Game API, draw;
    never mutate state.
- `js/main.js` is the only composition root; wiring lives there and nowhere else.
- Entity creation goes through the factories in `js/engine/entities.js`; lane geometry
  (`laneY`) is derived deterministically from the id.
- Config tables (`UNIT_TYPES`, `GOBLIN_TYPES`, `WAVES`, `ECONOMY`) are the single source
  of balance; behavior reads them instead of hardcoding numbers.
- Design patterns only when they clarify intent and are documented for the feature
  (`docs/harness/features/feature-{name}.md`); a complexity fix is a refactor inside the
  pattern, never a pattern swap.
- ES modules only: named exports, no default exports, no globals beyond the single `Game`
  instance owned by `main.js`. Entities are plain data objects (no classes for them);
  classes exist only where behavior justifies it (`Game`, `Renderer`, `HUD`).
- Concurrency: a single synchronous `update(dt)` loop driven by `requestAnimationFrame`;
  no workers, no async in the engine, no shared mutable state across tabs.
- Agents keep edits aligned with `architecture_rules.md`; no DDD/Clean terminology unless
  enabled there; no refactor into layers without explicit need.

## Interfaces

- Small modules: export only what another layer needs (`Game`, factory functions,
  `CONFIG` tables, `loadAssets`, `Renderer`, `HUD`).
- An abstraction exists only when there are at least two real implementations or a
  documented test seam; never a wrapper class per object.
- Composition over inheritance; no base classes for entities.
- State objects are plain data (duck-typed contracts documented in `docs/game-spec.md`).
- The `ctx` passed into `stepCombat` (`{ nextId, dropGold }`) is the engine's only
  dependency-injection seam — keep it minimal.

## Tests

- Tests live in a `tests/` folder at the repo root, mirroring the production tree of
  `js/` (the architecture has no `src/` boundary, and `js/` must stay served as-is):

```
js
|_engine
    waves.js
|_tests
    |_engine
        waves.test.js
```

- Runner: **`node --test`** (Node built-in test runner — zero dependencies, consistent
  with the no-package-manager constraint). Test files end in `.test.js`.
- What is tested, the doubles allowed and the coverage focus come from
  `testing_expectation.md`; existing tests are immutable for agents (`persisted-tester`),
  except dead-code/obsolete-test removal granted to Ingegnere.

## Quality and Static Analysis

- The gate is `babylon-gardens`; every stage (format, static, security, deadcode,
  complexity, duplication, tests) must be green before a push. Tools for this stack per
  the babylon-gardens stack table: **Biome** (format + lint + security), **Oxlint +
  `eslint-plugin-sonarjs`** (cyclomatic + cognitive complexity, in one isolated npm
  project — no devDependency), **Gitleaks** (secrets), **Semgrep** (security), **jscpd**
  (duplication). ESLint/Prettier are not used.
- Thresholds (copied into `quality-baseline.json` by SETUP): cyclomatic complexity ≤ 10
  per function, cognitive complexity ≤ 15 per function, duplication ≤ 3%, security
  findings of severity medium or higher fail, any leaked secret fails.
- A function allowed to exceed the complexity thresholds must carry a block comment
  stating why; the exception is recorded in the Quality Run report as Accepted Risk and
  decided by the user, never silenced.
- No inline suppressions, ignore files, baselines or threshold bumps by agents
  (`babylon-gate`); a false positive is reported as Accepted Risk with its reason.
- Dead code is removed, not commented out; unused exports, parameters and imports fail
  the gate.