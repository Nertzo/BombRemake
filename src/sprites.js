// Sprites em pixel art (estilo 16 bits), desenhados por código: cada sprite é
// uma grade de 16x16 "pixels" que é ampliada para o tamanho da célula sem
// suavização. Nenhuma imagem externa: tudo é gerado aqui, uma vez, ao abrir.
//
// SPRITES.<nome>  -> canvas 16x16 (desenhar com imageSmoothingEnabled = false)
// ICONS.<atributo> -> data URL para <img> (ícones de Poder, Velocidade...)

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

// ---------- Baús ----------

// Baú genérico: tampa, fechadura, cintas. `p` = paleta do material.
function drawChest(api, p) {
  const { rect, px } = api;
  const K = p.outline || '#1a1410';
  rect(1, 2, 14, 13, K);
  // tampa
  rect(2, 3, 12, 4, p.lid);
  rect(2, 3, 12, 1, p.lidLight);
  rect(2, 6, 12, 1, p.lidDark);
  // corpo
  rect(2, 7, 12, 1, K);
  rect(2, 8, 12, 6, p.body);
  rect(2, 8, 12, 1, p.bodyLight);
  rect(2, 12, 12, 2, p.bodyDark);
  if (p.planks) { rect(2, 10, 12, 1, p.bodyDark); rect(2, 5, 12, 1, p.lidDark); }
  // cintas laterais (verticais)
  if (p.sideBands) {
    rect(2, 3, 2, 11, p.band);
    rect(12, 3, 2, 11, p.band);
    rect(2, 3, 1, 11, p.bandLight);
    rect(12, 3, 1, 11, p.bandLight);
  }
  // cintas centrais (ouro)
  if (p.strapBands) {
    rect(4, 3, 2, 11, p.band);
    rect(10, 3, 2, 11, p.band);
    rect(4, 3, 1, 11, p.bandLight);
    rect(10, 3, 1, 11, p.bandLight);
  }
  // fechadura
  rect(6, 5, 4, 5, K);
  rect(7, 6, 2, 3, p.lock);
  px(7, 6, p.lockLight);
  px(8, 8, K);
  // base
  rect(1, 14, 14, 1, K);
  if (p.extra) p.extra(api);
}

const CHEST_PALETTES = {
  // BauTier01: madeira com cintas de ferro
  [ObjectType.BAU_TIER01]: {
    lid: '#b8742e', lidLight: '#d99a52', lidDark: '#8a5320',
    body: '#a8662a', bodyLight: '#c98444', bodyDark: '#7d4a1c',
    band: '#5d6a80', bandLight: '#9aa8c0', lock: '#cfd8e6', lockLight: '#ffffff',
    sideBands: true, planks: true,
  },
  // BauTier02: ferro
  [ObjectType.BAU_TIER02]: {
    lid: '#8f9aa8', lidLight: '#c4ccd6', lidDark: '#66707e',
    body: '#7f8a98', bodyLight: '#a7b1bd', bodyDark: '#59626f',
    band: '#3c4352', bandLight: '#6b7486', lock: '#8fd0ff', lockLight: '#e8f6ff',
    sideBands: true,
  },
  // BauTier03: ouro (madeira dourada com cintas amarelas)
  [ObjectType.BAU_TIER03]: {
    outline: '#3a2205',
    lid: '#d98a1e', lidLight: '#f6b84a', lidDark: '#a8650e',
    body: '#c9791a', bodyLight: '#e89a34', bodyDark: '#94560c',
    band: '#ffd23f', bandLight: '#fff2a0', lock: '#7a2a0a', lockLight: '#d9541a',
    strapBands: true,
  },
  // BauTier04: diamante (azul com veios claros)
  [ObjectType.BAU_TIER04]: {
    outline: '#0a1450',
    lid: '#2f5fe0', lidLight: '#7ab6ff', lidDark: '#1e3cb0',
    body: '#2a52cc', bodyLight: '#5f95ff', bodyDark: '#1a2f96',
    band: '#9fe8ff', bandLight: '#ffffff', lock: '#ffffff', lockLight: '#b8f4ff',
    sideBands: true,
    extra({ px }) {
      // brilhos de cristal
      for (const [x, y] of [[5, 4], [11, 9], [4, 11], [9, 4], [10, 12]]) px(x, y, '#b8f4ff');
      px(5, 10, '#8a5cff'); px(11, 5, '#8a5cff');
    },
  },
  // BauTier05: arco-íris. Desenhado em tons de cinza; as cores são pintadas
  // por cima a cada quadro, em onda da esquerda para a direita.
  [ObjectType.BAU_TIER05]: {
    lid: '#c8c8c8', lidLight: '#ffffff', lidDark: '#9a9a9a',
    body: '#bcbcbc', bodyLight: '#e6e6e6', bodyDark: '#8c8c8c',
    band: '#f0f0f0', bandLight: '#ffffff', lock: '#ffffff', lockLight: '#ffffff',
    sideBands: true,
  },
};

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
      '...KK...........',
      '..KLOK..........',
      '..KOK.S.........',
      '.KOK..S.........',
      '.KOK..S.........',
      '.KOK..S......KK.',
      'KOK...S......KGK',
      'KOKKKKKKKKKKKKGGK'.slice(0, 16),
      'KOLOOOOOOOOOOOGG',
      'KOKKKKKKKKKKKKGK',
      '.KOK..S......KK.',
      '.KOK..S.........',
      '.KOK..S.........',
      '..KOK.S.........',
      '..KLOK..........',
      '...KK...........',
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
for (const [type, palette] of Object.entries(CHEST_PALETTES)) {
  SPRITES[type] = makeSprite((api) => drawChest(api, palette));
}

const ICON_SPRITES = { bombas: SPRITES.bombSpark };
for (const [key, { palette, rows }] of Object.entries(ICON_GRIDS)) {
  ICON_SPRITES[key] = makeSprite((api) => api.grid(rows, palette));
}
const ICONS = {};
for (const [key, sprite] of Object.entries(ICON_SPRITES)) ICONS[key] = sprite.toDataURL();

// <img> de um ícone de atributo, para usar nos textos da interface.
function statIcon(key) {
  return ICONS[key] ? `<img class="stat-icon" src="${ICONS[key]}" alt="">` : '';
}

// Baú arco-íris: pinta as cores por cima do sprite cinza, em onda da
// esquerda para a direita, com um brilho branco passando.
const RAINBOW_WAVE = ['#ff4d4d', '#ffa53a', '#ffe74c', '#4cd964', '#3fb6ff', '#8a6cff', '#ff5ed1'];
const rainbowCanvas = document.createElement('canvas');
rainbowCanvas.width = SPRITE_PX;
rainbowCanvas.height = SPRITE_PX;

function rainbowChestFrame(timeSeconds) {
  const g = rainbowCanvas.getContext('2d');
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, SPRITE_PX, SPRITE_PX);
  g.drawImage(SPRITES[ObjectType.BAU_TIER05], 0, 0);
  // faixas de cor que andam para a direita: o arco-íris inteiro cabe no
  // baú e dá uma volta a cada 2,5 s. "multiply" mantém o sombreado e o
  // contorno escuro; "destination-in" recorta de volta no formato do baú.
  const cycle = 20; // px por arco-íris completo
  const shift = ((timeSeconds / 2.5) % 1) * cycle;
  const n = RAINBOW_WAVE.length;
  const grad = g.createLinearGradient(shift - cycle * 2, 0, shift + cycle, 0);
  for (let i = 0; i <= n * 3; i++) grad.addColorStop(i / (n * 3), RAINBOW_WAVE[i % n]);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = grad;
  g.fillRect(0, 0, SPRITE_PX, SPRITE_PX);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(SPRITES[ObjectType.BAU_TIER05], 0, 0);
  g.globalCompositeOperation = 'source-atop';
  // brilho: uma faixa clara diagonal passando a cada 2 s
  const t = (timeSeconds % 2) / 2;
  const bx = -6 + t * 28;
  g.globalAlpha = 0.55;
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(bx, 0); g.lineTo(bx + 3, 0); g.lineTo(bx - 3, 16); g.lineTo(bx - 6, 16);
  g.fill();
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  return rainbowCanvas;
}

// Heróis: ver hero-art.js (0.9.8b, 32x32 com animação de caminhada).

// ---------- Moedas (0.9.6v) ----------

// Desenha uma moeda pixel a pixel: `inside(x, y)` diz se o pixel faz parte
// da moeda e `color(x, y)` dá a cor; o contorno escuro é posto em volta.
function drawCoinShape({ px }, inside, color, outline) {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      if (inside(x, y)) { px(x, y, color(x, y)); continue; }
      const near = inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1);
      if (near) px(x, y, outline);
    }
  }
}

// Ícone de moeda do jogo: moeda dourada de leve perfil (borda grossa à
// direita), aro claro, faixa de brilho na diagonal e o "$" gravado.
function drawCoinIcon(api) {
  const face = (x, y) => ((x + 0.5 - 7) / 5.6) ** 2 + ((y + 0.5 - 8) / 6.6) ** 2;
  const edge = (x, y) => ((x + 0.5 - 8.6) / 5.6) ** 2 + ((y + 0.5 - 8) / 6.6) ** 2;
  const inside = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && (face(x, y) <= 1 || edge(x, y) <= 1);
  drawCoinShape(api, inside, (x, y) => {
    const f = face(x, y);
    if (f > 1) return x > 11 && y % 3 === 0 ? '#a8641a' : '#d38a1e'; // borda (perfil)
    if (f > 0.68) return (x + y < 14) ? '#ffe27a' : '#c8661e';       // aro
    const shine = x - y + 1;
    if (shine >= -1 && shine <= 0) return '#ffe6a6';                  // brilho
    return '#f2b62a';
  }, '#6e3510');
  // "$" gravado no centro
  api.grid([
    '..O..',
    '.OOO.',
    'O.O..',
    '.OOO.',
    '..O.O',
    '.OOO.',
    '..O..',
  ], { O: '#b8561a' }, 5, 5);
}

// Moeda que voa até a carteira: moeda redonda vista de frente, sem gravura.
function drawFlyingCoin(api) {
  const d = (x, y) => Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
  const inside = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && d(x, y) <= 6.6;
  drawCoinShape(api, inside, (x, y) => {
    const r = d(x, y);
    const lit = x + y < 13;
    if (r > 5.5) return lit ? '#ffe27a' : '#e8901e';      // aro
    if (r > 4.4) return lit ? '#f2a51e' : '#ffcc3a';      // degrau interno
    if (x + y < 10 && r < 4.4) return '#ffdc5a';          // luz
    return '#ffc12a';
  }, '#a85a10');
  api.px(4, 4, '#fff6d0'); api.px(5, 3, '#fff6d0'); api.px(3, 5, '#fff6d0');
}

SPRITES.coin = makeSprite(drawCoinIcon);
SPRITES.coinFly = makeSprite(drawFlyingCoin);
ICONS.coin = SPRITES.coin.toDataURL();
ICONS.coinFly = SPRITES.coinFly.toDataURL();
