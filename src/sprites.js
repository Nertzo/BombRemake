// Sprites em pixel art (estilo 16 bits), desenhados por código: cada sprite é
// uma grade de 16x16 "pixels" que é ampliada para o tamanho da célula sem
// suavização. Nenhuma imagem externa: tudo é gerado aqui, uma vez, ao abrir.
//
// SPRITES.<nome>  -> canvas 16x16 (desenhar com imageSmoothingEnabled = false)
// ICONS.<atributo> -> data URL para <img> (ícones de Poder, Velocidade...)
// Heróis e moedas ficam em src/sprites/ (carregados logo depois deste arquivo).

const SPRITE_PX = 16;

function makeSprite(draw, size = SPRITE_PX) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const api = {
    px(x, y, color) { if (color) { g.fillStyle = color; g.fillRect(x, y, 1, 1); } },
    rect(x, y, w, h, color) { g.fillStyle = color; g.fillRect(x, y, w, h); },
    // Grade de texto: cada caractere é um pixel ('.' = transparente).
    grid(rows, palette, ox = 0, oy = 0) {
      rows.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const color = palette[row[x]];
          if (color) api.px(ox + x, oy + y, color);
        }
      });
    },
    g,
  };
  draw(api);
  return c;
}

// ---------- Chão, parede, bloco ----------

// Chão: piso verde com um octógono em baixo relevo (o padrão se encaixa
// de uma célula para a outra).
function drawFloorTile({ rect, px }) {
  const base = '#1e8a4c';
  const line = '#167040';
  const light = '#26a05a';
  rect(0, 0, 16, 16, base);
  // octógono
  for (let x = 5; x <= 10; x++) { px(x, 1, line); px(x, 14, line); }
  for (let y = 5; y <= 10; y++) { px(1, y, line); px(14, y, line); }
  const diag = [[4, 2], [3, 3], [2, 4], [11, 2], [12, 3], [13, 4], [2, 11], [3, 12], [4, 13], [13, 11], [12, 12], [11, 13]];
  for (const [x, y] of diag) px(x, y, line);
  // brilho logo abaixo da linha de cima (relevo)
  for (let x = 5; x <= 10; x++) px(x, 2, light);
  for (let y = 5; y <= 10; y++) px(2, y, light);
  // quadradinho central
  rect(6, 6, 4, 4, line);
  rect(7, 7, 2, 2, light);
  // cantos (encontro de 4 células)
  px(0, 0, line); px(15, 0, line); px(0, 15, line); px(15, 15, line);
}

// Parede indestrutível: bloco de pedra clara com bisel e sombra embaixo.
function drawWallTile({ rect, px }) {
  const K = '#2b2d36';
  const W = '#ffffff';
  const L = '#e8eefc';
  const M = '#b4bccc';
  const D = '#7a8194';
  const S = '#4a4f5e';
  rect(0, 0, 16, 16, K);
  rect(1, 1, 14, 13, M);
  rect(1, 1, 14, 1, W);
  rect(1, 1, 1, 13, W);
  rect(14, 1, 1, 13, D);
  rect(1, 13, 14, 1, D);
  rect(1, 14, 14, 1, S); // "altura" do bloco
  // painel central em relevo
  rect(3, 3, 10, 8, L);
  rect(3, 3, 10, 1, W);
  rect(3, 10, 10, 1, M);
  rect(12, 3, 1, 8, M);
  // cantos do painel
  px(2, 2, M); px(13, 2, D); px(2, 11, D); px(13, 11, S);
  px(4, 4, '#f7f9ff'); px(5, 4, '#f7f9ff'); px(4, 5, '#f7f9ff');
}

// Objeto_Destrutivo: caixa de tijolo alaranjada com moldura em bisel.
function drawBlockTile({ rect, px }) {
  const K = '#3a1206';
  const L = '#f6a76a';
  const M = '#de7a3c';
  const D = '#a9481b';
  const S = '#6e2a0c';
  const C = '#e8722a';
  rect(0, 0, 16, 16, K);
  rect(1, 1, 14, 13, M);
  rect(1, 1, 14, 1, L);
  rect(1, 1, 1, 13, L);
  rect(14, 1, 1, 13, D);
  rect(1, 13, 14, 1, D);
  rect(1, 14, 14, 1, S);
  // moldura interna (pirâmide)
  rect(4, 4, 8, 6, D);
  rect(5, 5, 6, 4, C);
  rect(5, 5, 6, 1, '#f08a3e');
  px(2, 2, L); px(3, 3, L); px(13, 2, D); px(12, 3, D);
  px(2, 12, D); px(3, 11, D); px(13, 12, S); px(12, 11, S);
}

// ---------- Jaula ----------

function drawCage({ rect, px }) {
  const K = '#151a26';
  const T = '#aab6c8';   // travessas
  const TL = '#dbe3ef';
  const TD = '#6e7a8e';
  const IN = '#1c2738';  // fundo escuro
  const B = '#c3ccda';   // grades
  const BD = '#7d899c';
  rect(1, 1, 14, 14, K);
  rect(2, 5, 12, 8, IN);
  // travessa de cima
  rect(2, 2, 12, 3, T);
  rect(2, 2, 12, 1, TL);
  rect(2, 4, 12, 1, TD);
  // travessa de baixo
  rect(2, 12, 12, 2, T);
  rect(2, 12, 12, 1, TL);
  // grades
  for (const x of [3, 6, 9, 12]) {
    rect(x, 5, 1, 7, B);
    px(x, 11, BD);
  }
  for (const x of [4, 7, 10]) rect(x, 5, 1, 7, BD);
  // rebites
  px(3, 3, '#ffffff'); px(12, 3, '#ffffff');
}

// ---------- Bomba ----------

function drawBomb({ px, rect }, spark = true) {
  const cx = 7.5;
  const cy = 9.5;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x + 0.5 - cx - 0.5, y + 0.5 - cy - 0.5);
      if (d > 6.4) continue;
      if (d > 5.5) { px(x, y, '#0a0e24'); continue; }
      // luz de cima à esquerda
      const shade = (x - cx) + (y - cy);
      px(x, y, shade < -5 ? '#6f82c8' : shade < -2 ? '#3f4f94' : shade < 3 ? '#2a356e' : '#1b2350');
    }
  }
  px(5, 6, '#c8d4ff'); px(6, 6, '#a0b2f0'); px(5, 7, '#a0b2f0');
  // bocal e pavio
  rect(10, 3, 3, 2, '#0a0e24');
  rect(10, 3, 2, 1, '#8a93ad');
  px(12, 2, '#6b4a2a'); px(13, 1, '#6b4a2a');
  if (spark) {
    px(14, 0, '#ffd23f'); px(13, 0, '#ff8a1e'); px(14, 1, '#ff8a1e'); px(15, 1, '#fff6c0');
  }
}

// ---------- Ícones de atributo ----------

const ICON_GRIDS = {
  // Poder: chama
  poder: {
    palette: { K: '#5a0d00', R: '#e2321b', O: '#ff8a1e', Y: '#ffd23f', W: '#fff6c0' },
    rows: [
      '.......K........',
      '......KRK.......',
      '......KRK...K...',
      '.....KROK..KRK..',
      '....KROOK.KRRK..',
      '....KROORKROORK.',
      '...KROOYORROOORK',
      '...KROYYOOOYOORK',
      '..KROOYYYOOYYORK',
      '..KROYYWYYYYYORK',
      '..KROYYWWYYWYORK',
      '..KROOYWWWWWYOK.',
      '...KROYYWWWYYOK.',
      '...KRROOYYYOORK.',
      '....KKRROOORKK..',
      '......KKKKKK....',
    ],
  },
  // Velocidade: bota com asa
  velocidade: {
    palette: { K: '#0d1440', B: '#2f5fd9', L: '#6aa0ff', W: '#ffffff', G: '#c9d8ff', Y: '#ffd23f' },
    rows: [
      '................',
      '..KK............',
      '.KWWK...........',
      'KWWWWK..KKKKK...',
      'KGWWWWKKBLLBK...',
      '.KGGWWWKBLBBK...',
      '..KKGGWKBLBBK...',
      '...KKGGKBLYYK...',
      '.....KKKBLBBK...',
      '.......KBLBBBKK.',
      '.......KBLBBBBBK',
      '.......KBLLBBBBK',
      '.......KBBBBBBBK',
      '.......KYYKKYYYK',
      '.......KKKK.KKK.',
      '................',
    ],
  },
  // Estamina: raio
  estamina: {
    palette: { K: '#3a0a00', Y: '#ffe04a', O: '#ff9a1e', R: '#e83a2a', W: '#fffbd0' },
    rows: [
      '.........KKKKK..',
      '........KWYYYK..',
      '.......KWYYOK...',
      '......KWYYOK....',
      '.....KWYYOK.....',
      '....KWYYOKKKKK..',
      '...KWYYYYYYYYK..',
      '...KKKKKYYYOK...',
      '.......KYYOK....',
      '......KYYOK.....',
      '.....KYOOK......',
      '....KYORK.......',
      '...KYORK........',
      '...KORK.........',
      '...KRK..........',
      '...KK...........',
    ],
  },
  // Range da Bomba: arco e flecha
  distancia: {
    palette: { K: '#0a2a0a', O: '#c8741e', L: '#f0a24a', S: '#e8e8e8', G: '#4cd964', D: '#1f8a2a' },
    rows: [
      // 0.9.24: arco voltado para a ponta da flecha, corda atrás (à esquerda)
      '.KKK............',
      '.SLOK...........',
      '.S.KOK..........',
      '.S..KOK.........',
      '.S...KOK........',
      '.S...KOK.....KK.',
      '.S....KOK....KGK',
      'KKKKKKKOKKKKKKGG',
      'KOLOOOOLOOOOOOGG',
      'KKKKKKKOKKKKKKGK',
      '.S...KOK.....KK.',
      '.S...KOK........',
      '.S..KOK.........',
      '.S.KOK..........',
      '.SLOK...........',
      '.KKK............',
    ],
  },
};

// ---------- Montagem ----------

const SPRITES = {
  floor: makeSprite(drawFloorTile),
  [ObjectType.PAREDE]: makeSprite(drawWallTile),
  [ObjectType.DESTRUTIVO]: makeSprite(drawBlockTile),
  [ObjectType.JAULA]: makeSprite(drawCage),
  bomb: makeSprite((api) => drawBomb(api, false)),
  bombSpark: makeSprite((api) => drawBomb(api, true)),
};
// Bomba Fantasma (0.9.44): a mesma bomba, azulada e 20% transparente.
function ghostSprite(src) {
  return makeSprite(({ g }) => {
    g.drawImage(src, 0, 0);
    const img = g.getImageData(0, 0, src.width, src.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const lum = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
      d[i] = Math.round(24 + lum * 200);
      d[i + 1] = Math.round(52 + lum * 196);
      d[i + 2] = Math.round(150 + lum * 105);
      d[i + 3] = Math.round(d[i + 3] * 0.8);
    }
    g.putImageData(img, 0, 0);
  }, src.width);
}
SPRITES.bombGhost = ghostSprite(SPRITES.bomb);
SPRITES.bombGhostSpark = ghostSprite(SPRITES.bombSpark);
// Baús (0.9.52): desenhos do jogador, 18x16 (src/sprites/chests.js).
function makeChestSprite({ palette, rows }) {
  const c = document.createElement('canvas');
  c.width = CHEST_SPRITE_W;
  c.height = CHEST_SPRITE_H;
  const g = c.getContext('2d');
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = palette[row[x]];
      if (color) { g.fillStyle = color; g.fillRect(x, y, 1, 1); }
    }
  });
  return c;
}
for (const [type, grid] of Object.entries(CHEST_GRIDS)) SPRITES[type] = makeChestSprite(grid);

// Desenha um baú (18x16) numa célula (0.9.54): 1,5x o desenho (27x24),
// centralizado, com folga de 2,5 px dos lados e 4 px em cima e embaixo, para
// não encostar nas paredes e blocos vizinhos.
const CHEST_DRAW_SCALE = 1.5;
function drawChestSprite(ctx, sprite, px, py, size) {
  const k = (size / TILE_SIZE) * CHEST_DRAW_SCALE;
  const w = CHEST_SPRITE_W * k;
  const h = CHEST_SPRITE_H * k;
  ctx.drawImage(sprite, px + (size - w) / 2, py + (size - h) / 2, w, h);
}

const ICON_SPRITES = { bombas: SPRITES.bombSpark };
for (const [key, { palette, rows }] of Object.entries(ICON_GRIDS)) {
  ICON_SPRITES[key] = makeSprite((api) => api.grid(rows, palette));
}
const ICONS = {};
for (const [key, sprite] of Object.entries(ICON_SPRITES)) ICONS[key] = sprite.toDataURL();

// <img> de um ícone de atributo, para usar nos textos da interface.
// Ícone de atributo (0.9.8f): só o ícone; o nome aparece num balão ao passar
// o mouse (computador) ou ao tocar no ícone (celular).
function statIcon(key) {
  if (!ICONS[key]) return '';
  const label = (ATTRIBUTES[key] && ATTRIBUTES[key].label) || key;
  return `<span class="stat-tip" data-tip="${label}" tabindex="0" role="img" aria-label="${label}">`
    + `<img class="stat-icon" src="${ICONS[key]}" alt=""></span>`;
}

// Baú Lendário (0.9.52): o desenho do jogador com uma faixa de brilho
// passando a cada 2 s.
const legendaryCanvas = document.createElement('canvas');
legendaryCanvas.width = CHEST_SPRITE_W;
legendaryCanvas.height = CHEST_SPRITE_H;

function legendaryChestFrame(timeSeconds) {
  const g = legendaryCanvas.getContext('2d');
  const W = CHEST_SPRITE_W, H = CHEST_SPRITE_H;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, W, H);
  g.drawImage(SPRITES[ObjectType.BAU_TIER05], 0, 0);
  g.globalCompositeOperation = 'source-atop';
  const t = (timeSeconds % 2) / 2;
  const bx = -6 + t * 32;
  g.globalAlpha = 0.5;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(bx, 0); g.lineTo(bx + 3, 0); g.lineTo(bx - 3, H); g.lineTo(bx - 6, H);
  g.fill();
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  return legendaryCanvas;
}
