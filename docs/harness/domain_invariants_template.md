# domain_invariantes.md

> Instantiated by `legacy-explainer` on 2026-12-08 from the kit template. Evidence:
> direct source inspection of `js/engine/*` and `js/config.js` (the graph confirms the
> module boundaries; the invariants themselves are source-level facts). There is no
> database and no concurrency: all invariants live in the headless engine and must hold
> after every `update(dt)` call and every Game API action.

## Purpose

Define the business truths that must always remain valid.

## What Is A Domain Invariant?

A domain invariant is a rule that must always be true for the business, regardless of
which action, simulation tick, or agent changed the system.

It is stronger than a simple validation. A validation usually checks whether one input is
acceptable. An invariant protects the consistency of the business state over time.

Example (from this project):

- Validation: "the player has enough gold to recruit."
- Invariant: "gold is never negative after any action or simulation tick."

## Invariants

### INV-001: Phase machine is closed and guarded

Description:

- `state.phase` is always one of `'menu' | 'build' | 'combat' | 'victory' | 'defeat'`.
- All build-phase actions (`recruit`, `buildWall`, `buildTower`, `repairCastle`,
  `startWave`) are rejected (return `false`, set `message`) outside the `'build'` phase —
  enforced by `_requireBuildPhase()` in `js/engine/game.js`.
- `start()` only works from `'menu'`.

Business reason:

- The phase machine is the game's contract with the HUD; illegal actions must never
  silently mutate state.

Must always be true when: any action is invoked, at any point in the loop.

Applies to:

- Engine: `js/engine/game.js` (all public methods), `js/engine/state.js` (phase field).
- Frontend: `js/render/hud.js` (overlays/labels keyed by phase).

Enforced by:

- Service rule: `_requireBuildPhase()` guard; phase transitions only through
  `_setPhase()`, which emits the `'phase'` event.
- Test coverage: pending (see `testing_expectation.md`).

Failure impact: state corruption, HUD desync, untestable game logic.

### INV-002: Gold is never negative

Description:

- Every spend (`recruit`, `buildWall`, `buildTower`, `repairCastle`) checks
  `state.gold >= cost` **before** deducting; on failure it sets a message and returns
  `false` without touching state.
- Gold only increases via goblin drops (`collectGoblinGold`) and the wave bonus
  (`waveBonus(wave) = 25 + wave * 10` in `js/engine/economy.js`).

Business reason:

- The economy is the core progression loop; an overdraft would break balance and state
  consistency.

Must always be true when: after every action and every simulation tick.

Applies to:

- Engine: `js/engine/game.js`, `js/engine/economy.js`.

Enforced by:

- Service rule: balance checks preceding every deduction in `Game`.
- Test coverage: pending.

Failure impact: negative gold, invalid purchases, broken economy.

### INV-003: Castle HP is bounded and defeat is terminal

Description:

- `state.castle.hp` is clamped to `[0, maxHp]` (repair uses `Math.min`; the damage path
  sets exactly `0` when it crosses the threshold in `_resolveWaveOutcome`).
- `castle.hp <= 0` → phase `'defeat'` immediately, before any wave-clear logic.

Business reason:

- The castle is the lose condition; it must never show negative HP or recover from
  defeat.

Must always be true when: after every `update(dt)` and every repair.

Applies to:

- Engine: `js/engine/game.js` (`_resolveWaveOutcome`, `repairCastle`),
  `js/engine/combat.js` (`damageStructure`).

Enforced by:

- Service rule: clamp + terminal-phase check.
- Test coverage: pending.

Failure impact: impossible states, stuck phases.

### INV-004: Structures are capped

Description:

- At most one wall (`buildWall` rejects when `state.wall` exists).
- At most `CONFIG.TOWER_MAX` (3) towers (`buildTower` rejects beyond the cap).
- Walls absorb damage first while standing; when wall HP ≤ 0 the wall becomes `null` and
  further damage hits the castle.

Business reason:

- Placement caps are the strategic constraint of the build phase.

Must always be true when: after every build action and after every structure hit.

Applies to:

- Engine: `js/engine/game.js` (`buildWall`, `buildTower`),
  `js/engine/combat.js` (`structureTarget`, `damageStructure`).

Enforced by:

- Service rule: cap checks in the Game API; target ordering in `structureTarget`.
- Test coverage: pending.

Failure impact: unlimited fortifications, broken balance.

### INV-005: Goblins only attack structures

Description:

- All goblins (including siege rams) target the wall-then-castle line; goblins never
  target or damage player units.
- Player units and towers target the **nearest alive goblin** within range.

Business reason:

- The documented combat model (`docs/game-spec.md`): units are a screening force, not a
  goblin target.

Must always be true when: during every combat tick.

Applies to:

- Engine: `js/engine/combat.js` (`structureTarget`, `stepGoblins`, `nearestGoblin`).

Enforced by:

- Service rule: targeting functions never mix the two directions.
- Test coverage: pending.

Failure impact: wrong difficulty curve, contract violation.

### INV-006: The engine is deterministic

Description:

- No `Math.random`, `Date.now`, or `performance.now` inside `js/engine/` or
  `js/config.js` (verified: zero occurrences).
- Given the same initial state and the same `dt` sequence, `update(dt)` must produce
  identical state. Spawns come from the precomputed schedule (`buildSpawnSchedule`).

Business reason:

- Reproducibility enables testing and fair play; the frontend clamps `dt` (50 ms max) but
  the engine itself must not read clocks.

Must always be true when: always.

Applies to: the whole engine layer.

Enforced by:

- Forbidden patterns (`forbidden_patterns.md`) + code review; no automated check yet (see
  `testing_expectation.md` → replay guard).

Failure impact: unreproducible bugs, untestable logic.

### INV-007: Entities are removed exactly once and gold drops exactly once

Description:

- `damageGoblin`/`damageUnit` early-return when `hp <= 0` and splice the dead entity in
  the same tick it dies.
- A goblin's gold is credited exactly once per death, via `ctx.dropGold` (auto-collect;
  `drops` entries are visual-only pops with a finite lifetime).

Business reason:

- Double drops or double removals corrupt the economy and rendering.

Must always be true when: after every combat tick.

Applies to:

- Engine: `js/engine/combat.js`, `js/engine/economy.js`.

Enforced by:

- Service rule: `hp <= 0` guards at the top of both damage functions.
- Test coverage: pending.

Failure impact: gold inflation, ghost entities.

### INV-008: A wave is cleared only when fully spawned and fully dead

Description:

- Wave-clear requires `goblins.length === 0` **and** the spawn schedule exhausted
  (`_spawnCursor >= _spawnSchedule.length`).
- On clear: bonus gold, `wave += 1`, phase `'build'` — or `'victory'` when the cleared
  wave was `CONFIG.TOTAL_WAVES` (10).

Business reason:

- Premature clears would skip goblins or end the game early.

Must always be true when: after every combat tick.

Applies to:

- Engine: `js/engine/game.js` (`_resolveWaveOutcome`).

Enforced by:

- Service rule: dual condition (no goblins + schedule exhausted).
- Test coverage: pending.

Failure impact: lost waves, early victory.

### INV-009: The frontend never mutates game state

Description:

- `js/render/*` and `js/main.js` only read `game.state` and call the Game API. The HUD
  observes `'message'` via the event bus and displays a toast; it does not write to
  `state.message` or any other state field. Renderer bookkeeping (snapshots, ghosts,
  cached gradients) lives in renderer fields, never in `state`.

Business reason:

- Single source of truth; prevents hidden state divergence and nondeterministic
  rendering.

Must always be true when: always.

Applies to: the whole frontend layer.

Enforced by:

- Architecture contract (`docs/game-spec.md`, `architecture_rules.md`); code review.
- Test coverage: pending (DOM-stub contract tests).

Failure impact: hidden state divergence, nondeterministic rendering.

### INV-010: The engine never touches the DOM

Description:

- No `document`, `window`, `canvas`, or `requestAnimationFrame` references in
  `js/engine/*` or `js/config.js` (verified: zero occurrences outside comments).

Business reason:

- The engine must stay headless so it can run under Node for testing.

Must always be true when: always.

Applies to: the whole engine layer.

Enforced by:

- Architecture contract; forbidden patterns; code review. Any engine test importing a
  DOM global is the tripwire.
- Test coverage: pending.

Failure impact: engine becomes untestable in Node; layer split collapses.

## Common Enforcement Points

Engine (services equivalent):

- All invariants are enforced inside `js/engine/*` functions and must stay there — the
  frontend must never re-implement or duplicate them (e.g. the HUD must not re-check
  gold; it trusts the Game API return value).

Config (`js/config.js`):

- Balance constants (costs, HP, ranges, wave schedules) are the single source; agents
  must change balance by editing config, not by patching behavior in multiple places.

## Concurrency Rules

- None apply today: the game runs a single synchronous `update(dt)` loop in one tab. No
  transactions, locks, or idempotency keys.
- If a future feature introduces async work (e.g. asset preloading during play), it must
  document its synchronization contract here and must not touch engine invariants.

## Agent Rules

- Agents must check this file before changing business behavior.
- Agents must not weaken invariants without explicit approval.
- Any change affecting an invariant must include tests.
- Reviewer agents must identify touched invariants.