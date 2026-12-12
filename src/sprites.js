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
// Ícone de atributo (0.9.8f): só o ícone; o nome aparece num balão ao passar
// o mouse (computador) ou ao tocar no ícone (celular).
function statIcon(key) {
  if (!ICONS[key]) return '';
  const label = (ATTRIBUTES[key] && ATTRIBUTES[key].label) || key;
  return `<span class="stat-tip" data-tip="${label}" tabindex="0" role="img" aria-label="${label}">`
    + `<img class="stat-icon" src="${ICONS[key]}" alt=""></span>`;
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

// ---------- Heróis (0.9.5v) ----------
// Um sprite chibi 16x16 por nome de herói (o nome é só visual). Desenhados
// virados para a frente; no mapa o sprite é espelhado quando o herói anda
// para a esquerda. 'K' é sempre o contorno escuro.

const HERO_SPRITE_GRIDS = {
  Ninja: {
    palette: { K: '#0b0f2a', N: '#2a3f9e', L: '#4a68d8', Y: '#f2b632', S: '#f2c6a0', E: '#111111', R: '#d82c2c' },
    rows: [
      '................',
      '....KKKKKKKK....',
      '...KNLNNNNNNK...',
      '...KYYYYYYYYK...',
      '...KNSSSSSSNK...',
      '...KNSESSESNK...',
      '...KNNNNNNNNK...',
      '...KNNLNNNNNK...',
      '....KKKKKKKK....',
      '...KNRNNNNRNK...',
      '..KSKNRNNRNKSK..',
      '..KNKRRRRRRKNK..',
      '...KKNNRNNNKK...',
      '....KNNKKNNK....',
      '....KRRKKRRK....',
      '....KKKKKKKK....',
    ],
  },
  Cavaleiro: {
    palette: { K: '#1a1a24', G: '#b8c0cc', W: '#eef2f8', D: '#7a8494', R: '#d8283a', B: '#111111', O: '#c8742a' },
    rows: [
      '.......RR.......',
      '....KKKRRKKK....',
      '...KWGGGGGGDK...',
      '...KGGGGGGGDK...',
      '...KWBGBGBGDK...',
      '...KGBGBGBGDK...',
      '...KGGGGGGGDK...',
      '...KDGGGGGDDK...',
      '....KKKKKKKK....',
      '..RKKWGGGGDKKR..',
      '..RGKGWGGGDKGR..',
      '..RKKDDDDDDKKR..',
      '..RRKGGGGGGKRR..',
      '....KGGKKGGK....',
      '....KDDKKDDK....',
      '....KKKKKKKK....',
    ],
  },
  Sapo: {
    palette: { K: '#1a2a10', G: '#7cc85a', L: '#a8e07a', D: '#4f9a3a', W: '#ffffff', B: '#3a6fd8', P: '#f08a8a' },
    rows: [
      '...KKK....KKK...',
      '..KWWWK..KWWWK..',
      '..KWBWKKKKWBWK..',
      '..KLGGGGGGGGLK..',
      '..KGGGGGGGGGGK..',
      '..KGPGGGGGGPGK..',
      '..KGGGKKKKGGGK..',
      '...KGGGGGGGGK...',
      '..KGKWWWWWWKGK..',
      '..KGKWWWWWWKGK..',
      '..KDKWWWWWWKDK..',
      '...KKGWWWWGKK...',
      '....KGGGGGGK....',
      '....KGGKKGGK....',
      '...KGGGKKGGGK...',
      '...KKKKKKKKKK...',
    ],
  },
  Cowboy: {
    palette: { K: '#1a1008', H: '#8a5a2a', h: '#b07a3a', Y: '#f2c232', S: '#f2b89a', E: '#111111', B: '#3a2418', R: '#d82c2c', C: '#8ec8f0', V: '#6a4020', T: '#d8b070' },
    rows: [
      '.....KKKKKK.....',
      '....KhHHHHHK....',
      '....KHYYYYHK....',
      '.KKKKHHHHHHKKKK.',
      '.KhhhhhhhhhhhhK.',
      '...KSSSSSSSSK...',
      '...KSESSSSESK...',
      '...KBSSSSSSBK...',
      '...KBBBSSBBBK...',
      '....KRRRRRRK....',
      '..KCKVCRRCVKCK..',
      '..KSKVCCCCVKSK..',
      '...KKVYYYYVKK...',
      '....KTTKKTTK....',
      '....KHHKKHHK....',
      '....KKKKKKKK....',
    ],
  },
  Bruxa: {
    palette: { K: '#1a0a2a', P: '#7a3ab8', p: '#a868e0', D: '#2a1a4a', Y: '#f2d040', S: '#f8d0b0', E: '#2a2a6a' },
    rows: [
      '.........KK.....',
      '........KpPK....',
      '.......KPPK.....',
      '......KpPPPK....',
      '....KKPPPPPPK...',
      '..KpPPDDDDPPPPK.',
      '...KYYSSSSSYYK..',
      '...KYSESSESSYK..',
      '...KYSSSSSSSYK..',
      '....KYKKKKKYK...',
      '..KSKPPYYPPKSK..',
      '..KPKYYYYYYKPK..',
      '...KpPPPPPPPK...',
      '..KpPPPPPPPPPK..',
      '....KppKKppK....',
      '....KKKKKKKK....',
    ],
  },
  'Gato Gordo': {
    palette: { K: '#1a1008', O: '#e8a050', o: '#f2c070', D: '#4a4a4a', W: '#fff4ea', P: '#f0a0b0', B: '#3a3a8a', N: '#e05a3a' },
    rows: [
      '...KKK....KKK...',
      '..KoPoK..KoPoK..',
      '..KoOOKKKKOOoK..',
      '.KOOODDDDDOOOK..',
      '.KOOOOOOOOOOOK..',
      '.KOBWOOOOOBWOK..',
      '.KOWWWWNWWWWOK..',
      '.KWWWWKKKWWWWK..',
      '..KWWWWWWWWWK...',
      '.KOKWWWWWWWKOK..',
      'KOOKWWWWWWWKOOK.',
      'KOOKWWWWWWWKOOK.',
      '.KKOWWWWWWWOKK..',
      '..KODDOOODDOK...',
      '..KOOOKKKOOOK...',
      '..KKKKK.KKKKK...',
    ],
  },
  Doge: {
    palette: { K: '#1a0e06', O: '#e8902a', o: '#f4b060', W: '#fff0dc', B: '#2a1a10', R: '#c82a3a', N: '#1a1010' },
    rows: [
      '...KK......KK...',
      '..KOOK....KOOK..',
      '..KOWOKKKKOWOK..',
      '..KOOOOOOOOOOK..',
      '..KOWWOOOOWWOK..',
      '..KWBWWWWWWBWK..',
      '..KWWWWNNWWWWK..',
      '...KWWWWWWWWK...',
      '....KRRRRRRK....',
      '...KRRRRRRRRK...',
      '..KOKOWWWWOKOK..',
      '..KWKOWWWWOKWK..',
      '...KKOWWWWOKKoK.',
      '....KOOKKOOK.oK.',
      '....KWWKKWWK....',
      '....KKKKKKKK....',
    ],
  },
  'Sapo Pero': {
    palette: { K: '#0e1a08', G: '#5ec83a', g: '#3a9a2a', W: '#ffffff', E: '#1a1a1a', L: '#d8502a', B: '#2a5ad8', b: '#1a3a9a', O: '#e86a2a' },
    rows: [
      '...KKKK..KKKK...',
      '..KWWWEK.KWWWEK.',
      '..KGGGGKKKGGGGK.',
      '..KGGGGGGGGGGGK.',
      '.KGGGGGGGGGGGGK.',
      '.KLLLLLLLLLLLGK.',
      '..KLLLLLLLLLLK..',
      '...KGGGGGGGGK...',
      '....KKGGGGKK....',
      '..KGKBBBBBBKGK..',
      '..KGKBGGGGBKGK..',
      '...KKBBBBBBKK...',
      '....KOOOOOOK....',
      '....KOOKKOOK....',
      '....KGGKKGGK....',
      '...KKKKKKKKKK...',
    ],
  },
  Samurai: {
    palette: { K: '#1a0808', R: '#d03a2a', r: '#f06a4a', Y: '#e8c050', G: '#8ad84a', S: '#f2c6a0', E: '#1a3a5a', B: '#2a2a2a' },
    rows: [
      '..KK........KK..',
      '..KYK......KYK..',
      '...KYKKKKKKYK...',
      '...KRRrGGrRRK...',
      '...KRRRRRRRRK...',
      '...KRSSSSSSRK...',
      '...KRSESSESRK...',
      '...KYYYYYYYYK...',
      '....KKKKKKKK....',
      '..KRKRRGGRRKRK..',
      '..KYKRRRRRRKYK..',
      '..KSKBBBBBBKSK..',
      '...KKBBBBBBKK...',
      '....KBBKKBBK....',
      '....KYYKKYYK....',
      '....KKKKKKKK....',
    ],
  },
  Kakatorto: {
    palette: { K: '#1a0a1a', P: '#f04aa8', p: '#ff8ad0', S: '#f8d8b0', E: '#1a1a3a', O: '#f29a2a', o: '#ffc060', D: '#3a2a5a', B: '#5a1a1a', W: '#ffffff' },
    rows: [
      '..K...KK...K....',
      '..KPK.KPK.KPK...',
      '...KPPKPPKPPK...',
      '..KPPPPPPPPPPK..',
      '.KPPpPPPPPpPPPK.',
      '..KPPSSSSSSPPK..',
      '..KPSESSSESSPK..',
      '...KSSSSSSSSK...',
      '....KKSSSSKK....',
      '..KDKOOOOOOKDK..',
      '..KSKOoOOOOKSK..',
      '...KKBBBBBBKK...',
      '....KDDDDDDK....',
      '....KDDKKDDK....',
      '....KWWKKWWK....',
      '....KKKKKKKK....',
    ],
  },
  Vampiro: {
    palette: { K: '#0a0a1a', H: '#1a1f4a', h: '#3a4a8a', S: '#c8d4ec', s: '#9aa8c8', E: '#111111', R: '#d82a3a', P: '#6a2a9a', W: '#ffffff' },
    rows: [
      '................',
      '....KKKKKKKK....',
      '...KHHhHHHHHK...',
      '...KHHHSSHHHK...',
      '...KHSSSSSSHK...',
      '...KSSESSESSK...',
      '...KsSSSSSSsK...',
      '...KSSRWWRSSK...',
      '..RRKKKKKKKKRR..',
      '..RKPPRRRRPPKR..',
      '.RKSKPWWWWPKSKR.',
      '.RRKKPWWWWPKKRR.',
      '.RR.KRRRRRRK.RR.',
      '....KRRKKRRK....',
      '....KPPKKPPK....',
      '....KKKKKKKK....',
    ],
  },
  // 0.9.6v: heróis inspirados em super-heróis, com visual próprio (sem os
  // emblemas originais).
  'Morcegão': {
    palette: { K: '#050608', D: '#1c1f26', d: '#2c313b', W: '#ffffff', S: '#e8b896', G: '#8a909c', B: '#2a2e38', Y: '#d8b030' },
    rows: [
      '....K......K....',
      '...KDK....KDK...',
      '...KDDKKKKDDK...',
      '...KDDDDDDDDK...',
      '...KDdDDDDdDK...',
      '...KDWWDDWWDK...',
      '...KDDSSSSDDK...',
      '...KDSSKKSSDK...',
      '..KKKKSSSSKKKK..',
      '.KDKBBBBBBBBKDK.',
      '.KDKGKBBBBKGKDK.',
      '.KDKBBYYYYBBKDK.',
      '.KDDKBBBBBBKDDK.',
      '.KDDKBBKKBBKDDK.',
      '.KKKKBBKKBBKKKK.',
      '....KKKKKKKK....',
    ],
  },
  Lanterna: {
    palette: { K: '#0a0f0a', H: '#6a3e1e', h: '#8a5a2e', S: '#f2c6a0', M: '#2ea84a', W: '#ffffff', G: '#3fd04a', g: '#1f8a2a', B: '#2a2e30', L: '#b8ffb0' },
    rows: [
      '................',
      '....KKKKKKKK....',
      '...KHhHHHHhHK...',
      '...KHHHHHHHHK...',
      '...KHSSSSSSHK...',
      '...KMWMSSMWMK...',
      '...KSSSSSSSSK...',
      '...KSSSKKSSSK...',
      '....KKKSSKKK....',
      '..KBKGGGGGGKBK..',
      '..KWKGgGGgGKWKL.',
      '...KKBBBBBBKKLL.',
      '....KBBBBBBK....',
      '....KBBKKBBK....',
      '....KGGKKGGK....',
      '....KKKKKKKK....',
    ],
  },
  'Super M': {
    palette: { K: '#0a0a1a', H: '#1a1a2a', S: '#f2c6a0', E: '#111111', U: '#2f4fe0', R: '#d82a2a', r: '#a01a1a', Y: '#ffd23f' },
    rows: [
      '................',
      '....KKKKKKKK....',
      '...KHHHHHHHHK...',
      '...KHSHHHHHHK...',
      '...KSSSSSSSSK...',
      '...KSESSSSESK...',
      '...KSSSSSSSSK...',
      '...KSSSKKSSSK...',
      '..RRKKKSSKKKRR..',
      '.RRKUYUUUUYUKRR.',
      '.RRKUYYUUYYUKRR.',
      '.RRKUYUYYUYUKRR.',
      '.RRKRRRRRRRRKRR.',
      '.rrRKUUKKUUKRrr.',
      '..rrKRRKKRRKrr..',
      '....KKKKKKKK....',
    ],
  },
};

// ---------- Heróis: lado e costas (0.9.8c) ----------
// Mesmo estilo 16x16 dos sprites de frente. "side" é o herói virado para a
// direita (para a esquerda, o sprite é espelhado), sem as linhas das pernas:
// elas vêm dos modelos abaixo (juntas ou em passada), com as cores `leg` e
// `foot`. legTop: primeira linha das pernas/pés (13 na maioria).

const HERO_SIDE_BACK = {
  Ninja: {
    legTop: 13, leg: 'N', foot: 'R',
    side: [
      '................',
      '.....KKKKKKK....',
      '....KNLNNNNNK...',
      '.KKKYYYYYYYYK...',
      'KYYKNNNNNSSSK...',
      '.KK.KNNNNSESK...',
      '....KNNNNNNNK...',
      '....KNNLNNNNK...',
      '.....KKKKKKK....',
      '.....KNRNNK.....',
      '.....KNRSNK.....',
      '.....KRRRRK.....',
      '.....KNNNNK.....',
    ],
    back: [
      '................',
      '....KKKKKKKK....',
      '...KNLNNNNNNK...',
      '...KYYYYYYYYK...',
      '...KNNNYYNNNK...',
      '...KNNNYYNNNK...',
      '...KNNNNNNNNK...',
      '...KNNNNNNNNK...',
      '....KKKKKKKK....',
      '...KNNNNNNNNK...',
      '..KSKNNNNNNKSK..',
      '..KNKRRRRRRKNK..',
      '...KKNNNNNNKK...',
      '....KNNKKNNK....',
      '....KRRKKRRK....',
      '....KKKKKKKK....',
    ],
  },
  Cavaleiro: {
    legTop: 13, leg: 'G', foot: 'D',
    side: [
      '.....RRR........',
      '....KKRRKKK.....',
      '...KWGGGGGGK....',
      '...KGGGGGGGDK...',
      '...KGGGGBBBBK...',
      '...KGGGGBGBGK...',
      '...KGGGGGGGDK...',
      '...KDGGGGGDDK...',
      '....KKKKKKKK....',
      '..RRKWGGGDK.....',
      '..RRKGWGGDK.....',
      '..RRKDDDGGK.....',
      '...RKGGGGGK.....',
    ],
    back: [
      '.......RR.......',
      '....KKKRRKKK....',
      '...KWGGWWGGDK...',
      '...KGGGWWGGDK...',
      '...KGGGWWGGDK...',
      '...KGGGWWGGDK...',
      '...KGGGGGGGDK...',
      '...KDGGGGGDDK...',
      '....KKKKKKKK....',
      '..RKRRRRRRRRKR..',
      '..RGKRRRRRRKGR..',
      '..RKKRRRRRRKKR..',
      '..RRKRRRRRRKRR..',
      '....KGGKKGGK....',
      '....KDDKKDDK....',
      '....KKKKKKKK....',
    ],
  },
  Sapo: {
    legTop: 13, leg: 'G', foot: 'G',
    side: [
      '........KKK.....',
      '.......KWWWK....',
      '....KKKKWWBK....',
      '...KLGGGGGGGK...',
      '...KGGGGGGGGGK..',
      '...KGGGGGGPGGK..',
      '...KGGGGGKKKKK..',
      '....KGGGGGGGK...',
      '....KGKWWWWK....',
      '....KGKWWWWK....',
      '....KDGWWWWK....',
      '....KKGWWWGK....',
      '.....KGGGGK.....',
    ],
    back: [
      '...KKK....KKK...',
      '..KGGGK..KGGGK..',
      '..KGGGKKKKGGGK..',
      '..KLGGGGGGGGLK..',
      '..KGGGGGGGGGGK..',
      '..KGGGGGGGGGGK..',
      '..KGGGGGGGGGGK..',
      '...KGGGGGGGGK...',
      '..KGKGGGGGGKGK..',
      '..KGKGGGGGGKGK..',
      '..KDKGGGGGGKDK..',
      '...KKGGGGGGKK...',
      '....KGGGGGGK....',
      '....KGGKKGGK....',
      '...KGGGKKGGGK...',
      '...KKKKKKKKKK...',
    ],
  },
  Cowboy: {
    legTop: 13, leg: 'T', foot: 'H',
    side: [
      '.....KKKKKK.....',
      '....KhHHHHHK....',
      '....KHYYYYHK....',
      '..KKKHHHHHHKKKK.',
      '.KhhhhhhhhhhhhhK',
      '....KBBSSSSSK...',
      '....KBBSSSESK...',
      '....KBBBSSSSSK..',
      '....KBBBBBBBK...',
      '.....KRRRRRK....',
      '.....KVCRSVK....',
      '.....KVCCCVK....',
      '.....KVYYYVK....',
    ],
    back: [
      '.....KKKKKK.....',
      '....KhHHHHHK....',
      '....KHYYYYHK....',
      '.KKKKHHHHHHKKKK.',
      '.KhhhhhhhhhhhhK.',
      '...KBBBBBBBBK...',
      '...KBBBBBBBBK...',
      '...KBBBBBBBBK...',
      '...KBBBBBBBBK...',
      '....KRRRRRRK....',
      '..KCKVVVVVVKCK..',
      '..KSKVVVVVVKSK..',
      '...KKVVVVVVKK...',
      '....KTTKKTTK....',
      '....KHHKKHHK....',
      '....KKKKKKKK....',
    ],
  },
  Bruxa: {
    legTop: 14, leg: 'p', foot: 'p',
    side: [
      '....KK..........',
      '...KpPK.........',
      '....KPPK........',
      '.....KpPPK......',
      '....KKPPPPPK....',
      '..KpPPDDDDPPPPK.',
      '...KYYYYSSSSK...',
      '...KYYYYSSESK...',
      '...KYYYSSSSSK...',
      '....KYYKKKKK....',
      '....KYPPPSPK....',
      '....KPYYYYPK....',
      '....KpPPPPPK....',
      '...KpPPPPPPPK...',
    ],
    back: [
      '.........KK.....',
      '........KpPK....',
      '.......KPPK.....',
      '......KpPPPK....',
      '....KKPPPPPPK...',
      '..KpPPDDDDPPPPK.',
      '...KYYYYYYYYK...',
      '...KYYYYYYYYK...',
      '...KYYYYYYYYK...',
      '....KYYYYYYK....',
      '..KSKPYYYYPKSK..',
      '..KPKPYYYYPKPK..',
      '...KpPPPPPPPK...',
      '..KpPPPPPPPPPK..',
      '....KppKKppK....',
      '....KKKKKKKK....',
    ],
  },
  'Gato Gordo': {
    legTop: 14, leg: 'O', foot: 'O',
    side: [
      '.....KKK........',
      '....KoPoK.......',
      '....KoOOKKKKK...',
      '...KOOODDDOOOK..',
      '...KOOOOOOOOOOK.',
      '...KOOOOOOBWOOK.',
      '...KOOOOOWWWWNK.',
      '...KOOOWWWKKWK..',
      '....KOWWWWWWK...',
      '...KOOOWWWWWK...',
      'KK.KOOOWWWWWOK..',
      'KOKKOOOWWWWWOK..',
      '.KOOKOODDOOOK...',
      '...KOODDOOOK....',
    ],
    back: [
      '...KKK....KKK...',
      '..KoOoK..KoOoK..',
      '..KoOOKKKKOOoK..',
      '.KOOODDDDDOOOK..',
      '.KOOOOOOOOOOOK..',
      '.KOOODOOODOOOK..',
      '.KOOOOOOOOOOOK..',
      '.KOOOOOOOOOOOK..',
      '..KOOOOOOOOOK...',
      '.KOKOODDDOOKOK..',
      'KOOKOOOOOOOKOOK.',
      'KOOKOODDDOOKOOK.',
      '.KKOOOOOOOOOKK..',
      '..KODDOOODDOK...',
      '..KOOOKKKOOOK...',
      '..KKKKK.KKKKK...',
    ],
  },
  Doge: {
    legTop: 13, leg: 'O', foot: 'W',
    side: [
      '....KK..........',
      '...KOOK.........',
      '...KOWOKKKK.....',
      '...KOOOOOOOK....',
      '...KOOOOOWWOK...',
      '...KOOOOWBWWK...',
      '...KOOOOWWWWNK..',
      '....KOOWWWWWK...',
      '.....KRRRRRK....',
      '....KRRRRRRK....',
      '..KoKOWWWOK.....',
      '..KoKOWWWOK.....',
      '...KKOOOOOK.....',
    ],
    back: [
      '...KK......KK...',
      '..KOOK....KOOK..',
      '..KOOOKKKKOOOK..',
      '..KOOOOOOOOOOK..',
      '..KOOOOOOOOOOK..',
      '..KOOOOOOOOOOK..',
      '..KOOOOOOOOOOK..',
      '...KOOOOOOOOK...',
      '....KRRRRRRK....',
      '...KOOOOOOOOK...',
      '..KOKOOooOOKOK..',
      '..KWKOOooOOKWK..',
      '...KKOOOOOOKK...',
      '....KOOKKOOK....',
      '....KWWKKWWK....',
      '....KKKKKKKK....',
    ],
  },
  'Sapo Pero': {
    legTop: 13, leg: 'O', foot: 'G',
    side: [
      '.......KKKK.....',
      '......KWWWEK....',
      '....KKKGGGGK....',
      '...KGGGGGGGGK...',
      '...KGGGGGGGGGK..',
      '...KGGGGLLLLLK..',
      '....KGGGLLLLK...',
      '....KGGGGGGK....',
      '.....KKGGKK.....',
      '.....KBBBBK.....',
      '.....KBBGBK.....',
      '.....KBBBBK.....',
      '.....KOOOOK.....',
    ],
    back: [
      '...KKKK..KKKK...',
      '..KGGGGK.KGGGGK.',
      '..KGGGGKKKGGGGK.',
      '..KGGGGGGGGGGGK.',
      '.KGGGGGGGGGGGGK.',
      '.KGGGGGGGGGGGGK.',
      '..KGGGGGGGGGGK..',
      '...KGGGGGGGGK...',
      '....KKGGGGKK....',
      '..KGKBBBBBBKGK..',
      '..KGKBBBBBBKGK..',
      '...KKBBBBBBKK...',
      '....KOOOOOOK....',
      '....KOOKKOOK....',
      '....KGGKKGGK....',
      '...KKKKKKKKKK...',
    ],
  },
  Samurai: {
    legTop: 13, leg: 'B', foot: 'Y',
    side: [
      '.......KK.......',
      '......KYK.......',
      '....KKKYKKK.....',
      '...KRRrGGrRK....',
      '...KRRRRRRRK....',
      '...KRRRSSSSK....',
      '...KRRRSSESK....',
      '...KYYYYYYYK....',
      '....KKKKKKK.....',
      '..BBKRRGRRK.....',
      '...BKRRRRSK.....',
      '....KBBBBBK.....',
      '....KBBBBBK.....',
    ],
    back: [
      '..KK........KK..',
      '..KYK......KYK..',
      '...KYKKKKKKYK...',
      '...KRRrRRrRRK...',
      '...KRRRRRRRRK...',
      '...KRRRRRRRRK...',
      '...KRrRRRRrRK...',
      '...KYYYYYYYYK...',
      '....KKKKKKKK....',
      '..KRKRRBBRRKRK..',
      '..KYKRBBRRRKYK..',
      '..KSKBBBBBBKSK..',
      '...KKBBBBBBKK...',
      '....KBBKKBBK....',
      '....KYYKKYYK....',
      '....KKKKKKKK....',
    ],
  },
  Kakatorto: {
    legTop: 13, leg: 'D', foot: 'W',
    side: [
      '...K..KK........',
      '..KPK.KPKK......',
      '.KPPPKPPPPK.....',
      '.KPPPPPPPPPK....',
      'KPPpPPPPPPPPK...',
      '.KPPPPPSSSSK....',
      '..KPPPPSSESK....',
      '...KPPSSSSSSK...',
      '....KKKSSSK.....',
      '.....KOOOOK.....',
      '.....KOoSOK.....',
      '.....KBBBBK.....',
      '.....KDDDDK.....',
    ],
    back: [
      '..K...KK...K....',
      '..KPK.KPK.KPK...',
      '...KPPKPPKPPK...',
      '..KPPPPPPPPPPK..',
      '.KPPpPPPPPpPPPK.',
      '..KPPPPPPPPPPK..',
      '..KPPPPPPPPPPK..',
      '...KPPPPPPPPK...',
      '....KKSSSSKK....',
      '..KDKOOOOOOKDK..',
      '..KSKOOOOOOKSK..',
      '...KKBBBBBBKK...',
      '....KDDDDDDK....',
      '....KDDKKDDK....',
      '....KWWKKWWK....',
      '....KKKKKKKK....',
    ],
  },
  Vampiro: {
    legTop: 13, leg: 'R', foot: 'P',
    side: [
      '................',
      '....KKKKKKK.....',
      '...KHHhHHHHK....',
      '...KHHHHHSSK....',
      '...KHHHSSSSSK...',
      '...KHHSSSSESK...',
      '...KHHsSSSSSK...',
      '...KHHSSSSWRK...',
      '..RRKKKKKKKK....',
      '.RRRKPPRRPK.....',
      '.RRRKPWWSPK.....',
      '.RRRKPWWWPK.....',
      '..RRKRRRRRK.....',
    ],
    back: [
      '................',
      '....KKKKKKKK....',
      '...KHHhHHHHHK...',
      '...KHHHHHHHHK...',
      '...KHHHHHHHHK...',
      '...KHHHHHHHHK...',
      '...KHHHHHHHHK...',
      '...KHHHHHHHHK...',
      '..RRKKKKKKKKRR..',
      '..RRRRRRRRRRRR..',
      '.RRRRRRRRRRRRRR.',
      '.RRRRRRRRRRRRRR.',
      '.RR.RRRRRRRR.RR.',
      '....KRRKKRRK....',
      '....KPPKKPPK....',
      '....KKKKKKKK....',
    ],
  },
  'Morcegão': {
    legTop: 13, leg: 'B', foot: 'B',
    side: [
      '.....K..........',
      '....KDK.........',
      '....KDDKKKK.....',
      '...KDDDDDDDK....',
      '...KDDDDDdDK....',
      '...KDDDDDWWDK...',
      '...KDDDDDSSSK...',
      '...KDDDDSSKSK...',
      '..KKKKKKSSSK....',
      '.KDDKBBBBBK.....',
      '.KDDKBBBGBK.....',
      '.KDDKBYYYBK.....',
      '.KDDDKBBBBK.....',
    ],
    back: [
      '....K......K....',
      '...KDK....KDK...',
      '...KDDKKKKDDK...',
      '...KDDDDDDDDK...',
      '...KDDDDDDDDK...',
      '...KDDDDDDDDK...',
      '...KDDDDDDDDK...',
      '...KDDDDDDDDK...',
      '..KKKKKKKKKKKK..',
      '.KDDDDDDDDDDDDK.',
      '.KDDDDDDDDDDDDK.',
      '.KDDDDDDDDDDDDK.',
      '.KDDDDDDDDDDDDK.',
      '.KDDKBBKKBBKDDK.',
      '.KKKKBBKKBBKKKK.',
      '....KKKKKKKK....',
    ],
  },
  Lanterna: {
    legTop: 13, leg: 'B', foot: 'G',
    side: [
      '................',
      '....KKKKKKK.....',
      '...KHhHHHHHK....',
      '...KHHHHHHHHK...',
      '...KHHHHSSSSK...',
      '...KHHHMMWMMK...',
      '...KHHSSSSSSK...',
      '...KHSSSSKSSK...',
      '....KKKSSKKK....',
      '.....KGGGGK.....',
      '.....KGgGWKL....',
      '.....KBBBBKLL...',
      '.....KBBBBK.....',
    ],
    back: [
      '................',
      '....KKKKKKKK....',
      '...KHhHHHHhHK...',
      '...KHHHHHHHHK...',
      '...KHHHHHHHHK...',
      '...KHHHHHHHHK...',
      '...KHHHHHHHHK...',
      '...KSHHHHHHSK...',
      '....KKKSSKKK....',
      '..KBKGGGGGGKBK..',
      '..KWKGGGGGGKWK..',
      '...KKBBBBBBKK...',
      '....KBBBBBBK....',
      '....KBBKKBBK....',
      '....KGGKKGGK....',
      '....KKKKKKKK....',
    ],
  },
  'Super M': {
    legTop: 13, leg: 'U', foot: 'R',
    side: [
      '................',
      '....KKKKKKK.....',
      '...KHHHHHHHK....',
      '...KHHHHHSHK....',
      '...KHHHSSSSSK...',
      '...KHHSSSSESK...',
      '...KHSSSSSSSK...',
      '...KSSSSSKSSK...',
      '..RRKKKSSKKK....',
      '.RRRKUYUUK......',
      '.RRRKUUUSK......',
      '.RRRKUUUUK......',
      '.rrRKRRRRK......',
    ],
    back: [
      '................',
      '....KKKKKKKK....',
      '...KHHHHHHHHK...',
      '...KHHHHHHHHK...',
      '...KHHHHHHHHK...',
      '...KHHHHHHHHK...',
      '...KHHHHHHHHK...',
      '...KSHHHHHHSK...',
      '..RRKKKKKKKKRR..',
      '.RRRRRRRRRRRRRR.',
      '.RRRRRRRRRRRRRR.',
      '.RRRRRRRRRRRRRR.',
      '.rRRRRRRRRRRRRr.',
      '.rrRKUUKKUUKRrr.',
      '..rrKRRKKRRKrr..',
      '....KKKKKKKK....',
    ],
  },
};

// Pernas de lado: juntas (meio do passo) e em passada.
const HERO_SIDE_LEGS = {
  13: {
    together: ['......KLLK......', '......KFFFK.....', '......KKKKK.....'],
    stride: ['.....KLK.KLK....', '....KFFK.KFFK...', '....KKKK.KKKK...'],
  },
  14: {
    together: ['......KFFFK.....', '......KKKKK.....'],
    stride: ['....KFFK.KFFK...', '....KKKK.KKKK...'],
  },
};

// Levanta o pé de um lado (frente/costas): as linhas das pernas sobem 1
// pixel só naquela metade.
function liftFoot(rows, legTop, left) {
  const out = rows.slice();
  const cols = left ? [0, 8] : [8, 16];
  const swap = (row, src) => row.slice(0, cols[0]) + src.slice(cols[0], cols[1]) + row.slice(cols[1]);
  for (let r = legTop; r < 16; r++) {
    const src = r < 15 ? rows[r + 1] : '................';
    out[r] = swap(out[r], src);
  }
  return out;
}

function sideRows(def, legs) {
  const tpl = HERO_SIDE_LEGS[def.legTop][legs].map((row) => row.replace(/L/g, def.leg).replace(/F/g, def.foot));
  return [...def.side.slice(0, def.legTop), ...tpl];
}

// Quadros de cada herói: [parado, passo, meio, passo, meio] por direção.
function heroFrames(rows, def) {
  if (!def) return { front: [rows, rows, rows, rows, rows], side: [rows, rows, rows, rows, rows], back: [rows, rows, rows, rows, rows] };
  const walk = (base) => [base, liftFoot(base, def.legTop, true), base, liftFoot(base, def.legTop, false), base];
  const together = sideRows(def, 'together'), stride = sideRows(def, 'stride');
  return { front: walk(rows), back: walk(def.back), side: [together, stride, together, stride, together] };
}

// Refinamento dos heróis (0.9.20d), no estilo das referências 16-bit:
// luz vindo de cima/esquerda, sombra embaixo/direita e contorno tingido
// com a cor da peça. Olhos e linhas internas (que não tocam o lado de
// fora) ficam intactos. Mantém o desenho e o tamanho 16x16.
function refineHeroSprite(canvas, outlineHex) {
  const W = canvas.width, H = canvas.height;
  const g = canvas.getContext('2d');
  const img = g.getImageData(0, 0, W, H), d = img.data;
  const at = (x, y) => (y * W + x) * 4;
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[at(x, y) + 3] > 0;
  const lum = (i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
  const oc = outlineHex ? [1, 3, 5].map((k) => parseInt(outlineHex.slice(k, k + 2), 16)) : null;
  // Contorno: só a cor de contorno do herói (K), não roupas escuras.
  const ink = (x, y) => {
    if (!solid(x, y)) return false;
    const i = at(x, y);
    return oc ? d[i] === oc[0] && d[i + 1] === oc[1] && d[i + 2] === oc[2] : lum(i) < 48;
  };
  // Contorno = pixels escuros ligados ao lado de fora (flood fill).
  const outline = new Uint8Array(W * H);
  const stack = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!ink(x, y)) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !solid(x + dx, y + dy))) { outline[y * W + x] = 1; stack.push([x, y]); }
  }
  while (stack.length) {
    const [x, y] = stack.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (ink(nx, ny) && !outline[ny * W + nx]) { outline[ny * W + nx] = 1; stack.push([nx, ny]); }
    }
  }
  const edge = (x, y) => !solid(x, y) || outline[y * W + x] === 1;
  const src = new Uint8ClampedArray(d);
  const mix = (i, r, gg, b, t) => { d[i] = src[i] + (r - src[i]) * t; d[i + 1] = src[i + 1] + (gg - src[i + 1]) * t; d[i + 2] = src[i + 2] + (b - src[i + 2]) * t; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!solid(x, y)) continue;
    const i = at(x, y);
    if (outline[y * W + x]) {
      // Contorno tingido: leva um pouco da cor da peça vizinha (selout).
      let n = 0, r = 0, gg = 0, b = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (solid(nx, ny) && !outline[ny * W + nx]) { const j = at(nx, ny); r += src[j]; gg += src[j + 1]; b += src[j + 2]; n++; }
      }
      if (n) mix(i, (r / n) * 0.45, (gg / n) * 0.45, (b / n) * 0.5, 0.35);
      continue;
    }
    if (lum(i) < 48) continue; // olhos e detalhes escuros
    const lit = edge(x, y - 1) || edge(x - 1, y);
    const dark = edge(x, y + 1) || edge(x + 1, y);
    // Pele: sombra bem mais leve, para o rosto não ficar manchado.
    const skin = src[i] > 190 && src[i + 1] > 140 && src[i + 2] > 100 && src[i] > src[i + 1] && src[i + 1] > src[i + 2];
    if (skin) { if (dark && !lit && edge(x + 1, y) && !solid(x + 1, y)) mix(i, src[i] * 0.86, src[i + 1] * 0.8, src[i + 2] * 0.8, 1); continue; }
    if (dark && !lit) mix(i, src[i] * 0.74, src[i + 1] * 0.72, Math.min(255, src[i + 2] * 0.8 + 14), 1);
    else if (lit && !dark) mix(i, 255, 250, 225, 0.22);
    else if (lit && dark && edge(x, y + 1) && !edge(x, y - 1)) mix(i, src[i] * 0.75, src[i + 1] * 0.73, src[i + 2] * 0.85 + 10, 1);
  }
  g.putImageData(img, 0, 0);
  return canvas;
}

const HERO_SPRITES = {};
for (const [name, { palette, rows }] of Object.entries(HERO_SPRITE_GRIDS)) {
  const frames = heroFrames(rows, HERO_SIDE_BACK[name]);
  HERO_SPRITES[name] = {};
  for (const dir of ['front', 'side', 'back']) {
    HERO_SPRITES[name][dir] = frames[dir].map((r) => refineHeroSprite(makeSprite((api) => api.grid(r, palette)), palette.K));
  }
}
const HERO_PORTRAITS = {};
for (const [name, sprite] of Object.entries(HERO_SPRITES)) HERO_PORTRAITS[name] = sprite.front[0].toDataURL();

// dir: 'front' | 'side' (virado para a direita) | 'back'; frame: -1 parado, 0..3 andando.
function heroSprite(hero, dir = 'front', frame = -1) {
  const set = HERO_SPRITES[heroBaseName(hero)] || HERO_SPRITES.Ninja;
  const frames = set[dir] || set.front;
  return frames[frame + 1] || frames[0];
}

// Direção e quadro de quem anda de (x, y) para (tx, ty); progress 0..1 na célula.
function heroWalkPose(x, y, tx, ty, progress, prevDir = 'front') {
  const dx = tx - x, dy = ty - y;
  if (!dx && !dy) return { dir: prevDir, frame: -1, flip: false };
  const dir = Math.abs(dx) >= Math.abs(dy) ? 'side' : dy > 0 ? 'front' : 'back';
  // 0.9.9i: progresso fora de 0..1 (ou inválido) nunca gera um quadro inexistente.
  const p = Number.isFinite(progress) ? Math.min(Math.max(progress, 0), 0.999) : 0;
  return { dir, frame: Math.floor(p * 4), flip: dir === 'side' && dx < 0 };
}

// <img> do herói para cartões e menus.
// A aura na cor da raridade fica em volta do retrato (drop-shadow).
function heroPortrait(hero, cls = 'hero-portrait') {
  const src = HERO_PORTRAITS[heroBaseName(hero)] || HERO_PORTRAITS.Ninja;
  return `<img class="${cls}" src="${src}" alt="" style="--aura:${rarityColor(hero.rarity)}">`;
}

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

// Essência (0.9.10): cristal azul lapidado, no mesmo estilo da moeda.
function drawEssenceIcon(api) {
  api.grid([
    '.....OOOOOO.....',
    '....OLLWLLMO....',
    '...OLWLLLMMDO...',
    '..OLLLLLMMMDDO..',
    '.OOOOOOOOOOOOOO.',
    '.OLLWLLLMMMMDDO.',
    '..OLLLLLMMMMDO..',
    '..OLLLLMMMMDDO..',
    '...OLLLMMMMDO...',
    '...OLLLMMMDDO...',
    '....OLLMMMDO....',
    '....OLLMMDDO....',
    '.....OLMMDO.....',
    '......OLMO......',
    '.......OO.......',
  ], { O: '#0b2a63', W: '#ffffff', L: '#9fd8ff', M: '#3fa9ff', D: '#1d63c9' }, 0, 1);
}
SPRITES.essence = makeSprite(drawEssenceIcon);
ICONS.essence = SPRITES.essence.toDataURL();
