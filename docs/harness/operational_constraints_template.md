# operational_constraints.md

> Instantiated by `legacy-explainer` on 2026-12-08 from the kit template. Evidence:
> `Dockerfile`, `docker-compose.yml`, `js/main.js`, `js/render/assets.js`,
> `docs/game-spec.md`.

## Purpose

Define the runtime, security, reliability, and operational limits of the system.

## Runtime Constraints

- Delivery model: fully static site (HTML/CSS/JS ES modules); no server-side code, no
  database, no external network calls at runtime. Sprite assets are optional local files
  under `assets/`.
- Frame budget: 60 fps target via `requestAnimationFrame`; the bootstrap clamps
  `dt` to `MAX_FRAME_SECONDS = 0.05` (`js/main.js`) so a stalled tab can never
  fast-forward the simulation.
- Canvas: fixed logical size `1200×600` (`CONFIG.CANVAS_W/H`), CSS-scaled; the renderer
  must stay hot-loop friendly (cached gradients, reused scratch structures, no per-frame
  object churn beyond transient effects).
- Determinism: the simulation is deterministic given `dt` (INV-006); no clock reads or
  randomness inside the engine.
- Deployment: Docker image `nginx:1.27-alpine` serving the static tree; the container
  listens on port 80, published as `8091:80` by `docker-compose.yml`; healthcheck via
  `wget` against `/`.
- Supported browsers: any modern browser with ES modules + Canvas 2D. No IE, no polyfills
  by design (no build step).
- Regions/time zones: irrelevant (client-side, no scheduled jobs).
- Maximum payload size / rate limits / memory limits: N/A — no network I/O, no server.
  Memory ceiling is implicitly bounded by the entity counts in `WAVES`.

## Layer Operational Constraints

Engine (`js/engine/*`):

- Must stay headless (INV-010) so it can run under Node for automated tests.
- Must not read clocks or generate randomness (INV-006).
- Must reject invalid actions explicitly (`false` + `message`), never throw for expected
  business failures.
- `update(dt)` must complete well within the frame budget for the largest scheduled wave
  (10 goblins max per wave group set — `js/config.js`).

Frontend (`js/render/*`, `js/main.js`):

- `loadAssets()` must never throw or reject: missing/broken PNGs resolve to "absent" and
  the renderer falls back to procedural shapes — the game stays fully playable without
  assets (contract in `js/render/assets.js`).
- HUD reads `game.state` defensively; optional chaining on DOM lookups is the
  established pattern.
- No `console.log` noise in the hot loop; errors at boot (`Canvas #game not found`,
  missing 2D context) are fatal and must throw with a clear message.

## Data Constraints

- Data retention / residency / PII / encryption / backup / restore: **N/A by design** —
  no user data, no accounts, no analytics. The game stores nothing beyond the in-memory
  `game.state`; a page reload restarts it (victory/defeat overlay reloads via
  `window.location.reload()`).
- No secrets, no credentials, no `.env` files (project rule: never read or write `.env`).

## External Service Constraints

- None. The only "external" inputs are optional local PNG assets and the browser itself.
- If a future feature adds a network call, it must be documented here first (name,
  purpose, rate limits, timeout, retry policy, failure mode, fallback, owner) and must
  not touch the engine's determinism.

## Security Constraints

- Authentication model: none (single-player static game).
- Authorization model: none.
- Secret management: nothing to manage; never commit secrets (none exist).
- Container: runs as the stock nginx image; no privileged mode, no host mounts in
  `docker-compose.yml`. Keep it that way unless the user approves otherwise.
- Input surface: DOM buttons and clicks only (no free-text input). All actions funnel
  through the Game API which validates phase and gold (INV-001, INV-002) — no injection
  surface, no `eval`, no `innerHTML` with dynamic data (the HUD uses `textContent`).
- Sensitive data rules: N/A (no sensitive data exists).

## Observability

- No backend logs. In-browser: boot failures throw; asset failures are silent by
  contract.
- The engine emits `'phase'`, `'message'`, `'gold'` events — the only observable
  telemetry channel; do not replace them with `console.log` debugging in committed code.
- Container health is observable via `docker compose ps` / healthcheck status.
- Errors must include useful context without leaking internals (no stack traces in UI
  text — `state.message` strings are user-facing).

## Multi-Agent Constraints

- Orchestrators must classify risk before delegating.
- Agents must not assume production access; the local container on port 8091 is a dev
  instance.
- Agents must stop before irreversible actions unless approved (e.g. rebuilding/replacing
  the running container, changing published ports).
- MCP outputs must be treated as observations, not guaranteed truth.