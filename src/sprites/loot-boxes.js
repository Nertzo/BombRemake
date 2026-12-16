// Caixas de recompensa do Modo Aventura (0.9.94): sprites próprios (não os
// baús), em pixel art 20x16 no mesmo estilo dos baús (contorno escuro, luz
// em cima e à esquerda, sombra embaixo e à direita). Inspiradas em "loot
// boxes": tampa clara com um anel de luz no centro, corpo com travas
// verticais e uma fresta brilhando. Uma por tier:
//   1 Branca e cinza, travas azuis e laranja (a clássica)
//   2 Fibra de carbono preta, travas verde-água e detalhes amarelos
//   3 Prata e creme com travas douradas e losangos nas laterais
//   4 Tecnológica: alças em cima, faixa de luz e corpo laranja brilhando
//   5 Toda dourada, brilhando (a mais rara)

const LOOT_BOX_BASE_ROWS = [
  '..KKKKKKKKKKKKKKKK..',
  '.KLLLLLLLLLLLLLLLLK.',
  'KLWWWWWWKKKKWWWWWWSK',
  'KLWWWWWKYYYYKWWWWWSK',
  'KWWWWWWWKKKKWWWWWWSK',
  'KSSSSSSSSSSSSSSSSSSK',
  'KKKKKKKKKKKKKKKKKKKK',
  'KGGOGGGGBBBBGGGGOGDK',
  'KGGBGGGGBbbBGGGGBGDK',
  'KGGBGGGGBOOBGGGGBGDK',
  'KGGBGGGGBbbBGGGGBGDK',
  'KGGBGGGGBbbBGGGGBGDK',
  'KGGGGGGGBBBBGGGGGGDK',
  'KGGGGGGGGGGGGGGGGGDK',
  'KDDDDDDDDDDDDDDDDDDK',
  '.KKKKKKKKKKKKKKKKKK.',
];

// Tier 4: alças em cima, faixa de luz na tampa, etiqueta e furinhos embaixo.
const LOOT_BOX_TECH_ROWS = [
  '...KKKK......KKKK...',
  '...KSSK......KSSK...',
  'KKKKKKKKKKKKKKKKKKKK',
  'KLWWWWWWWWWWWWWWWWSK',
  'KWWYYYYYYYYYYYYYYWSK',
  'KSSSSSSSSSSSSSSSSSSK',
  'KKKKKKKKKKKKKKKKKKKK',
  'KGGGBGGGGGGGGGGBGGDK',
  'KGGGBGGGGGGGGGGBGGDK',
  'KGGGBGGGKKKKGGGBGGDK',
  'KGGGBGGGKOOKGGGBGGDK',
  'KGGGBGGGKKKKGGGBGGDK',
  'KGGObGGGGGGGGGObGGDK',
  'KGGGGGGGGGGGGGGGGGDK',
  'KDDKDKDKDKDKDKDKDDDK',
  '.KKKKKKKKKKKKKKKKKK.',
];

// Textura no corpo: troca G por P em um padrão (carbono ou losangos).
function lootBoxPattern(rows, test) {
  return rows.map((row, y) => [...row].map((c, x) => (c === 'G' && y >= 7 && test(x, y) ? 'P' : c)).join(''));
}

const LOOT_BOX_GRIDS = [
  { // Tier 1
    rows: LOOT_BOX_BASE_ROWS,
    palette: { K: '#1e1a24', L: '#ffffff', W: '#eceee8', S: '#c3c8d0', Y: '#ffe27a', G: '#8a95a3', D: '#5c6573', B: '#2f9ae0', b: '#1d5c94', O: '#f28a1c' },
  },
  { // Tier 2: carbono
    rows: lootBoxPattern(LOOT_BOX_BASE_ROWS, (x, y) => (x + y) % 2 === 0),
    palette: { K: '#0c0d10', L: '#60656e', W: '#3a3e46', S: '#24272d', Y: '#ffd23a', G: '#2a2d33', P: '#363a41', D: '#17191d', B: '#3ab8b0', b: '#1d6e6a', O: '#ffcf3a' },
  },
  { // Tier 3: prata e ouro com losangos
    rows: lootBoxPattern(LOOT_BOX_BASE_ROWS, (x, y) => (x + y) % 4 === 0 || (x - y + 40) % 4 === 0),
    palette: { K: '#2a2418', L: '#fffaf0', W: '#ece5d0', S: '#c4ba9c', Y: '#fff1c8', G: '#d6cfbf', P: '#ece6d8', D: '#a39a84', B: '#d9a838', b: '#946e1c', O: '#f8e6a8' },
  },
  { // Tier 4: tecnológica, corpo laranja brilhando
    rows: LOOT_BOX_TECH_ROWS,
    palette: { K: '#1a1d24', L: '#ffffff', W: '#e3e8ee', S: '#94a0ae', Y: '#9ff4ff', G: '#ffb05a', D: '#d0661e', B: '#2a2e36', b: '#14161a', O: '#7ff0ff' },
  },
  { // Tier 5: dourada
    rows: lootBoxPattern(LOOT_BOX_BASE_ROWS, (x, y) => (x + y) % 3 === 0 && y % 2 === 1),
    palette: { K: '#3a2408', L: '#fff6b8', W: '#ffd84a', S: '#e0a418', Y: '#ffffff', G: '#f2b632', P: '#ffd25a', D: '#b4740e', B: '#3a2a10', b: '#1e1408', O: '#fff6c8' },
  },
];

const LOOT_BOX_SPRITES = LOOT_BOX_GRIDS.map((g) => makeGridSprite(g));
const LOOT_BOX_URLS = LOOT_BOX_SPRITES.map((c) => c.toDataURL());
// Brilho de cada tier (atrás da caixa, na tela de recompensa).
const LOOT_BOX_GLOW = Object.freeze(['#ffe27a', '#ffd23a', '#fff1c8', '#9ff4ff', '#ffd84a']);

function lootBoxImg(tier, cls = 'loot-box') {
  return `<img class="${cls}" src="${LOOT_BOX_URLS[tier - 1]}" alt="Caixa Tier ${tier}">`;
}
