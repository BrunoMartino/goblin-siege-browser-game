# Goblin Siege: Castle Defense

Jogo tower-defense de browser: o jogador recruta unidades, constrói muralha e torres de arco e defende o castelo de 10 waves de goblins. Sem build step, sem dependências — ES modules puros, servidos por qualquer servidor estático (ou por Docker/nginx, ver [Build e Up](#build-e-up-com-docker)). UI em inglês.

> **Este projeto foi construído por completo com o Qwen4 local.** O modelo de LLM corre na máquina do desenvolvedor, portanto o custo de tokens não envolve qualquer gasto financeiro. Todo o código, sprites, specs e artefatos de derivação (especs, handoffs, relatórios) foram produzidos por esse pipeline local.

## Basilica Ex Machina como Harness

O projeto segue o harness do [Basilica Ex Machina](https://github.com/BrunoMartino/Basilica-Ex-Machina) — compilado de **skills, rules, agents e boilerplates** que transforma a construção de software num fluxo guiado pelo próprio projeto. O núcleo é sempre o projeto, organizado em três camadas derivacionais:

| Camada | Pasta | Quem produz | Deriva de |
|--------|-------|-------------|-----------|
| Docs (teoria) | `docs/` (incluindo `docs/harness/`) | Humano | — |
| Especs (derivação IA) | `especs/` | IA | `docs/`, invariavelmente |
| Código | `js/`, `css/`, `index.html`, `assets/`, `tools/`, `Dockerfile` | IA | `docs/harness/` + `especs/` |

As regras do harness são **vinculantes, não sugestões**:

- **Graphify First** (`.opencode/rules/graphify-first.md`) — antes de qualquer inferência sobre o código, o grafo em `graphify-out/` é consultado primeiro (`GRAPH_REPORT.md` e `graphify query "<pergunta>" --graph graphify-out/graph.json`); os ficheiros-fonte só são abertos para confirmar o que o grafo apontou. O grafo atual descreve 396 nodes · 864 edges · 25 comunidades.
- **All for Harness** — as mudanças leem os docs de `docs/harness/` correspondentes (`architecture_rules`, `code_conventions`, `forbidden_patterns`, `testing_expectation`, `features/feature-{name}.md`).
- **Less Talk** — respostas objetivas, sem escopo acrescentado.
- **Persisted Tester / Babylon Gate** — testes não são editados nem removidos fora do fluxo; o gate de qualidade é protegido.
- **Dont Write Env** — `.env` nunca é tocado; exemplos vão só para `.env.example`.

Skills presentes em `.opencode/skills/`: `amaterasu` (design frontend), `babylon-gardens` (toolchain de qualidade), `design-docs-creator` (TDDs e waves), `design-patterns-coder` (padrões GoF), `harness-create`, `legacy-explainer` (grafo/Graphify) e `tester` (fases Red/Green).

## Agents: Scultore (engine) e Pittore (frontend)

A tríade do harness está instalada em `.opencode/agents/` (`scultore`, `pittore`, `ingegnere`). Neste projeto a divisão de propriedade segue o contrato de `docs/game-spec.md`:

| Agent | Camada | Owned paths |
|-------|--------|-------------|
| **Scultore** | Engine headless (lógica de jogo) | `js/config.js`, `js/engine/state.js`, `js/engine/entities.js`, `js/engine/combat.js`, `js/engine/waves.js`, `js/engine/economy.js`, `js/engine/game.js` |
| **Pittore** | Frontend (render + UI) | `index.html`, `css/style.css`, `js/render/renderer.js`, `js/render/sprites.js`, `js/render/hud.js`, `js/render/assets.js`, `js/main.js` |
| **Ingegnere** | Qualidade e segurança (transversal) | Todo o repositório, sob demanda |

### Scultore — backend/engine

Orquestrador de waves: lê `especs/design-docs/implementation.md` e executa cada wave em TDD — **Red** com a skill `tester` (testes que falham primeiro, com plano verificado) e **Green** com `design-patterns-coder` (implementação com padrões GoF documentados). Lança sub-agentes **cinzel** por lane em paralelo quando a wave tem múltiplas lanes.

Regras duras: nunca escreve frontend; nunca edita testes fechados entre waves; nunca pula o gate Red; obsoleto nunca bloqueia uma wave.

### Pittore — frontend

Pintor e acabador: dono exclusivo do frontend. Opera a skill `amaterasu` em dois modos — `/cast` (melhorar design system existente) e `/paint` (design system novo) — com sub-agentes **brush** por área em paralelo. Após cada passe roda **canva** (performance + compatibilidade Chrome/Safari/Firefox), **scribe** (mantém `graphify-out/` atualizado via `legacy-explainer`) e **audit** (conformidade com o harness).

Regras duras: nunca escreve backend/DB; problemas de backend viram *signals* para Scultore (`especs/pittore/scultore-signals.md`), nunca correções próprias.

### Handoff loop (Scultore ⇄ Pittore)

Em modo `per-wave` (default), cada wave passa por um loop manual:

```
Scultore (engine/DB/backend)
  → escreve especs/tdd/wave{N}/handoff-to-pittore.md
  → usuário troca o agent primário para pittore
Pittore (frontend)
  → escreve handoff-to-scultore.md + frontend-verification.md por lane
  → usuário troca o agent primário de volta para scultore
Scultore (gate de saída da wave)
  → próxima wave
```

Tudo sob `especs/tdd/wave{N}/` (em inglês): planos por lane (`fase{N}.md`, `fase{N}Task.md`), verificação frontend, handoffs e catálogo de testes obsoletos. No modo `backend-first`, todo o engine de todas as waves roda primeiro e o handoff para o Pittore acontece uma única vez no fim.

## Build e Up com Docker

O projeto é empacotado num container nginx estático (`Dockerfile` + `docker-compose.yml`, service `goblin-siege`, porta **8091**):

```bash
# Build da imagem
docker compose build

# Subir (foreground, logs visíveis)
docker compose up

# Subir em background
docker compose up -d
```

O jogo fica disponível em `http://localhost:8091`. O container tem healthcheck a cada 30s e `restart: unless-stopped`.

Para parar:

```bash
docker compose down
```

Alternativa sem Docker (o jogo não tem build step):

```bash
python3 -m http.server 8091
```

## Estrutura do projeto

```
├── index.html              # Frontend (Pittore)
├── css/style.css           # Frontend (Pittore)
├── js/
│   ├── config.js           # Engine (Scultore) — contrato CONFIG/UNIT_TYPES/GOBLIN_TYPES/WAVES
│   ├── main.js             # Frontend (Pittore) — boot, game loop
│   ├── engine/             # Engine headless (Scultore) — nunca toca em DOM/canvas
│   │   ├── state.js, entities.js, combat.js,
│   │   ├── waves.js, economy.js, game.js
│   └── render/             # Frontend (Pittore) — nunca muta game state
│       ├── renderer.js, sprites.js, hud.js, assets.js
├── assets/                 # background + sprites pixel-art
├── tools/                  # gen_sprites.py, pixelize.py (geração procedural de sprites)
├── docs/
│   ├── game-spec.md        # Spec & contrato de arquitetura (humano)
│   └── harness/            # Docs do harness (vinculantes)
├── especs/                 # Artefatos gerados pela IA
├── graphify-out/           # Grafo do código (GRAPH_REPORT.md, graph.json)
├── .opencode/              # rules, agents (scultore/pittore/ingegnere) e skills do harness
├── Dockerfile              # nginx:1.27-alpine estático
└── docker-compose.yml      # service goblin-siege, porta 8091:80
```

## Licença e atribuição

Construído com [Qwen4 local](https://qwen.ai) via OpenCode — sem custo financeiro de tokens. Harness: [Basilica Ex Machina](https://github.com/BrunoMartino/Basilica-Ex-Machina).
