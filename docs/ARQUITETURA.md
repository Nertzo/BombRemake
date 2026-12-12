# Arquitetura do Bomber Idle

O jogo é **HTML + JavaScript puro**, sem etapa de build: o `index.html`
carrega os scripts em ordem com `<script src>`, e o GitHub Pages publica a
pasta como está.

## Pastas

| Pasta | O que tem | Pode mexer no HTML (DOM)? |
|---|---|---|
| `src/` | **Regras do jogo**: mapa, objetos, heróis, IA, carteira, casa, loja, roleta, missões, renascer, `game.js` (a partida), `save.js` (salvar/carregar). | **Não.** Só dados e regras. |
| `src/` (gráficos) | `sprites.js`, `menu-icons.js`, `ability-icons.js`, `render.js`: pixel art gerada por código e desenho do mapa no canvas. | Só o canvas. |
| `src/ui/` | **Interface**: telas, botões, pop-ups, avisos, configurações. | Sim. |
| `tools/` | Verificação, teste no navegador e troca de versão. | — |
| `assets/` | Fontes (com as licenças). | — |

Separar regra de interface permite simular o jogo sem navegador (as
simulações de economia carregam só os arquivos de `src/`) e evita que uma
mudança de tela quebre uma regra.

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
| `mode-screen.js`, `wheel-ui.js`, `house-ui.js`, `shop-ui.js`, `income-ui.js`, `info-ui.js`, `rebirth-ui.js` | Uma tela cada |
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
