// Aba Casa (0.9.8a), parte 1: pixel art das casas (paredes, pisos, decoração
// e móveis). As cenas de cada tier ficam em house-scenes.js; os heróis andando e a aba, em house-ui.js.
//
// Cada cena tem HOUSE_ROWS (6) linhas e `cols` colunas (6, 10, 15, 20, 25, 30).
// Nas casas, as 2 primeiras linhas são a parede; o resto é o chão. A Ilha é
// areia no meio do mar. O fundo é desenhado uma vez, em 16 px por célula, e
// ampliado sem suavização; os heróis são desenhados por cima a cada quadro.
// Usa `game`, `$`, `heroSprite`, `rarityColor`, `heroMaxEnergy` dos outros scripts.

const HOUSE_CELL = 16;          // pixels por célula no fundo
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
