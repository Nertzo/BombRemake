// Montagem dos heróis: quadros de caminhada, refinamento de luz/sombra,
// HERO_SPRITES, retratos e heroSprite()/heroWalkPose()/heroPortrait().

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
