# Arquitetura do Bomber Idle

O jogo é **HTML + JavaScript puro**, sem etapa de build: o `index.html`
carrega os scripts em ordem com `<script src>`, e o GitHub Pages publica a
pasta como está.

## Pastas

| Pasta | O que tem | Pode mexer no HTML (DOM)? |
|---|---|---|
| `src/` | **Regras do jogo**: mapa, objetos, heróis, IA, carteira, casa, loja, roleta, missões, renascer, `game.js` (a partida), `save.js` (salvar/carregar). | **Não.** Só dados e regras. |
| `src/game/` | **Partes da classe `Game`** (veja abaixo). | **Não.** |
| `src/` (gráficos) | `sprites.js` (mapa, baús, ícones), `src/sprites/` (heróis e moedas), `menu-icons.js`, `ability-icons.js`, `render.js`: pixel art gerada por código e desenho do mapa no canvas. | Só o canvas. |
| `src/ui/` | **Interface**: telas, botões, pop-ups, avisos, configurações. | Sim. |
| `tools/` | Verificação, teste no navegador e troca de versão. | — |
| `assets/` | Fontes (com as licenças). | — |

Separar regra de interface permite simular o jogo sem navegador (as
simulações de economia carregam só os arquivos de `src/`) e evita que uma
mudança de tela quebre uma regra.

## A partida (`src/game.js` + `src/game/`)

`src/game.js` tem as constantes, o construtor de `Game`, `newMap()`, `update()` e
`mixIntoGame()`. Os outros métodos ficam em partes, cada uma escrita como uma
classe auxiliar (`class GameLabPart { ... }`) seguida de `mixIntoGame(GameLabPart)`,
que copia os métodos e getters para `Game.prototype`. Se o mesmo método aparecer
em duas partes, o jogo acusa o erro ao abrir.

| Arquivo | Responsável por |
|---|---|
| `economy.js` | Renascer, ganhos de moedas/Essência, debuff de rendimento |
| `roster.js` | Banco, Depósito, compras da Loja, jaulas, alocação |
| `trainer.js` | Treinador |
| `lab.js` | Fusão, Evolução, Upgrade, Elevação, Re-Roll, Ascensão |
| `house.js` | Casa, descanso, trabalho e recarga de Energia |
| `rewards.js` | Roleta, fim de mapa, eventos, Missões Semanais |
| `combat.js` | Dano, bombas, explosões, chute, herói travado |
| `equipment.js` | Inventário (Box, Organizar, Reciclar) e equipar/tirar itens dos heróis |

Método novo da partida: coloque na parte do assunto dele (ou crie uma nova parte
em `src/game/` e adicione no `index.html` logo depois das outras).

## Gráficos (`src/sprites.js` + `src/sprites/`)

| Arquivo | O que tem |
|---|---|
| `sprites.js` | `makeSprite`, chão, parede, bloco, baús, jaula, bomba, ícones de atributo, Baú Lendário |
| `sprites/hero-front.js` | Desenho de frente de cada herói |
| `sprites/hero-side-back.js` | Desenho de lado e de costas |
| `sprites/heroes.js` | Quadros de caminhada, refinamento, `heroSprite()`, retratos |
| `sprites/coins.js` | Moeda, moeda voando e Essência |
| `sprites/chests.js` | Baús 18x16 (desenhos do jogador), inclusive os da Aventura (carregado antes de `sprites.js`) |
| `sprites/enemies.js` | Animações dos inimigos do modo Aventura (`enemyFrame`, `drawEnemy`); dados em `src/enemies.js`, folhas em `assets/enemies/` |
| `sprites/rarity.js` | Gemas de raridade (carregado depois de `render.js`, que tem as cores) |

## Interface (`src/ui/`)

O antigo `main.js` (2.000+ linhas) foi dividido na 0.9.29:

| Arquivo | Responsável por |
|---|---|
| `app.js` | Canvas, carregar o save, estado global da tela (`game`, `selectedId`, `activeTab`…), Desktop/Mobile, resolução (PC), abas |
| `format.js` | Textos e HTML reaproveitados (ícones de atributo, estrelas, cartões) |
| `hero-bank.js` | Banco de Heróis (grade + detalhes) |
| `panels.js` | `renderPanels()`: atualização periódica das telas |
| `loop.js` | Loop de quadros e registro de erros |
| `map-input.js` | Mouse/toque no mapa |
| `shop-buy.js` | Upgrade de herói, compra na Loja, confirmações, limite do Depósito |
| `depot.js` | Depósito de Heróis |
| `lab-fusion.js` / `lab-evolution.js` / `lab-extra-ui.js` | Laboratório (Fusão; Evolução e abas; Re-Roll e Ascensão) |
| `card-picker.js` | Janela de escolher heróis em cartas |
| `missions-ui.js` | Missões Semanais |
| `notices.js` | Avisos, moedas voando, animação de compra |
| `settings.js` | Configurações |
| `session.js` | Salvamento automático, sair/voltar da aba, progresso offline |
| `backup.js` | Exportar/importar o save em arquivo `.bidle` (JSON compactado com gzip) |
| `boot-loader.js` | (1.0.9) Carrega primeiro: lê o save do IndexedDB (`saveStore`), depois carrega os scripts do `<template id="game-scripts">` na ordem; pede armazenamento persistente e registra o service worker (`sw.js`, PWA) |
| `house-art.js` → `house-scenes.js` → `house-ui.js` | Aba Casa: pixel art (paredes, pisos, móveis) → cenas de cada tier → heróis andando e a aba |
| `inventory-ui.js` / `equipment-ui.js` | Aba Inventário e janela de Equipamento do herói (regras dos itens em `src/items.js`) |
| `stats-ui.js` | Tela de Estatísticas (os contadores ficam em `src/stats.js`, dentro de `game.stats`) |
| `mode-screen.js`, `wheel-ui.js`, `shop-ui.js`, `income-ui.js`, `info-ui.js`, `rebirth-ui.js` | Uma tela cada |
| `boot.js` | **Sempre o último**: pop-ups iniciais e o primeiro quadro do jogo |

## Regras para não quebrar

1. **Todos os scripts dividem o mesmo escopo global.** Um `const nome` no
   topo de um arquivo é visível em todos os outros, e **dois arquivos com o
   mesmo nome no topo quebram o segundo arquivo inteiro**. Antes de criar um
   nome global, procure se ele já existe. O `npm run check` acusa isso.
2. **Ordem de carregamento:** código que roda na hora (fora de funções) só
   pode usar o que já foi carregado antes. Dentro de funções e eventos, pode
   usar qualquer arquivo. Por isso a partida do jogo fica em `boot.js`,
   depois de tudo.
3. **Arquivo novo:** crie em `src/` (regra) ou `src/ui/` (tela), adicione o
   `<script>` no `index.html` **antes do `boot.js`**, e rode o `npm run check`.
4. **Tamanho:** se um arquivo passar de ~500 linhas, divida por assunto.
5. **Regras em `src/`, telas em `src/ui/`.** Uma regra nova (ex.: um custo)
   vai como função em `src/`; a tela só chama essa função e mostra o
   resultado. Assim o Glossário e as simulações usam o mesmo valor.

## Comandos

```bash
npm start              # servidor local em http://localhost:5173
npm run check          # sintaxe, scripts do index.html, ?v= e nomes globais repetidos
npm run smoke          # abre o jogo no PC e num iPhone simulado e procura erros
npm run version 0.9.30 # troca a versão do rodapé e o ?v= de todos os scripts
node tools/version.js 0.9.30b --scripts-only   # update "ainda": só o ?v=
```

O `smoke` precisa do Playwright (`npm i -D playwright` e
`npx playwright install chromium`).


## Save (1.0.9)

- O save fica no **IndexedDB** (`saveStore`, em `src/ui/boot-loader.js`) e, quando cabe (até 1,5 milhão de caracteres), também no **localStorage** como reserva. Ao abrir, vale o mais novo (`savedAt`).
- Scripts novos do jogo entram **dentro** do `<template id="game-scripts">` no `index.html` (o carregador os executa depois de ler o save). O `tools/version.js` e o `tools/check.js` continuam lendo as tags normalmente.
- Antes de recarregar a página depois de salvar, use `flushSave().then(() => location.reload())`: a gravação no IndexedDB é assíncrona.
- `sw.js` + `manifest.webmanifest` deixam o jogo instalável e abrindo sem internet (rede primeiro, cópia guardada só quando estiver offline).

## Aviso de versão nova (1.0.12)

- `node tools/version.js X` também grava o `version.json` (`{ version, build }`; build = o `?v=` dos scripts).
- `src/ui/update-check.js` confere esse arquivo (30 s após abrir, a cada 5 min e ao voltar para a aba). Se o build do site for diferente do que está rodando, mostra a faixa "Nova versão disponível" com "Atualizar agora" (salva, envia para a nuvem se logado, recarrega) e "Depois" (30 min).
- Sempre rode o `tools/version.js` antes de publicar, senão o aviso não aparece.
