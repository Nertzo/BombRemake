// Ícones em pixel art do lugar do herói (0.9.75), no lugar dos emojis
// ⛏️ (no mapa), 🏠 (na casa) e 💤 (descanso). Contorno escuro, luz à
// esquerda e sombra à direita, como as outras peças do jogo.

const WHERE_ICON_GRIDS = {
  // Picareta: cabeça de ferro curva e cabo de madeira na diagonal.
  mapa: {
    rows: [
      '............',
      '.KKKK.......',
      'KLLMMKK.....',
      '.KKKLMMK....',
      '....KKMDK...',
      '....KBKMDK..',
      '...KBDKKDK..',
      '..KBDK..KDK.',
      '.KBDK....KK.',
      'KBDK........',
      'KDK.........',
      '.K..........',
    ],
    palette: { K: '#1e1a22', L: '#e8eef4', M: '#a9b6c4', D: '#5e6a78', B: '#c48a4a' },
  },
  // Casa: telhado vermelho, parede de madeira e porta.
  casa: {
    rows: [
      '.....KK.....',
      '....KRRK....',
      '...KRLRRK...',
      '..KRLRRRRK..',
      '.KRLRRRRRRK.',
      'KKKKKKKKKKKK',
      '.KWWWWWWWDK.',
      '.KWKKWWKKDK.',
      '.KWKYWWKDDK.',
      '.KWWWWWKDDK.',
      '.KWWWWWKDDK.',
      '.KKKKKKKKKK.',
    ],
    palette: { K: '#24160e', R: '#d8432f', L: '#f08a5c', W: '#d89a58', D: '#9c6230', Y: '#ffe27a' },
  },
  // Descanso: "Z" grande e "z" pequeno, azul-claro.
  descanso: {
    rows: [
      '.KKKKKK.....',
      '.KLLLLLK....',
      '.KKKKLDK....',
      '...KLDK.....',
      '..KLDK......',
      '.KLDKKKK....',
      '.KLLLLLDK...',
      '.KKKKKKKKKKK',
      '.......KLLLK',
      '........KLDK',
      '.......KLKKK',
      '.......KKKK.',
    ],
    palette: { K: '#14203a', L: '#bfe6ff', D: '#5ea8e0' },
  },
};

const whereIconCache = {};
function whereIconURL(kind) {
  if (whereIconCache[kind]) return whereIconCache[kind];
  const { rows, palette } = WHERE_ICON_GRIDS[kind];
  const c = document.createElement('canvas');
  c.width = rows[0].length;
  c.height = rows.length;
  const g = c.getContext('2d');
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = palette[row[x]];
      if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
    }
  });
  return (whereIconCache[kind] = c.toDataURL());
}

// <img> do lugar do herói: 'mapa', 'casa' ou 'descanso'.
function whereIcon(kind) {
  return `<img class="where-icon" src="${whereIconURL(kind)}" alt="" aria-hidden="true">`;
}

function heroWhereKind(h) {
  return h.location === HeroLocation.MAPA ? 'mapa' : h.location === HeroLocation.CASA ? 'casa' : 'descanso';
}
