# testing_expectation.md

> Instantiated by `legacy-explainer` on 2026-12-08 from the kit template. Evidence: no
> test suite exists yet; the engine is headless and deterministic, which makes it
> directly testable under Node with zero dependencies.

## Purpose

Define the testing expectations for this project: a static ES-module browser game with a
headless, deterministic engine.

## Testing Philosophy

- Test behavior, not implementation details.
- Keep tests close to the level of risk: **the engine is the risk core** (economy,
  combat, phase machine); the frontend is verified by manual checklist plus, where cheap,
  DOM-stub tests.
- Domain invariants (`domain_invariants_template.md`, INV-001…INV-010) must be tested
  directly.
- Bug fixes require regression tests.
- Zero-dependency rule: tests use the Node built-in runner (`node --test`) — no test
  frameworks, no mocking libraries, no jsdom unless the user approves a dependency.

## Test Layout And Runner

- Files: `tests/**/<mirrored>.test.js` (mirror of `js/`), e.g.
  `js/engine/waves.js` → `tests/engine/waves.test.js`.
- Runner: `node --test tests/` from the repo root. No build step, no transpilation — ES
  modules run natively in Node.
- Engine tests import engine modules directly; they must never need a DOM (that is also
  the INV-010 tripwire).

## Engine Test Expectations (automated, mandatory)

Phase machine (`game.js`):

- `start()` only from `'menu'`; build actions rejected outside `'build'` (INV-001).
- Wave-clear → bonus + `wave += 1` → `'build'`; wave 10 cleared → `'victory'`; castle
  HP ≤ 0 → `'defeat'` (INV-003, INV-008).

Economy (`game.js`, `economy.js`):

- Gold never goes negative; every spend path rejects insufficient funds without mutating
  state (INV-002).
- Goblin death credits gold exactly once; wave bonus formula `25 + wave * 10` (INV-007).

Combat (`combat.js`):

- Targeting: nearest alive goblin for player units/towers; goblins hit wall-then-castle
  and never units (INV-005).
- Melee applies instantly; ranged spawns a traveling projectile that resolves impact.
- Dead entities are spliced exactly once; wall destruction falls through to the castle.

Waves (`waves.js`):

- `buildSpawnSchedule` produces the expected deterministic timeline for every wave
  (group ordering, intervals); unknown wave numbers yield `[]`.

Determinism (INV-006):

- Replay guard: run the same scripted playthrough twice and assert identical final state.

## Frontend Test Expectations

- `Renderer`/`HUD`/`sprites` are manual-verified (checklist in
  `especs/spritesPixelArt.md` §6): menu → build → combat transitions render, sprites and
  procedural fallbacks both work, flipping and animation read correctly, no console
  errors.
- Cheap DOM-stub tests are allowed where they protect a real contract (e.g. `HUD.refresh`
  reads defensive fields) using hand-rolled stubs — no jsdom dependency.
- `loadAssets` contract test (Node, no `Image` global): resolves to an empty map, never
  throws.

## Design Pattern Test Expectations

Factory (`entities.js`):

- Test created fields per type and the deterministic `laneY`.

Observer (`Game.on`/`_emit`):

- Test event firing for `'phase'`, `'message'`, `'gold'`.

Facade (`Game`):

- Test that all public methods return booleans and guard phase/gold.

## Minimum Requirements

Every change should include:

- Relevant automated tests (engine changes: `node --test` must pass).
- Regression coverage for fixed bugs.
- Tests for affected domain invariants.
- Manual verification notes only when automation is insufficient (frontend).

## Current State (2026-12-08)

- **No test suite exists yet.** Verification so far was ad hoc: `node --check` on every
  file and a scripted greedy headless playthrough reaching victory.
- Establishing `tests/` with the cases above is the first testing task for any future
  wave; Ingegnere's Quality Run `tests` stage must go green.

## Agent Rules

- Agents must add focused tests for changed behavior.
- Agents must not add broad brittle tests just to increase coverage.
- Reviewer agents must flag missing invariant tests.
- Test agents must report what was run and what was not run.