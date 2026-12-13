// Tema Armazém (0.9.57): armazém de castelo. Redesenhado à mão em pixel
// art a partir das referências do jogador (barril, chão, mesa/altar de pedra
// e paredes de tijolo com rachaduras). Carregado depois de dungeon.js.

const ARMAZEM_GRIDS = {
  // Chão de lajotas de pedra
  floor: {
    palette: { G: '#252e33', D: '#33404a', M: '#4a5a62', N: '#54656d', L: '#6b7d85' },
    rows: [
      'GGGGGGGGGGGGGGGG',
      'GLLLLLLMGLLLLLLM',
      'GLMMMMMDGLMMMMMD',
      'GLMMMNMDGLMMMMMD',
      'GLMNMMMDGLMMMMMD',
      'GLMMMMMDGLMMNMMD',
      'GLMMMMNDGLMMMMMD',
      'GMDDDDDDGMDDDDDD',
      'GGGGGGGGGGGGGGGG',
      'GLLLLLLMGLLLLLLM',
      'GLMMMMMDGLMMMMMD',
      'GLMMMMMDGLMMMNMD',
      'GLMMMMMDGLMNMMMD',
      'GLMMNMMDGLMMMMMD',
      'GLMMMMMDGLMMMMND',
      'GMDDDDDDGMDDDDDD',
    ],
  },
  // Barril (Objeto_Destrutivo)
  barrel: {
    palette: { K: '#22120c', a: '#5a2e1c', b: '#8a4a2a', c: '#b06a3a', d: '#d68e56', t: '#4a2416', u: '#6e3a22', e: '#2e363c', f: '#7d8a91', g: '#c8d0d4' },
    rows: [
      '................',
      '....KKKKKKKK....',
      '..KKcbbbbbbcKK..',
      '.KcbuttttttubcK.',
      '.KefgfffffffeeK.',
      'KbcdcbbbbbbbbaaK',
      'KbcdcbbbbbbbbaaK',
      'KbcdcbbbbbbbbaaK',
      'KegfffffffffffeK',
      'KbcdcbbbbbbbbaaK',
      'KbcdcbbbbbbbbaaK',
      'KbcdcbbbbbbbbaaK',
      '.KegffffffffeeK.',
      '.KbcdcbbbbbbaaK.',
      '..KKaaaaaaaaKK..',
      '....KKKKKKKK....',
    ],
  },
  // Mesa / altar de pedra (Objeto_Parede)
  altar: {
    palette: { K: '#161c20', H: '#a9bcc2', L: '#8a9ea5', M: '#6b7d85', F: '#4a5a62', D: '#33404a', P: '#1c262c', Q: '#3a4850', R: '#55666e' },
    rows: [
      '.KKKKKKKKKKKKKK.',
      'KHHHHHHHHHHHHHHK',
      'KHLLLLLLLLLLLLMK',
      'KHLLLLLLLLLLLLMK',
      'KHLLLLLLLLLLLLMK',
      'KLMMMMMMMMMMMMMK',
      'KKKKKKKKKKKKKKKK',
      'KRFFFFFFFFFFFFDK',
      'KFPPPPPFFPPPPPDK',
      'KFPQQQPFFPQQQPDK',
      'KFPQQQPFFPQQQPDK',
      'KFPQQQPFFPQQQPDK',
      'KFPPPPPFFPPPPPDK',
      'KDDDDDDDDDDDDDDK',
      '.KKKKKKKKKKKKKK.',
      '................',
    ],
  },
  // Moldura: tijolos de cima (32x16, com uma rachadura)
  frameTop: {
    palette: { K: '#12171a', G: '#20282d', D: '#3a474f', M: '#55666e', N: '#4c5c64', L: '#73868e', H: '#93a6ad', C: '#0a0d0f' },
    rows: [
      'DHLLLLLGDHLLLLLGDHLLLLLGDHLLLLLG',
      'DMMMMMMGDNNNNNNGDNNCNNNGDMMMMMMG',
      'DDDDDDDGDDDDDDDGDDDDCDDGDDDDDDDG',
      'GGGGGGGGGGGGGGGGGGGGCGGGGGGGGGGG',
      'LLLGDHLLLLLGDHLLLLLCDHLLLLLGDHLL',
      'MMMGDNNNNNNGDMMMMMMCDNNNNNNGDNNN',
      'DDDGDDDDDDDGDDDDDDDGCDDDDDDGDDDD',
      'GGGGGGGGGGGGGGGGGGGGGCGGGGGGGGGG',
      'DHLLLLLGDHLLLLLGDHLLLCLGDHLLLLLG',
      'DMMMMMMGDNNNNNNGDMMMCMMGDMMMMMMG',
      'DDDDDDDGDDDDDDDGDDDDCDDGDDDDDDDG',
      'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG',
      'LLLGDHLLLLLGDHLLLLLGDHLLLLLGDHLL',
      'MMMGDNNNNNNGDMMMMMMGDMMMMMMGDNNN',
      'DDDGDDDDDDDGDDDDDDDGDDDDDDDGDDDD',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
    ],
  },
  // Moldura: canto de cima à esquerda
  frameCorner: {
    palette: { K: '#12171a', G: '#20282d', D: '#3a474f', M: '#55666e', N: '#4c5c64', L: '#73868e', H: '#93a6ad' },
    rows: [
      'DHLLLLLGD',
      'DNNNNNNGD',
      'DDDDDDDGD',
      'GGGGGGGGG',
      'LLLGDHLLL',
      'NNNGDMMMM',
      'DDDGDDDDD',
      'GGGGGGGGG',
      'DHLLLLLGD',
      'DNNNNNNGD',
      'DDDDDDDGD',
      'GGGGGGGGG',
      'LLLGDHLLL',
      'NNNGDNNNN',
      'DDDGDDDDD',
      'KKKKKKKKK',
    ],
  },
  // Moldura: tijolos do lado (com rachadura)
  frameLeft: {
    palette: { K: '#12171a', G: '#20282d', D: '#3a474f', M: '#55666e', N: '#4c5c64', L: '#73868e', H: '#93a6ad', C: '#0a0d0f' },
    rows: [
      'DHLLLLLGK',
      'DMMMMMMGK',
      'DDDDDDDGK',
      'GGGGGGGGK',
      'LLLGDHLLK',
      'MMMGCNNNK',
      'DDDGCDDDK',
      'GGGCGGGGK',
      'DHLCLLLGK',
      'DMMMCMMGK',
      'DDDDDDDGK',
      'GGGGGGGGK',
      'LLLGDHLLK',
      'NNNGDMMMK',
      'DDDGDDDDK',
      'GGGGGGGGK',
    ],
  },
};

// Os blocos 32x16 não cabem no makeSprite (quadrado): canvas do tamanho da grade.
function makeGridSprite({ palette, rows }) {
  const c = document.createElement('canvas');
  c.width = rows[0].length;
  c.height = rows.length;
  const g = c.getContext('2d');
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = palette[row[x]];
      if (color) { g.fillStyle = color; g.fillRect(x, y, 1, 1); }
    }
  });
  return c;
}

const ARMAZEM_SPRITES = {};
for (const [key, grid] of Object.entries(ARMAZEM_GRIDS)) ARMAZEM_SPRITES[key] = makeGridSprite(grid);

document.documentElement.style.setProperty('--armazem-frame', `url(${buildMapFrame(ARMAZEM_SPRITES)})`);
