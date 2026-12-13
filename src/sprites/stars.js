// Estrela em pixel art (0.9.64), no estilo das referências do jogador:
// contorno escuro, luz à esquerda e sombra à direita. Uma só forma para o
// jogo inteiro; só a cor muda (Elevação, favorito da Casa, Ascensão).

const PIXEL_STAR_ROWS = [
  '.......K.......',
  '......KLK......',
  '.....KLMDK.....',
  '.....KLMDK.....',
  'KKKKKKLMMDKKKKK',
  'KLLLLLMMMMDDDDK',
  '.KLMMMMMMMMMDK.',
  '..KLMMMMMMMDK..',
  '...KLMMMMMDK...',
  '..KLMMMMMMMDK..',
  '..KLMMKKKMMDK..',
  '..KLMK...KMDK..',
  '.KLMK.....KMDK.',
  '.KKK.......KKK.',
];

// Cores prontas (a dourada tem luz e sombra próprias, como a referência).
const PIXEL_STAR_COLORS = Object.freeze({
  dourada: { M: '#f8d23a', L: '#fff4a8', D: '#e8a018' },
  vazia: '#7a6a5a',
  ascensao: '#ff7ae0',
});

function starMix(hex, target, k) {
  const a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(target.slice(i, i + 2), 16));
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
}

const pixelStarCache = new Map();
// URL da estrela numa cor (hex) ou num nome de PIXEL_STAR_COLORS.
function pixelStarURL(color = 'dourada') {
  if (pixelStarCache.has(color)) return pixelStarCache.get(color);
  const preset = PIXEL_STAR_COLORS[color];
  const tones = preset && typeof preset === 'object' ? preset : (() => {
    const m = preset || color;
    return { M: m, L: starMix(m, '#ffffff', 0.5), D: starMix(m, '#000000', 0.3) };
  })();
  const palette = { K: '#2a1a2e', ...tones };
  const c = document.createElement('canvas');
  c.width = PIXEL_STAR_ROWS[0].length;
  c.height = PIXEL_STAR_ROWS.length;
  const g = c.getContext('2d');
  PIXEL_STAR_ROWS.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = palette[row[x]];
      if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
    }
  });
  const url = c.toDataURL();
  pixelStarCache.set(color, url);
  return url;
}

// <img> da estrela, para usar no meio de textos e botões.
function pixelStar(color = 'dourada', cls = 'px-star') {
  return `<img class="${cls}" src="${pixelStarURL(color)}" alt="">`;
}
