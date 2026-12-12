// Aba Casa, parte 2: a Ilha e as cenas de cada tier (fundo desenhado uma vez,
// células bloqueadas e camas). Usa as funções de desenho de house-art.js.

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
