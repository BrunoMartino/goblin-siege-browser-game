# features/feature-castle-defense.md

> Created by `legacy-explainer` on 2026-12-08. Evidence: `graphify-out/GRAPH_REPORT.md`
> (communities "Game Config and Combat", "Game State and Actions", "Game Boot and
> Assets"; `boot()` → `Game`/`Renderer`/`HUD` EXTRACTED calls), `graphify-out/graph.json`,
> `docs/game-spec.md`, and direct source inspection of `js/`.
>
> **Status: PENDING.** The 4 mandatory questions below have not been answered by the
> user. Per the features harness rules, the question-derived sections stay pending and
> are never fabricated; the evidence-backed sections (Depende de / Fluxo / Casos de erro
> / Critério de aceite / Design Patterns) are filled from the graph and source, with
> citations.

## Feature: Castle Defense

### Depende de

- None — root feature; it is the only feature in the project. All engine subsystems
  (`state`, `entities`, `combat`, `waves`, `economy`) and frontend subsystems
  (`renderer`, `sprites`, `hud`, `assets`) are internal to this feature, not separate
  features.

### Descrição

**PENDING — requires the user's answer to question 1** (see "The 4 mandatory questions"
below). Not derived from code on the user's behalf.

### Problema

**PENDING — requires the user's answer to question 2.**

### Solução e trade-offs

**PENDING — requires the user's answer to question 3.**

### Fluxo (given/when/then)

Evidence: `docs/game-spec.md` ("Game flow"), `js/engine/game.js` (phases via
`_setPhase`, guarded by `_requireBuildPhase`), `js/engine/waves.js`
(`buildSpawnSchedule`), graph community "Game Config and Combat".

- Dado fase `'menu'`
- Quando o jogador clica em Start
- Então fase passa a `'build'`, wave = 1, mensagem de recrutamento (evento `'phase'` +
  `'message'`)

- Dado fase `'build'` e ouro suficiente
- Quando o jogador recruta uma unidade, constrói a muralha (uma vez), constrói uma
  torre (máx. 3) ou repara o castelo
- Então o estado é atualizado pela Game API e o evento `'gold'`/`'message'` é emitido;
  nunca há mutação fora da API (INV-002, INV-004, INV-009)

- Dado fase `'build'`
- Quando o jogador clica "Start Wave"
- Então fase passa a `'combat'` e o cronograma de spawns da wave é construído
  deterministicamente (`buildSpawnSchedule`)

- Dado fase `'combat'`
- Quando o loop `update(dt)` corre
- Então os goblins avançam da direita para o castelo; as unidades do jogador
  interceptam; as torres disparam automaticamente ao goblin vivo mais próximo; o dano
  numa estrutura atinge primeiro a muralha e só depois o castelo; cada morte de goblin
  creditia ouro exatamente uma vez (INV-005, INV-007)

- Dado todos os goblins mortos E o cronograma de spawns esgotado
- Quando a wave termina
- Então o jogador recebe o bónus (`25 + wave * 10`), a wave avança para `'build'` — ou
  para `'victory'` se a wave limpa foi a 10 (`CONFIG.TOTAL_WAVES`) (INV-008)

- Dado `castle.hp <= 0`
- Quando o dano é resolvido
- Então a fase passa imediatamente a `'defeat'`, antes de qualquer lógica de limpeza de
  wave (INV-003)

### Casos de erro (explícitos, não deixar implícito)

Evidence: `js/engine/game.js`, `js/engine/waves.js`, `js/render/assets.js`,
`js/main.js`.

- Ouro insuficiente para qualquer gasto → método retorna `false` + `state.message`
  legível; **nenhuma** mutação de estado (INV-002).
- Ação de build fora da fase `'build'` → rejeitada por `_requireBuildPhase()`; sem
  mutação (INV-001).
- Muralha já construída ou limite de 3 torres atingido → rejeitado (INV-004).
- Castelo destruído → `'defeat'` terminal; nenhuma ação posterior altera o estado
  (INV-003).
- Número de wave desconhecido → `buildSpawnSchedule` devolve `[]` (sem spawns, sem
  crash).
- Asset PNG ausente ou corrompido → `loadImage` resolve `null` **por contrato**; o
  renderer usa fallback procedural; o jogo permanece jogável; nunca lança.
- Canvas `#game` ausente ou contexto 2D indisponível → boot lança com mensagem clara
  (`js/main.js`).

### Critério de aceite (o que prova que está pronto)

- [ ] Teste: playthrough scriptado headless (sem DOM) atinge `'victory'` na wave 10 com
      estado final determinístico (replay com a mesma sequência de `dt` → mesmo estado).
- [ ] Teste: `castle.hp <= 0` produz `'defeat'` e nenhuma chamada subsequente ao `Game`
      altera o estado.
- [ ] Teste: gasto com ouro insuficiente não altera `gold`, unidades, estruturas nem
      fase.
- [ ] Teste: cada morte de goblin creditia ouro exatamente uma vez (sem duplicação via
      `ctx.dropGold`).
- [ ] Manual: transições menu → build → combat → build renderizam corretamente;
      overlays de victory/defeat aparecem; sem erros no console; fallback procedural
      funciona sem `assets/` (checklist em `especs/spritesPixelArt.md` §6).

### Exemplo / contexto

**PENDING — requires the user's answer to question 4.**

### Design Patterns (Gang of Four) Sugerido

Evidence: source inspection (patterns verified in code, not inferred):

- **Facade / Orchestrator** — `Game` (`js/engine/game.js`) é o único ponto de entrada da
  simulação (`start`, `recruit`, `buildWall`, `buildTower`, `repairCastle`, `startWave`,
  `update`).
- **Factory** — `js/engine/entities.js` (`makeUnit`, `makeGoblin`, `makeTower`,
  `makeProjectile`, `makeDrop`) com geometria de lane determinística (`laneY`).
- **Observer / PubSub** — `Game.on`/`_emit` com eventos `'phase'`, `'message'`, `'gold'`;
  o HUD subscreve, o engine nunca chama código de DOM.
- **Data-driven configuration** — tabelas `UNIT_TYPES`, `GOBLIN_TYPES`, `WAVES`,
  `ECONOMY` em `js/config.js` como fonte única de balanceamento.

## The 4 mandatory questions (PENDING — user answers required)

Per the features harness: the user must always answer these; the agent never invents
them. Until answered, the sections above marked PENDING stay pending.

1. **Como descreve a feature?** → (resposta do usuário)
2. **Qual problema objetivamente ela resolve?** → (resposta do usuário)
3. **Qual a solução esperada? Quais trade-offs ela envolve?** → (resposta do usuário)
4. **Qual exemplo ou contexto temos do problema e da solução?** → (resposta do usuário)