// Aba Casa (0.9.8a): cena em pixel art de cada tier, com os heróis que estão
// na casa andando ou parados descansando. Só visual: a recarga é do game.js.
//
// Cada cena tem HOUSE_ROWS (6) linhas e `cols` colunas (6, 10, 15, 20, 25, 30).
// Nas casas, as 2 primeiras linhas são a parede; o resto é o chão. A Ilha é
// areia no meio do mar. O fundo é desenhado uma vez, em 16 px por célula, e
// ampliado sem suavização; os heróis são desenhados por cima a cada quadro.
// Usa `game`, `$`, `heroSprite`, `rarityColor`, `heroMaxEnergy` dos outros scripts.

const HOUSE_CELL = 16;          // pixels por célula no fundo
const HOUSE_WALK_SPEED = 1.6;   // células por segundo
const HOUSE_LOW_ENERGY = 0.2;   // barra vermelha abaixo de 20%
const K = '#1b1b24';            // contorno

function pixelCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const api = {
    c, g,
    rect(x, y, rw, rh, color) { g.fillStyle = color; g.fillRect(x, y, rw, rh); },
    px(x, y, color) { g.fillStyle = color; g.fillRect(x, y, 1, 1); },
    // Caixa com contorno de 1 px.
    box(x, y, rw, rh, fill, line = K) { api.rect(x, y, rw, rh, line); api.rect(x + 1, y + 1, rw - 2, rh - 2, fill); },
  };
  return api;
}

// ---------- Paredes (linhas 0 e 1: y 0..31) ----------

function wallStripes(a, W, { base, stripe, trim, board }) {
  a.rect(0, 0, W, 32, base);
  for (let x = 4; x < W; x += 12) a.rect(x, 2, 4, 27, stripe);
  wallTrim(a, W, trim, board);
}

function wallWainscot(a, W, { base, dot, panel, panelLine, trim, board }) {
  a.rect(0, 0, W, 32, base);
  for (let y = 4; y < 18; y += 6) for (let x = (y % 12 ? 3 : 0); x < W; x += 6) a.px(x, y, dot);
  a.rect(0, 19, W, 10, panel);
  a.rect(0, 19, W, 1, panelLine);
  for (let x = 6; x < W; x += 16) { a.rect(x, 21, 10, 6, panelLine); a.rect(x + 1, 22, 8, 4, panel); }
  wallTrim(a, W, trim, board);
}

function wallDamask(a, W, { base, motif, trim, board }) {
  a.rect(0, 0, W, 32, base);
  for (let y = 4; y < 28; y += 8) {
    for (let x = (y % 16 === 4 ? 4 : 12); x < W; x += 16) {
      a.px(x, y - 1, motif); a.px(x - 1, y, motif); a.px(x + 1, y, motif); a.px(x, y + 1, motif); a.px(x, y, base);
    }
  }
  wallTrim(a, W, trim, board);
}

// Parede de vidro da Cobertura: céu noturno com a cidade.
function wallGlass(a, W) {
  for (let y = 0; y < 30; y++) a.rect(0, y, W, 1, y < 10 ? '#17183a' : y < 20 ? '#22245a' : '#2f2f6e');
  for (let i = 0; i < W / 5; i++) a.px((i * 37) % W, (i * 13) % 14 + 1, i % 3 ? '#cfd6ff' : '#ffffff');
  a.rect(W - 40, 3, 5, 5, '#f4f1c8'); a.rect(W - 39, 3, 4, 4, '#fffbe0'); a.px(W - 40, 3, '#22245a');
  let x = 0;
  for (let i = 0; x < W; i++) {
    const bw = 6 + ((i * 7) % 9);
    const bh = 8 + ((i * 11) % 16);
    a.rect(x, 30 - bh, bw, bh, i % 2 ? '#141530' : '#1c1d40');
    for (let wy = 30 - bh + 2; wy < 28; wy += 3) for (let wx = x + 1; wx < x + bw - 1; wx += 2) if ((wx * 3 + wy * 5 + i) % 4 === 0) a.px(wx, wy, '#ffd95e');
    x += bw + 1;
  }
  for (let mx = 0; mx < W; mx += 32) a.rect(mx, 0, 2, 30, '#8f97b3');
  a.rect(0, 0, W, 2, '#8f97b3');
  wallTrim(a, W, '#8f97b3', '#3a3f52');
}

function wallTrim(a, W, trim, board) {
  a.rect(0, 0, W, 2, trim);
  a.rect(0, 28, W, 4, board);
  a.rect(0, 28, W, 1, '#00000040');
}

// ---------- Pisos (linhas 2..5: y 32..95) ----------

function floorPlanks(a, W, { base, light, dark, seam }) {
  for (let row = 0; row < 16; row++) {
    const y = 32 + row * 4;
    a.rect(0, y, W, 4, row % 2 ? base : light);
    a.rect(0, y + 3, W, 1, seam);
    for (let x = (row % 2) * 6; x < W; x += 12) {
      a.rect(x, y, 1, 3, seam);
      a.px(x + 3 + (row % 3), y + 1, dark);
    }
  }
}

function floorChecker(a, W, { c1, c2, grout }) {
  for (let y = 32; y < 96; y += 8) {
    for (let x = 0; x < W; x += 8) {
      a.rect(x, y, 8, 8, ((x + y) / 8) % 2 ? c1 : c2);
      a.rect(x, y + 7, 8, 1, grout);
      a.rect(x + 7, y, 1, 8, grout);
    }
  }
}

function floorMarble(a, W, { c1, c2, vein, grout }) {
  for (let y = 32; y < 96; y += 16) {
    for (let x = 0; x < W; x += 16) {
      a.rect(x, y, 16, 16, ((x + y) / 16) % 2 ? c1 : c2);
      const s = (x * 7 + y * 3) % 11;
      for (let i = 0; i < 9; i++) a.px(x + 2 + i + (s % 3), y + 3 + Math.floor(i * 0.8 + s % 4), vein);
      a.rect(x, y + 15, 16, 1, grout);
      a.rect(x + 15, y, 1, 16, grout);
    }
  }
}

function floorShade(a, W) {
  a.rect(0, 32, W, 2, '#00000038');
  a.rect(0, 92, W, 4, '#00000040');
}

// ---------- Decoração da parede ----------

function decoWindow(a, x, y = 6) {
  a.box(x, y, 14, 14, '#c98a4c', '#6b3a1c');
  a.rect(x + 2, y + 2, 10, 10, '#9fe1f2');
  a.rect(x + 2, y + 2, 4, 3, '#dff7ff');
  a.rect(x + 6, y + 2, 2, 10, '#c98a4c');
  a.rect(x + 2, y + 6, 10, 2, '#c98a4c');
  a.rect(x + 1, y + 13, 12, 1, '#8a5126');
}

function decoPainting(a, x, y = 7, w = 12, h = 11, scene = 'campo') {
  a.box(x, y, w, h, '#e0a44c', '#6b3a1c');
  const ix = x + 2, iy = y + 2, iw = w - 4, ih = h - 4;
  if (scene === 'mar') {
    a.rect(ix, iy, iw, ih, '#8fd3ff');
    a.rect(ix, iy + Math.floor(ih / 2), iw, Math.ceil(ih / 2), '#2f7fd8');
    for (let i = 0; i < iw; i += 3) a.px(ix + i, iy + Math.floor(ih / 2) + 1, '#ffffff');
    a.rect(ix, iy + ih - 2, iw, 2, '#f2d39a');
  } else {
    a.rect(ix, iy, iw, ih, '#9fd8ff');
    a.rect(ix + 2, iy + 2, iw - 3, ih - 4, '#6aa86a');
    a.px(ix + iw - 2, iy + 1, '#ffe14d');
    a.rect(ix, iy + ih - 2, iw, 2, '#4f9a3d');
  }
}

function decoGoldFrame(a, x, y = 6, w = 14, h = 14) {
  a.box(x, y, w, h, '#f2c94c', '#7a5a10');
  a.rect(x + 2, y + 2, w - 4, h - 4, '#3b2a4a');
  a.rect(x + 4, y + 4, w - 8, h - 6, '#c98a6a');
  a.rect(x + 5, y + 4, w - 10, 3, '#5a3a2a');
}

function decoClock(a, x, y = 7) {
  a.box(x, y, 10, 10, '#f4f4f4', '#5a3a1a');
  a.rect(x + 4, y + 3, 1, 3, K);
  a.rect(x + 5, y + 5, 2, 1, K);
}

function decoChandelier(a, x) {
  a.rect(x + 6, 2, 1, 4, '#b08a20');
  a.box(x, 6, 13, 3, '#f2c94c', '#7a5a10');
  for (const cx of [x + 1, x + 6, x + 11]) { a.rect(cx, 3, 1, 3, '#fff6d8'); a.px(cx, 2, '#ffb43a'); }
  a.px(x + 3, 10, '#fff6d8'); a.px(x + 9, 10, '#fff6d8');
}

function decoFireplace(a, x) {
  a.box(x, 10, 28, 22, '#9a9aa6', '#3a3a44');
  a.rect(x + 1, 10, 26, 3, '#c4c4ce');
  a.rect(x + 6, 16, 16, 16, '#24140e');
  a.rect(x + 8, 24, 12, 8, '#ff7a1a');
  a.rect(x + 10, 21, 8, 8, '#ffb43a');
  a.rect(x + 12, 19, 4, 7, '#ffe680');
  a.rect(x + 7, 30, 14, 2, '#5a3a20');
}

// ---------- Móveis (bloqueiam células) ----------

function drawBed(a, cx, cy, { frame = '#8a4b22', frameDark = '#5a2e12', blanket = '#9bd65a', blanketLight = '#c2ea7a', blanketDark = '#6fae3a', pillow = '#f3e7c8' } = {}) {
  const x = cx * 16, y = cy * 16;
  a.rect(x + 1, y - 3, 4, 18, K);              // cabeceira
  a.rect(x + 2, y - 2, 2, 16, frame);
  a.rect(x + 2, y - 2, 2, 1, '#c98a4c');
  a.box(x + 3, y + 2, 26, 10, '#efe6d0');      // colchão
  a.rect(x + 5, y + 3, 8, 6, pillow);          // travesseiro
  a.rect(x + 5, y + 8, 8, 1, '#c9b78f');
  a.box(x + 12, y + 1, 16, 11, blanket);       // cobertor
  a.rect(x + 13, y + 2, 14, 3, blanketLight);
  a.rect(x + 13, y + 9, 14, 2, blanketDark);
  a.rect(x + 2, y + 12, 28, 3, frameDark);     // estrado
  a.rect(x + 27, y, 4, 15, K);                 // pé da cama
  a.rect(x + 28, y + 1, 2, 13, frame);
}

function drawRug(a, x0, y0, w, h, { fill = '#5ee0a0', light = '#8ff0c2', dark = '#2fb07a' } = {}) {
  const x = x0 * 16 + 2, y = y0 * 16 + 2, rw = w * 16 - 4, rh = h * 16 - 4;
  a.rect(x + 2, y, rw - 4, rh, dark);
  a.rect(x, y + 2, rw, rh - 4, dark);
  a.rect(x + 3, y + 1, rw - 6, rh - 2, fill);
  a.rect(x + 1, y + 3, rw - 2, rh - 6, fill);
  a.rect(x + 5, y + 5, rw - 10, rh - 10, light);
  a.rect(x + 6, y + 6, rw - 12, rh - 12, fill);
}

function drawPlant(a, cx, cy) {
  const x = cx * 16, y = cy * 16;
  a.box(x + 4, y + 9, 8, 6, '#b5653a', '#5a2e12');
  a.rect(x + 5, y + 10, 6, 1, '#d8844e');
  a.box(x + 2, y - 2, 12, 12, '#3fa34d', '#1f5a28');
  a.rect(x + 4, y, 4, 3, '#6fd06a');
  a.rect(x + 9, y + 4, 3, 2, '#6fd06a');
}

function drawDesk(a, cx, cy) {
  const x = cx * 16, y = cy * 16;
  a.box(x + 1, y + 4, 30, 5, '#c98a4c', '#5a2e12');
  a.rect(x + 2, y + 9, 3, 6, '#5a2e12'); a.rect(x + 27, y + 9, 3, 6, '#5a2e12');
  a.box(x + 9, y - 6, 14, 10, '#3a3f52');      // monitor
  a.rect(x + 11, y - 4, 10, 6, '#6ad0ff');
  a.rect(x + 11, y - 4, 4, 2, '#c8f0ff');
  a.rect(x + 15, y + 4, 2, 1, K);
}

function drawSofa(a, cx, cy, w = 3, { fill = '#d0544c', light = '#ec7a6e', dark = '#9a3530' } = {}) {
  const x = cx * 16, y = cy * 16, sw = w * 16;
  a.box(x + 1, y, sw - 2, 8, fill);
  a.rect(x + 2, y + 1, sw - 4, 2, light);
  a.box(x + 1, y + 6, sw - 2, 8, dark);
  a.rect(x + 4, y + 7, sw - 8, 3, light);
  a.box(x, y + 3, 5, 12, fill); a.box(x + sw - 5, y + 3, 5, 12, fill);
}

function drawTv(a, cx, cy) {
  const x = cx * 16, y = cy * 16;
  a.box(x + 1, y + 6, 30, 9, '#7a4a28', '#3a1e0e');
  a.rect(x + 4, y + 9, 10, 4, '#5a3418'); a.rect(x + 18, y + 9, 10, 4, '#5a3418');
  a.box(x + 4, y - 8, 24, 15, '#1d1f2a');
  a.rect(x + 6, y - 6, 20, 11, '#3fa3d8');
  a.rect(x + 6, y + 1, 20, 4, '#4fbf5a');
  a.rect(x + 18, y - 5, 4, 3, '#ffe680');
}

function drawBookshelf(a, cx, cy) {
  const x = cx * 16, y = cy * 16;
  a.box(x + 1, y - 10, 14, 25, '#8a4b22', '#3a1e0e');
  const books = ['#d0544c', '#4f8ad8', '#f2c94c', '#5ab05a', '#a05ad0', '#e88a3a'];
  for (let shelf = 0; shelf < 3; shelf++) {
    const sy = y - 8 + shelf * 8;
    for (let i = 0; i < 5; i++) a.rect(x + 3 + i * 2, sy + (i % 2), 2, 6 - (i % 2), books[(i + shelf * 2) % books.length]);
    a.rect(x + 2, sy + 6, 12, 1, '#3a1e0e');
  }
}

function drawLamp(a, cx, cy) {
  const x = cx * 16, y = cy * 16;
  a.rect(x + 7, y - 2, 2, 15, '#3a3a44');
  a.box(x + 4, y + 12, 8, 3, '#5a5a66');
  a.box(x + 2, y - 8, 12, 7, '#fff0b0', '#a07a20');
  a.rect(x + 3, y - 7, 10, 2, '#fffbe0');
}

function drawBar(a, cx, cy, w = 3) {
  const x = cx * 16, y = cy * 16, bw = w * 16;
  a.box(x, y + 2, bw, 13, '#3a2a22');
  a.rect(x + 1, y + 2, bw - 2, 3, '#c9a27a');
  for (let i = 0; i < bw - 10; i += 8) {
    a.rect(x + 5 + i, y - 4, 2, 6, ['#5ab05a', '#d0544c', '#f2c94c', '#4f8ad8'][(i / 8) % 4]);
    a.px(x + 5 + i, y - 5, '#ddd');
  }
  for (let i = 4; i < bw; i += 10) a.rect(x + i, y + 7, 4, 1, '#c9a27a');
}

function drawPool(a, cx, cy, w = 3, h = 2) {
  const x = cx * 16, y = cy * 16, pw = w * 16, ph = h * 16;
  a.box(x + 1, y + 1, pw - 2, ph - 2, '#e8eef2', '#7a8a96');
  a.rect(x + 3, y + 3, pw - 6, ph - 6, '#2fa8e8');
  a.rect(x + 3, y + 3, pw - 6, 3, '#1f7fc0');
  for (let i = 0; i < pw - 12; i += 7) for (let j = 8; j < ph - 6; j += 7) a.rect(x + 6 + i + (j % 3), y + j, 3, 1, '#9fe1ff');
  a.rect(x + pw - 8, y - 2, 1, 6, '#c8d0d8'); a.rect(x + pw - 5, y - 2, 1, 6, '#c8d0d8');
}

function drawPiano(a, cx, cy) {
  const x = cx * 16, y = cy * 16;
  a.box(x + 1, y - 4, 30, 15, '#16161e', '#000');
  a.rect(x + 3, y - 2, 18, 3, '#3a3a4a');
  a.rect(x + 2, y + 8, 28, 4, '#f4f4f4');
  for (let i = 3; i < 30; i += 3) a.rect(x + i, y + 8, 1, 2, '#16161e');
  a.rect(x + 3, y + 12, 2, 3, '#000'); a.rect(x + 27, y + 12, 2, 3, '#000');
}

function drawStatue(a, cx, cy) {
  const x = cx * 16, y = cy * 16;
  a.box(x + 3, y + 9, 10, 6, '#c9c9d4', '#5a5a66');
  a.box(x + 5, y - 6, 6, 16, '#e0e0ea', '#5a5a66');
  a.box(x + 5, y - 10, 6, 5, '#e0e0ea', '#5a5a66');
  a.rect(x + 3, y - 2, 3, 2, '#e0e0ea'); a.rect(x + 10, y - 3, 3, 2, '#e0e0ea');
}

// ---------- Ilha ----------

function drawSea(a, W) {
  a.rect(0, 0, W, 96, '#2f8fe0');
  for (let y = 2; y < 96; y += 6) for (let x = (y % 12 ? 0 : 5); x < W; x += 11) a.rect(x, y, 4, 1, '#7cc8ff');
}

// Areia: linhas 1..4 inteiras, com borda irregular e espuma.
function drawIsland(a, W) {
  for (let x = 0; x < W; x++) {
    const top = 14 + ((x * 7) % 5 === 0 ? 1 : 0) + Math.round(Math.sin(x / 9) * 2);
    const bottom = 82 + Math.round(Math.sin(x / 7 + 1) * 2) - ((x * 5) % 7 === 0 ? 1 : 0);
    a.rect(x, top - 2, 1, 2, '#e8f8ff');           // espuma
    a.rect(x, top, 1, bottom - top, '#f2d79a');
    a.rect(x, bottom - 3, 1, 3, '#d9b874');
    a.rect(x, bottom, 1, 2, '#e8f8ff');
  }
  for (let i = 0; i < W / 3; i++) a.px((i * 29) % W, 20 + (i * 17) % 58, '#d9b874');
  for (let i = 0; i < W / 40; i++) {             // grama
    const gx = 20 + i * 40 + (i % 3) * 5, gy = 40 + (i % 2) * 20;
    a.rect(gx, gy, 9, 4, '#6fbf4a'); a.rect(gx + 2, gy - 2, 5, 2, '#8fd85a'); a.px(gx + 1, gy - 1, '#8fd85a');
  }
}

function drawPalm(a, cx, cy) {
  const x = cx * 16, y = cy * 16;
  a.rect(x + 3, y + 13, 10, 3, '#00000030');
  for (let i = 0; i < 18; i++) {
    const tx = x + 6 + Math.round(Math.sin(i / 6) * 2);
    a.rect(tx, y + 14 - i, 4, 1, i % 3 === 0 ? '#7a4a22' : '#a0683a');
  }
  const top = y - 5;
  const fronds = [[-9, 2], [-6, -2], [0, -4], [6, -2], [9, 2], [-4, 4], [4, 4]];
  for (const [dx, dy] of fronds) {
    a.rect(x + 8 + Math.min(0, dx), top + dy, Math.abs(dx) + 2, 3, '#2f9a3a');
    a.rect(x + 8 + Math.min(0, dx), top + dy, Math.abs(dx) + 2, 1, '#5fd06a');
    a.rect(x + 8 + dx - 1, top + dy + 2, 3, 2, '#2f9a3a');
  }
  a.rect(x + 6, top, 4, 3, '#1f6a28');
  a.rect(x + 6, top + 2, 2, 2, '#7a4a22'); a.rect(x + 9, top + 3, 2, 2, '#7a4a22'); // cocos
}

// Rede de dormir entre duas palmeiras: palmeira em cx e em cx+3.
function drawHammock(a, cx, cy, colors) {
  const x = cx * 16 + 10, y = cy * 16, w = 3 * 16 - 4;
  for (let i = 0; i <= w; i++) {
    const sag = Math.round(Math.sin((i / w) * Math.PI) * 6);
    if (i < 4 || i > w - 4) { a.px(x + i, y + 2 + sag, '#e8d8b0'); continue; }
    a.px(x + i, y + 1 + sag, K);
    for (let j = 0; j < 5; j++) a.px(x + i, y + 2 + sag + j, colors[Math.floor(i / 4) % colors.length]);
    a.px(x + i, y + 7 + sag, K);
  }
}

function drawCampfire(a, cx, cy) {
  const x = cx * 16, y = cy * 16;
  for (let i = 0; i < 6; i++) a.box(x + 1 + i * 2 + (i % 2), y + 10 + (i % 2), 4, 4, '#8a8a96', '#3a3a44');
  a.rect(x + 3, y + 9, 10, 3, '#6b3a1c');
  a.rect(x + 4, y + 3, 8, 7, '#ff7a1a');
  a.rect(x + 5, y + 1, 6, 6, '#ffb43a');
  a.rect(x + 7, y - 1, 2, 5, '#ffe680');
}

function drawUmbrella(a, cx, cy) {
  const x = cx * 16, y = cy * 16;
  a.box(x + 5, y + 6, 22, 8, '#ff6b9a', '#9a2a50');      // toalha
  for (let i = 7; i < 26; i += 4) a.rect(x + i, y + 7, 2, 6, '#ffffff');
  a.rect(x + 7, y - 6, 1, 18, '#ddd');
  a.rect(x - 1, y - 9, 17, 4, '#ff5252'); a.rect(x + 1, y - 11, 13, 2, '#ff5252');
  for (let i = 1; i < 16; i += 6) a.rect(x + i, y - 10, 3, 5, '#ffffff');
}

function drawRock(a, cx, cy) {
  const x = cx * 16, y = cy * 16;
  a.box(x + 2, y + 5, 12, 10, '#9a9aa6', '#3a3a44');
  a.rect(x + 4, y + 6, 5, 3, '#c4c4ce');
}

function drawShells(a, x, y) {
  a.rect(x, y, 3, 2, '#ffb0c8'); a.px(x + 1, y - 1, '#ffb0c8');
  a.rect(x + 9, y + 5, 1, 3, '#ff8a3a'); a.rect(x + 8, y + 6, 3, 1, '#ff8a3a');
}

// ---------- Cenas por tier ----------
// blocked: células onde os heróis não andam. beds: onde podem deitar.

function houseScene(def) {
  const W = def.cols * 16;
  const a = pixelCanvas(W, HOUSE_ROWS * 16);
  const blocked = new Set();
  const block = (x, y, w = 1, h = 1) => { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) blocked.add(`${x + i},${y + j}`); };
  const indoor = def.tier < 6;
  if (indoor) for (let x = 0; x < def.cols; x++) block(x, 0, 1, 2);
  const bed = (x, y, colors) => { drawBed(a, x, y, colors); block(x, y, 2); };
  const plant = (x, y) => { drawPlant(a, x, y); block(x, y); };

  switch (def.tier) {
    case 1: { // Quarto Comunitário (como a referência)
      wallStripes(a, W, { base: '#f6f2c4', stripe: '#d4e88f', trim: '#c9b87a', board: '#8a5126' });
      floorPlanks(a, W, { base: '#d9843f', light: '#e0904a', dark: '#b86a2c', seam: '#a8592a' });
      floorShade(a, W);
      decoWindow(a, 10); decoPainting(a, 30); decoPainting(a, 48, 6, 22, 13, 'mar'); decoWindow(a, 76);
      drawRug(a, 2, 3, 3, 2);
      bed(0, 2); bed(0, 4);
      break;
    }
    case 2: { // Estúdio
      wallStripes(a, W, { base: '#e2ecf8', stripe: '#bcd0ec', trim: '#8aa0c0', board: '#4a5a78' });
      floorPlanks(a, W, { base: '#e2b47a', light: '#ecc28a', dark: '#c4955a', seam: '#b08048' });
      floorShade(a, W);
      decoWindow(a, 12); decoPainting(a, 36, 7, 14, 11, 'mar'); decoWindow(a, 60); decoClock(a, 86); decoPainting(a, 104, 6, 20, 12); decoWindow(a, 136);
      drawRug(a, 3, 3, 4, 2, { fill: '#7aa8ff', light: '#a8c8ff', dark: '#4a78d0' });
      bed(0, 2, { blanket: '#6aa8ff', blanketLight: '#9ac4ff', blanketDark: '#3f78d0' });
      bed(0, 4, { blanket: '#6aa8ff', blanketLight: '#9ac4ff', blanketDark: '#3f78d0' });
      bed(8, 4, { blanket: '#ffb04a', blanketLight: '#ffd08a', blanketDark: '#d08020' });
      drawDesk(a, 6, 2); block(6, 2, 2);
      plant(9, 2); plant(3, 2);
      break;
    }
    case 3: { // Apartamento
      wallWainscot(a, W, { base: '#f0e2c6', dot: '#d8c49e', panel: '#b98b5a', panelLine: '#8a6238', trim: '#a07a50', board: '#5a3a20' });
      floorChecker(a, W, { c1: '#ebe5d8', c2: '#cfc5b0', grout: '#b0a690' });
      floorShade(a, W);
      decoWindow(a, 20); decoWindow(a, 52); decoPainting(a, 96, 6, 22, 13, 'mar'); decoPainting(a, 126); decoWindow(a, 172); decoWindow(a, 204);
      drawRug(a, 5, 3, 4, 1, { fill: '#d86a5a', light: '#f09a8a', dark: '#a8423a' });
      const blue = { blanket: '#5ab0a0', blanketLight: '#8ad8c8', blanketDark: '#2f8070' };
      bed(0, 2, blue); bed(0, 4, blue); bed(13, 2, blue); bed(13, 4, blue);
      drawTv(a, 6, 2); block(6, 2, 2);
      drawSofa(a, 5, 4, 4); block(5, 4, 4);
      drawBookshelf(a, 10, 2); block(10, 2);
      drawLamp(a, 9, 2); block(9, 2);
      plant(4, 2); plant(11, 5);
      break;
    }
    case 4: { // Cobertura
      wallGlass(a, W);
      floorPlanks(a, W, { base: '#5a4434', light: '#634b3a', dark: '#46342a', seam: '#3a2a20' });
      floorShade(a, W);
      drawRug(a, 6, 3, 4, 2, { fill: '#e8e8f0', light: '#ffffff', dark: '#a8a8b8' });
      const dark = { frame: '#2a2a34', frameDark: '#16161e', blanket: '#e8e8f0', blanketLight: '#ffffff', blanketDark: '#b0b0c0', pillow: '#d0d8ff' };
      bed(0, 2, dark); bed(0, 4, dark); bed(18, 2, dark); bed(18, 4, dark); bed(15, 5, dark);
      drawBar(a, 3, 2, 3); block(3, 2, 3);
      drawSofa(a, 6, 5, 4, { fill: '#3a3a4a', light: '#5a5a6e', dark: '#26262e' }); block(6, 5, 4);
      drawPool(a, 11, 3, 3, 2); block(11, 3, 3, 2);
      drawLamp(a, 10, 2); block(10, 2);
      plant(7, 2); plant(16, 2); plant(14, 2);
      break;
    }
    case 5: { // Mansão
      wallDamask(a, W, { base: '#8a1f2a', motif: '#e0b04a', trim: '#e0b04a', board: '#4a1018' });
      floorMarble(a, W, { c1: '#f2eee6', c2: '#e2dcd0', vein: '#c8c0b4', grout: '#bdb4a6' });
      floorShade(a, W);
      for (let x = 2; x < 23; x++) { a.rect(x * 16, 51, 16, 10, '#b0202e'); a.rect(x * 16, 51, 16, 1, '#e0b04a'); a.rect(x * 16, 60, 16, 1, '#e0b04a'); }
      decoGoldFrame(a, 40); decoGoldFrame(a, 90); decoChandelier(a, 128); decoGoldFrame(a, 150, 6, 18, 14);
      decoFireplace(a, 186);
      decoGoldFrame(a, 230, 6, 18, 14); decoChandelier(a, 262); decoGoldFrame(a, 300); decoGoldFrame(a, 350);
      const royal = { frame: '#e0b04a', frameDark: '#7a5a10', blanket: '#7a3ab0', blanketLight: '#a868d8', blanketDark: '#4a1a78', pillow: '#fff4d8' };
      bed(0, 2, royal); bed(0, 4, royal); bed(23, 2, royal); bed(23, 4, royal); bed(6, 4, royal); bed(17, 4, royal);
      drawStatue(a, 10, 2); block(10, 2); drawStatue(a, 14, 2); block(14, 2);
      drawPiano(a, 20, 2); block(20, 2, 2);
      plant(3, 2); plant(9, 5); plant(15, 5);
      drawSofa(a, 11, 5, 3, { fill: '#b0202e', light: '#d84a52', dark: '#7a1018' }); block(11, 5, 3);
      break;
    }
    default: { // Ilha: redes de dormir entre palmeiras
      drawSea(a, W);
      drawIsland(a, W);
      for (let x = 0; x < def.cols; x++) { block(x, 0); block(x, 5); }
      const hammockColors = [['#ff5252', '#ffffff'], ['#3fb6ff', '#ffe680'], ['#5ad06a', '#ffffff'], ['#ff9f43', '#7a3ab0']];
      let n = 0;
      for (let x = 1; x + 3 < def.cols; x += 5) {
        const y = n % 2 ? 3 : 1;
        drawPalm(a, x, y); drawPalm(a, x + 3, y);
        drawHammock(a, x, y, hammockColors[n % hammockColors.length]);
        block(x, y); block(x + 3, y); block(x + 1, y, 2);
        n++;
      }
      drawCampfire(a, 13, 2); block(13, 2);
      drawUmbrella(a, 23, 2); block(23, 2);
      drawRock(a, 4, 4); block(4, 4); drawRock(a, 20, 4); block(20, 4); drawRock(a, 28, 2); block(28, 2);
      for (let i = 0; i < 6; i++) drawShells(a, 30 + i * 75, 70 - (i % 2) * 30);
      break;
    }
  }
  if (indoor) {
    a.rect(0, 0, 1, 96, '#00000050');
    a.rect(W - 1, 0, 1, 96, '#00000050');
  }
  // Células livres conectadas (onde os heróis andam).
  const free = [];
  for (let y = 0; y < HOUSE_ROWS; y++) for (let x = 0; x < def.cols; x++) if (!blocked.has(`${x},${y}`)) free.push({ x, y });
  return { bg: a.c, blocked, free, cols: def.cols };
}

const houseScenes = {};
function getHouseScene(def) {
  if (!houseScenes[def.tier]) houseScenes[def.tier] = houseScene(def);
  return houseScenes[def.tier];
}

// ---------- Heróis andando ----------

const houseActors = new Map(); // id do herói -> { x, y, path, wait, facingLeft, sleeping }
let houseActorsTier = 0;
let houseLastTime = 0;

function housePath(scene, from, to) {
  const key = (p) => `${p.x},${p.y}`;
  const prev = new Map([[key(from), null]]);
  const queue = [from];
  while (queue.length) {
    const p = queue.shift();
    if (p.x === to.x && p.y === to.y) {
      const path = [];
      for (let q = p; q && key(q) !== key(from); q = prev.get(key(q))) path.unshift(q);
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: p.x + dx, y: p.y + dy };
      if (n.x < 0 || n.y < 0 || n.x >= scene.cols || n.y >= HOUSE_ROWS) continue;
      if (scene.blocked.has(key(n)) || prev.has(key(n))) continue;
      prev.set(key(n), p);
      queue.push(n);
    }
  }
  return null;
}

function randomFreeCell(scene) {
  return scene.free[Math.floor(Math.random() * scene.free.length)];
}

function updateHouseActors(scene, heroes, dt) {
  const ids = new Set(heroes.map((h) => h.id));
  for (const id of houseActors.keys()) if (!ids.has(id)) houseActors.delete(id);
  for (const h of heroes) {
    let actor = houseActors.get(h.id);
    if (!actor) {
      const c = randomFreeCell(scene);
      actor = { x: c.x, y: c.y, path: [], wait: Math.random() * 3, facingLeft: Math.random() < 0.5, sleeping: Math.random() < 0.5 };
      houseActors.set(h.id, actor);
    }
    if (actor.path.length) {
      const next = actor.path[0];
      const dx = next.x - actor.x, dy = next.y - actor.y;
      const dist = Math.hypot(dx, dy);
      const step = HOUSE_WALK_SPEED * dt;
      actor.dir = Math.abs(dx) >= Math.abs(dy) ? 'side' : dy > 0 ? 'front' : 'back';
      if (dx) actor.facingLeft = dx < 0;
      if (dist <= step) {
        actor.x = next.x; actor.y = next.y;
        actor.path.shift();
        if (!actor.path.length) { actor.wait = 2 + Math.random() * 5; actor.sleeping = Math.random() < 0.6; }
      } else {
        actor.x += (dx / dist) * step;
        actor.y += (dy / dist) * step;
      }
      actor.walkTime = (actor.walkTime || 0) + dt;
    } else {
      actor.wait -= dt;
      if (actor.wait <= 0) {
        const from = { x: Math.round(actor.x), y: Math.round(actor.y) };
        const path = housePath(scene, from, randomFreeCell(scene));
        actor.path = path || [];
        actor.sleeping = false;
        if (!actor.path.length) actor.wait = 1 + Math.random() * 2;
      }
    }
  }
}

function houseCellSize(cols) {
  const wrap = $('house-scene-wrap');
  const width = Math.max(200, wrap.clientWidth - 8);
  return Math.max(32, Math.min(64, Math.floor(width / cols)));
}

function drawHouseScene() {
  if (!game.house.owned) return;
  const def = game.house.current;
  const scene = getHouseScene(def);
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, houseLastTime ? now - houseLastTime : 0);
  houseLastTime = now;
  if (houseActorsTier !== def.tier) { houseActors.clear(); houseActorsTier = def.tier; }
  const heroes = game.houseHeroes;
  updateHouseActors(scene, heroes, dt);

  const cell = houseCellSize(def.cols);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const canvas = $('house-scene');
  const W = def.cols * cell, H = HOUSE_ROWS * cell;
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(scene.bg, 0, 0, W, H);

  // De cima para baixo, para quem está na frente ficar por cima.
  const list = heroes.map((h) => ({ h, a: houseActors.get(h.id) })).filter((e) => e.a).sort((p, q) => p.a.y - q.a.y);
  for (const { h, a } of list) {
    const cx = (a.x + 0.5) * cell;
    const cy = (a.y + 0.5) * cell;
    const walking = a.path.length > 0;
    const dir = a.dir || 'front';
    const frame = walking ? Math.floor((a.walkTime || 0) * HOUSE_WALK_SPEED * 4) % 4 : -1;
    const bob = frame % 2 === 1 ? cell / 16 : 0; // sobe 1 pixel do sprite no meio do passo
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + cell * 0.4, cell * 0.3, cell * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    // Aura da raridade, mais leve que no mapa.
    const color = rarityColor(h.rarity);
    const aura = ctx.createRadialGradient(cx, cy - bob, cell * 0.1, cx, cy - bob, cell * 0.55);
    aura.addColorStop(0, `${color}00`);
    aura.addColorStop(0.6, `${color}70`);
    aura.addColorStop(1, `${color}00`);
    ctx.fillStyle = aura;
    ctx.fillRect(cx - cell * 0.6, cy - bob - cell * 0.6, cell * 1.2, cell * 1.2);
    ctx.save();
    ctx.translate(cx, cy - bob);
    if (dir === 'side' && a.facingLeft) ctx.scale(-1, 1);
    ctx.drawImage(heroSprite(h, dir, frame), -cell / 2, -cell / 2, cell, cell);
    ctx.restore();
    // Barra de energia em cima do herói (vermelha abaixo de 20%).
    const ratio = Math.max(0, Math.min(1, h.energy / heroMaxEnergy(h)));
    const bw = cell * 0.7, bh = Math.max(4, Math.round(cell * 0.1));
    const bx = cx - bw / 2, by = cy - bob - cell * 0.62;
    ctx.fillStyle = '#111';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = '#555a66';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = ratio < HOUSE_LOW_ENERGY ? '#e53935' : '#43c94e';
    ctx.fillRect(bx, by, bw * ratio, bh);
    if (!walking && a.sleeping) {
      const t = now * 1.5 + h.id;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 3;
      ctx.font = `bold ${Math.round(cell * 0.24)}px system-ui, sans-serif`;
      ctx.textAlign = 'left';
      const zy = by - 2 - (t % 1) * cell * 0.15;
      ctx.strokeText('zZ', cx + cell * 0.25, zy);
      ctx.fillText('zZ', cx + cell * 0.25, zy);
    }
  }
}
