// Ícones de raridade (0.9.36): gemas 16x16 em pixel art, para a raridade não
// depender só da cor. A FORMA diz a família e o DOURADO diz se é "Super":
//   Comum: moeda · Incomum: losango · Lendário: hexágono · Imortal: estrela
//   Além: coroa · Divino: cristal
// As "Super" usam a mesma forma com contorno dourado e uma faísca no canto.
// Letras da grade: L luz, M cor da raridade, D sombra, W brilho, K contorno.
// RARITY_ICONS[raridade] -> data URL (usado por rarityIcon() na interface).

const RARITY_GEM_GRIDS = {
  moeda: [
    '................',
    '.....KKKKKK.....',
    '...KKLLLLLLKK...',
    '..KLLMMMMMMMDK..',
    '..KLMDDDDDDMDK..',
    '.KLMDMMMMMMLMDK.',
    '.KLMDMWWMMMLMDK.',
    '.KLMDMWMMMMLMDK.',
    '.KLMDMMMMMMLMDK.',
    '.KLMDMMMMMMLMDK.',
    '.KLMDMMMMMMLMDK.',
    '..KMMLLLLLLLDK..',
    '..KDMMMMMMMDDK..',
    '...KKDDDDDDKK...',
    '.....KKKKKK.....',
    '................',
  ],
  losango: [
    '.......KK.......',
    '......KLLK......',
    '.....KLWLLK.....',
    '....KLWLLMMK....',
    '...KLLLLMMMMK...',
    '..KLLLLMMMMMMK..',
    '.KLLLLMMMMMMMMK.',
    'KLLLLMMMMMMMMMMK',
    'KMMMMMMMMMMMMDDK',
    '.KMMMMMMMMMMDDK.',
    '..KMMMMMMMMDDK..',
    '...KMMMMMMDDK...',
    '....KMMMMDDK....',
    '.....KMMDDK.....',
    '......KDDK......',
    '.......KK.......',
  ],
  hexagono: [
    '................',
    '....KKKKKKKK....',
    '...KLWWLLLLMK...',
    '...KWLLLLLLMK...',
    '..KLLLLLLLLMDK..',
    '.KLMMMMMMMMMMDK.',
    '.KLMMMMMMMMMMDK.',
    'KLMMMMMMMMMMMMDK',
    'KMMMMMMMMMMMMDDK',
    '.KMMMMMMMMMMDDK.',
    '.KMMMMMMMMMMDDK.',
    '..KMMMMMMMMDDK..',
    '...KMMMMMMDDK...',
    '...KDDDDDDDDK...',
    '....KKKKKKKK....',
    '................',
  ],
  estrela: [
    '.......KK.......',
    '......KLLK......',
    '......KLWK......',
    '.....KLWLMK.....',
    'KKKKKKLLLMKKKKKK',
    'KLLLLLLLMMMMMMDK',
    '.KLLLLMMMMMMMDK.',
    '..KLLMMMMMMMDK..',
    '...KLMMMMMMDK...',
    '...KLMMMMMMDK...',
    '..KLMMMMMMMMDK..',
    '..KLMMMDDMMMDK..',
    '.KLMMDK..KDMMDK.',
    '.KLMDK....KDMDK.',
    '.KDK........KDK.',
    '.KK..........KK.',
  ],
  coroa: [
    '................',
    '................',
    '................',
    '.KK....KK....KK.',
    'KWLK..KWLK..KLDK',
    '.KLK..KLMK..KDK.',
    '.KLMK.KLMK.KMDK.',
    '.KLMMKLMMDKMMDK.',
    '.KLMMMMMMMMMMDK.',
    '.KLMMMMMMMMMMDK.',
    '.KKKKKKKKKKKKKK.',
    '.KLWLLLWWLLLWDK.',
    '.KLLLLLLLLLLLDK.',
    '.KDDDDDDDDDDDDK.',
    '.KKKKKKKKKKKKKK.',
    '................',
  ],
  cristal: [
    '.......KK.......',
    '......KLWK......',
    '.....KLWLMK.....',
    '....KLWLLMMK....',
    '...KLLLLLMMMK...',
    '...KLLLLWMMDK...',
    '...KLLLLWMMDK...',
    '...KLLLLWMMDK...',
    '...KLLLLWMMDK...',
    '...KLLLLWMMDK...',
    '...KLLLLWMMDK...',
    '...KMMMMMMDDK...',
    '....KMMMMDDK....',
    '.....KMMDDK.....',
    '......KDDK......',
    '.......KK.......',
  ],
};

const RARITY_GEM_SHAPE = {
  'Comum': 'moeda', 'Incomum': 'losango', 'Raro': 'losango', 'Lendário': 'hexagono',
  'Imortal': 'estrela', 'Arcano': 'estrela', 'Além': 'coroa', 'Celestial': 'coroa',
  'Divino': 'cristal', 'Cósmico': 'cristal',
};

function gemMix(hex, target, t) {
  const a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(target.slice(i, i + 2), 16));
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
}

// Raridades com contorno dourado (eram as "Super" até a 0.9.44).
const RARITY_GEM_SUPER = new Set(['Raro', 'Arcano', 'Celestial', 'Cósmico']);

// Faísca das "Super": cruz no canto de cima à direita (área livre em todas as formas).
const RARITY_SPARKLE = [[14, 0], [13, 1], [14, 1], [15, 1], [14, 2]];

function drawRarityGem(rarity) {
  const base = RARITY_COLORS[Rarity.indexOf(rarity)];
  const isSuper = RARITY_GEM_SUPER.has(rarity);
  const rows = RARITY_GEM_GRIDS[RARITY_GEM_SHAPE[rarity]];
  const palette = {
    L: gemMix(base, '#ffffff', 0.45), M: base, D: gemMix(base, '#140a28', 0.45), W: '#ffffff', K: '#1a1020',
  };
  return makeSprite((api) => {
    if (!isSuper) { api.grid(rows, palette); return; }
    // Super: contorno dourado (claro em cima/esquerda, escuro embaixo/direita).
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        if (ch === 'K') api.px(x, y, x + y < 16 ? '#ffd23a' : '#c07a08');
        else api.px(x, y, palette[ch]);
      }
    });
    for (const [x, y] of RARITY_SPARKLE) api.px(x, y, x === 14 && y === 1 ? '#ffffff' : '#fff0a0');
  });
}

const RARITY_ICONS = {};
for (const r of Rarity) RARITY_ICONS[r] = drawRarityGem(r).toDataURL();
