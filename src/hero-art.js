// Heróis em pixel art 32x32 (0.9.8b), com animação de caminhada.
//
// Cada herói é montado por código em camadas (corpo, roupa, cabeça, chapéu)
// usando "materiais" (uma cor base). Depois de montado, cada pixel recebe a
// iluminação de cima/esquerda (borda de cima e da esquerda mais clara, de
// baixo e da direita mais escura) e o contorno escuro na cor do material.
//
// Direções: 'front' (andando para baixo), 'back' (para cima) e 'side'
// (para a direita; para a esquerda o sprite é espelhado).
// Quadros: -1 = parado; 0..3 = caminhada (passo, meio, passo, meio).
//
// heroSprite(hero, dir, frame) -> canvas 32x32
// heroPortrait(hero, cls)      -> <img> de frente, parado (cartões e menus)

const HA_SIZE = 32;

// ---------- Cores ----------

function haHexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}

function haHslToHex(h, s, l) {
  const f = (n) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(Math.max(0, Math.min(1, c)) * 255).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

// Luz quente (puxa para o amarelo) e sombra fria (puxa para o azul/roxo).
function haShift(hex, dl, dh, ds = 0) {
  const [h, s, l] = haHexToHsl(hex);
  let nh = h;
  if (dh) {
    const target = dh > 0 ? 0.14 : 0.7;
    let diff = target - h;
    if (diff > 0.5) diff -= 1;
    if (diff < -0.5) diff += 1;
    nh = (h + diff * Math.abs(dh) + 1) % 1;
  }
  return haHslToHex(nh, Math.max(0, Math.min(1, s + ds)), Math.max(0, Math.min(1, l + dl)));
}

// Material: cor base + luz + sombra + contorno.
// flat: sem iluminação (olhos, boca, brilhos, detalhes pequenos).
function haMat(base, opts = {}) {
  return {
    base,
    light: opts.light || haShift(base, 0.11, 0.12, 0.04),
    dark: opts.dark || haShift(base, -0.15, -0.12, 0.02),
    line: opts.line || haShift(base, -0.56, -0.35, -0.25),
    flat: !!opts.flat,
  };
}

const HA_EYE = haMat('#17131f', { flat: true, line: '#0d0a12' });
const HA_WHITE = haMat('#ffffff', { flat: true, line: '#1b1b24' });
const HA_BLUSH = haMat('#f59a9a', { flat: true });
const HA_MOUTH = haMat('#7a2e2e', { flat: true, line: '#2a0e0e' });
const HA_OUTLINE = haMat('#1b1b24', { flat: true, line: '#0b0b10' });

// ---------- Tela de pixels ----------

class HaPix {
  constructor() {
    this.m = new Array(HA_SIZE * HA_SIZE).fill(null);
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= HA_SIZE || y >= HA_SIZE) return null;
    return this.m[y * HA_SIZE + x];
  }
  px(x, y, mat) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= HA_SIZE || y >= HA_SIZE) return;
    this.m[y * HA_SIZE + x] = mat;
  }
  rect(x, y, w, h, mat) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, mat);
  }
  // Elipse pelos centros dos pixels (cx = 16 fica entre os pixels 15 e 16).
  ell(cx, cy, rx, ry, mat, test = null) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1 && (!test || test(x, y))) this.px(x, y, mat);
      }
    }
  }
  tri(ax, ay, bx, by, cx, cy, mat) {
    const minX = Math.floor(Math.min(ax, bx, cx)), maxX = Math.ceil(Math.max(ax, bx, cx));
    const minY = Math.floor(Math.min(ay, by, cy)), maxY = Math.ceil(Math.max(ay, by, cy));
    const sign = (px, py, x1, y1, x2, y2) => (px - x2) * (y1 - y2) - (x1 - x2) * (py - y2);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5, py = y + 0.5;
        const d1 = sign(px, py, ax, ay, bx, by), d2 = sign(px, py, bx, by, cx, cy), d3 = sign(px, py, cx, cy, ax, ay);
        const neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
        if (!(neg && pos)) this.px(x, y, mat);
      }
    }
  }
  // Troca um material por outro dentro de um teste (ex.: só a metade de baixo).
  recolor(from, to, test) {
    for (let y = 0; y < HA_SIZE; y++) for (let x = 0; x < HA_SIZE; x++) {
      if (this.get(x, y) === from && test(x, y)) this.m[y * HA_SIZE + x] = to;
    }
  }
  clear(x, y) { this.px(x, y, null); }

  // Pinta no canvas com luz e contorno.
  render() {
    const c = document.createElement('canvas');
    c.width = HA_SIZE;
    c.height = HA_SIZE;
    const g = c.getContext('2d');
    const img = g.createImageData(HA_SIZE, HA_SIZE);
    const put = (x, y, hex) => {
      const n = parseInt(hex.slice(1, 7), 16);
      const i = (y * HA_SIZE + x) * 4;
      img.data[i] = n >> 16; img.data[i + 1] = (n >> 8) & 255; img.data[i + 2] = n & 255; img.data[i + 3] = 255;
    };
    for (let y = 0; y < HA_SIZE; y++) {
      for (let x = 0; x < HA_SIZE; x++) {
        const m = this.get(x, y);
        if (m) {
          if (m.flat) { put(x, y, m.base); continue; }
          const up = this.get(x, y - 1) !== m, left = this.get(x - 1, y) !== m;
          const down = this.get(x, y + 1) !== m, right = this.get(x + 1, y) !== m;
          if (down || right) put(x, y, (up && !down) ? m.light : m.dark);
          else if (up || left) put(x, y, m.light);
          else put(x, y, m.base);
          continue;
        }
        // Contorno: pixel vazio colado num pixel pintado.
        const n = this.get(x, y + 1) || this.get(x, y - 1) || this.get(x - 1, y) || this.get(x + 1, y);
        if (n) put(x, y, n.line);
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }
}

// ---------- Poses ----------
// bob: corpo e cabeça sobem 1 px no meio do passo.
// lift (frente/costas): qual pé está levantado. stride (lado): pés afastados.
// swing: balanço dos braços.

function haPose(dir, frame) {
  if (frame < 0) return { bob: 0, liftL: 0, liftR: 0, stride: 0, swing: 0 };
  const mid = frame % 2 === 1;
  if (dir === 'side') return { bob: mid ? -1 : 0, liftL: 0, liftR: 0, stride: mid ? 0 : (frame === 0 ? 2 : -2), swing: mid ? 0 : (frame === 0 ? -2 : 2) };
  return { bob: mid ? -1 : 0, liftL: frame === 0 ? 2 : 0, liftR: frame === 2 ? 2 : 0, stride: 0, swing: mid ? 0 : (frame === 0 ? 1 : -1) };
}

// ---------- Corpo comum ----------
// C: materiais do herói (skin, top, sleeve, hand, pants, shoe, belt) e ganchos.

function haLegs(p, C, dir, pose) {
  const top = 24 + pose.bob;
  if (dir === 'side') {
    // Perna de trás (mais escura) e da frente; o pé aponta para a direita.
    const back = C.pantsBack || C.pants;
    const legs = [[14 - pose.stride, back, C.shoeBack || C.shoe], [15 + pose.stride, C.pants, C.shoe]];
    for (const [x, pm, sm] of legs) {
      p.rect(x, top, 3, 28 - top, pm);
      p.rect(x, 28, 4, 2, sm);
    }
    return;
  }
  const legs = [[12, pose.liftL, 11], [17, pose.liftR, 17]];
  for (const [x, lift, sx] of legs) {
    p.rect(x, top, 3, 28 - top - lift, C.pants);
    p.rect(sx, 28 - lift, 4, 2, C.shoe);
  }
}

function haTorso(p, C, dir, pose) {
  const y = 18 + pose.bob;
  if (dir === 'side') {
    p.rect(12, y, 8, 6, C.top);
    if (C.belt) p.rect(12, y + 5, 8, 1, C.belt);
    return;
  }
  p.rect(11, y, 10, 6, C.top);
  p.rect(10, y + 1, 1, 4, C.top);
  p.rect(21, y + 1, 1, 4, C.top);
  if (C.belt) p.rect(11, y + 5, 10, 1, C.belt);
}

function haArms(p, C, dir, pose, which) {
  const y = 19 + pose.bob;
  const sleeve = C.sleeve || C.top;
  const hand = C.hand || C.skin;
  if (dir === 'side') {
    // which = 'back' (atrás do corpo) ou 'front'.
    const s = which === 'back' ? -pose.swing : pose.swing;
    const x = which === 'back' ? 13 : 15;
    const m = which === 'back' ? (C.sleeveBack || sleeve) : sleeve;
    p.rect(x + Math.sign(s), y, 2, 3, m);
    p.rect(x + s, y + 3, 2, 2, hand);
    return;
  }
  const dyL = pose.swing > 0 ? -1 : 0, dyR = pose.swing < 0 ? -1 : 0;
  p.rect(8, y + dyL, 2, 4, sleeve);
  p.rect(8, y + 4 + dyL, 2, 2, hand);
  p.rect(22, y + dyR, 2, 4, sleeve);
  p.rect(22, y + 4 + dyR, 2, 2, hand);
}

// Cabeça comum (humana): oval de pele.
function haHeadShape(p, mat, by, rx = 8.5, ry = 7.6) {
  p.ell(16, 10.5 + by, rx, ry, mat);
}

function haFaceFront(p, by, { eyeY = 11, eyeH = 3, eye = HA_EYE, blush = true, mouth = true, mouthY = 15 } = {}) {
  const y = eyeY + by;
  p.rect(12, y, 2, eyeH, eye);
  p.rect(18, y, 2, eyeH, eye);
  if (eye === HA_EYE) { p.px(12, y, HA_WHITE); p.px(18, y, HA_WHITE); }
  if (blush) { p.rect(10, y + eyeH, 2, 1, HA_BLUSH); p.rect(20, y + eyeH, 2, 1, HA_BLUSH); }
  if (mouth) p.rect(15, mouthY + by, 2, 1, HA_MOUTH);
}

function haFaceSide(p, by, { eyeY = 11, eyeH = 3, eye = HA_EYE, blush = true, mouth = true, mouthY = 15 } = {}) {
  const y = eyeY + by;
  p.rect(20, y, 2, eyeH, eye);
  if (eye === HA_EYE) p.px(20, y, HA_WHITE);
  if (blush) p.rect(19, y + eyeH, 2, 1, HA_BLUSH);
  if (mouth) p.px(22, mouthY + by, HA_MOUTH);
}

// Monta um herói: capa (atrás), braço de trás, pernas, tronco, braço da
// frente, cabeça e extras. Nas costas, a capa fica por cima do corpo.
function haBuild(C, dir, frame) {
  const p = new HaPix();
  const pose = haPose(dir, frame);
  const by = pose.bob;
  if (C.behind) C.behind(p, dir, pose);           // capa, cauda (atrás)
  if (dir === 'side') haArms(p, C, dir, pose, 'back');
  haLegs(p, C, dir, pose);
  haTorso(p, C, dir, pose);
  if (C.torso) C.torso(p, dir, pose);              // detalhes da roupa
  if (dir === 'side') haArms(p, C, dir, pose, 'front');
  else haArms(p, C, dir, pose);
  if (dir === 'back' && C.backCover) C.backCover(p, dir, pose); // capa por cima nas costas
  C.head(p, dir, by, pose);
  if (C.front) C.front(p, dir, pose);              // itens na frente (espada, brilho)
  return p.render();
}

// Capa: atrás nos lados (frente/lado) e cobrindo as costas.
function haCape(mat, inner = mat) {
  return {
    behind(p, dir, pose) {
      const y = 18 + pose.bob;
      if (dir === 'front') { p.rect(9, y, 14, 9, inner); p.rect(8, y + 2, 16, 6, inner); }
      if (dir === 'side') {
        const flap = pose.stride !== 0 ? 1 : 0;
        p.rect(8 - flap, y + 1, 6, 9, mat);
        p.rect(7 - flap, y + 4, 2, 5, mat);
      }
    },
    backCover(p, dir, pose) {
      const y = 18 + pose.bob;
      p.rect(10, y, 12, 9, mat);
      p.rect(9, y + 2, 14, 7, mat);
    },
  };
}

// ---------- Heróis ----------

const HA_SKIN = haMat('#f6c79e');
const HA_SKIN_DARK = haMat('#d9a074');

const HERO_ART = {
  Ninja() {
    const suit = haMat('#2f45b0'), band = haMat('#f2b632'), red = haMat('#d83030'), shoe = haMat('#1d2350');
    return {
      skin: HA_SKIN, top: suit, pants: suit, shoe, belt: red, hand: suit,
      behind(p, dir, pose) {
        if (dir === 'side') { const y = 8 + pose.bob; p.rect(5, y, 4, 2, band); p.rect(3, y + 1, 3, 2, band); }
      },
      head(p, dir, by) {
        haHeadShape(p, suit, by);
        if (dir === 'back') {
          p.rect(8, 7 + by, 17, 2, band);
          p.rect(14, 9 + by, 4, 3, band); p.rect(15, 12 + by, 2, 4, band); // nó e pontas
          return;
        }
        p.rect(8, 7 + by, 17, 2, band);
        if (dir === 'front') {
          p.rect(10, 10 + by, 12, 4, HA_SKIN);
          haFaceFront(p, by, { eyeY: 10, eyeH: 3, blush: false, mouth: false });
        } else {
          p.rect(16, 10 + by, 8, 4, HA_SKIN);
          haFaceSide(p, by, { eyeY: 10, eyeH: 3, blush: false, mouth: false });
        }
      },
    };
  },

  Cavaleiro() {
    const steel = haMat('#b9c3d3'), dark = haMat('#4a5266'), plume = haMat('#e0343a'), cape = haMat('#c22a30');
    return {
      ...haCape(cape),
      skin: steel, top: steel, pants: haMat('#8a93a6'), shoe: dark, belt: haMat('#c9a03a'), hand: steel,
      head(p, dir, by) {
        // Pluma
        if (dir === 'side') { p.rect(11, 0 + by, 6, 3, plume); p.rect(8, 1 + by, 4, 3, plume); }
        else { p.rect(14, 0 + by, 4, 4, plume); p.rect(13, 1 + by, 6, 2, plume); }
        haHeadShape(p, steel, by);
        if (dir === 'front') {
          p.rect(9, 11 + by, 14, 2, dark);                 // viseira
          p.rect(15, 5 + by, 2, 12, haMat('#dfe6f0'));      // crista
          for (const x of [12, 14, 17, 19]) p.px(x, 15 + by, dark);
        } else if (dir === 'side') {
          p.rect(17, 11 + by, 8, 2, dark);
          p.px(22, 15 + by, dark); p.px(20, 15 + by, dark);
        } else {
          p.rect(15, 4 + by, 2, 13, haMat('#dfe6f0'));
        }
      },
      torso(p, dir, pose) {
        if (dir === 'front') p.rect(15, 19 + pose.bob, 2, 4, cape);
      },
    };
  },

  Sapo() {
    const green = haMat('#5fbf4a'), belly = haMat('#f2eab8'), shoe = haMat('#3f8a32');
    return {
      skin: green, top: green, pants: green, shoe, hand: green,
      torso(p, dir, pose) {
        if (dir === 'front') p.rect(13, 19 + pose.bob, 6, 5, belly);
        if (dir === 'side') p.rect(17, 19 + pose.bob, 3, 5, belly);
      },
      head(p, dir, by) {
        p.ell(16, 11 + by, 9.5, 7, green);
        const eyeball = (cx) => { p.ell(cx, 5 + by, 3.2, 3, green); p.ell(cx, 5 + by, 2, 2, HA_WHITE); };
        if (dir === 'front') {
          eyeball(11); eyeball(21);
          p.rect(10, 4 + by, 2, 2, HA_EYE); p.rect(20, 4 + by, 2, 2, HA_EYE);
          p.rect(11, 14 + by, 10, 1, HA_MOUTH);
          p.px(10, 13 + by, HA_MOUTH); p.px(21, 13 + by, HA_MOUTH);
          p.rect(8, 13 + by, 2, 1, HA_BLUSH); p.rect(22, 13 + by, 2, 1, HA_BLUSH);
        } else if (dir === 'side') {
          eyeball(19);
          p.rect(19, 4 + by, 2, 2, HA_EYE);
          p.rect(19, 14 + by, 6, 1, HA_MOUTH);
          p.rect(18, 12 + by, 2, 1, HA_BLUSH);
        } else {
          p.ell(11, 5 + by, 3.2, 3, green); p.ell(21, 5 + by, 3.2, 3, green);
        }
      },
    };
  },

  Cowboy() {
    const hat = haMat('#9a5a2a'), band = haMat('#3a2010'), beard = haMat('#6b3a1c'), shirt = haMat('#e0c48a');
    const vest = haMat('#7a4320'), jeans = haMat('#3f63a8'), boot = haMat('#5a2e12'), scarf = haMat('#d0342c');
    return {
      skin: HA_SKIN, top: shirt, sleeve: shirt, pants: jeans, shoe: boot, belt: haMat('#3a2010'),
      torso(p, dir, pose) {
        const y = 18 + pose.bob;
        if (dir === 'front') { p.rect(11, y, 3, 5, vest); p.rect(18, y, 3, 5, vest); p.rect(13, y, 6, 2, scarf); p.px(15, y + 2, scarf); p.px(16, y + 2, scarf); }
        else if (dir === 'side') { p.rect(12, y, 4, 5, vest); p.rect(16, y, 4, 1, scarf); }
        else p.rect(11, y, 10, 5, vest);
      },
      head(p, dir, by) {
        haHeadShape(p, HA_SKIN, by);
        if (dir === 'front') {
          p.ell(16, 14.5 + by, 6.5, 3.6, beard, (x, y) => y >= 13 + by);
          haFaceFront(p, by, { eyeY: 10, blush: false, mouth: false });
          p.rect(15, 15 + by, 2, 1, HA_SKIN_DARK);
        } else if (dir === 'side') {
          p.ell(12, 10 + by, 4.6, 6.4, beard, (x, y) => y >= 8 + by);
          p.ell(18, 14.5 + by, 6, 3.6, beard, (x, y) => y >= 13 + by && x >= 14);
          haFaceSide(p, by, { eyeY: 10, blush: false, mouth: false });
        } else {
          p.ell(16, 11.5 + by, 8.5, 6.5, beard);
        }
        // Chapéu
        p.rect(4, 6 + by, 24, 2, hat);
        p.rect(3, 5 + by, 2, 1, hat); p.rect(27, 5 + by, 2, 1, hat);
        p.ell(16, 4.5 + by, 6, 3.5, hat, (x, y) => y < 6 + by);
        p.rect(10, 4 + by, 12, 2, hat);
        p.rect(10, 5 + by, 12, 1, band);
      },
    };
  },

  Bruxa() {
    const hat = haMat('#7a3ab8'), hair = haMat('#f2cf4a'), dress = haMat('#8a3fc0'), shoe = haMat('#2a1a3a'), band = haMat('#f2b632');
    return {
      skin: HA_SKIN, top: dress, pants: dress, shoe,
      behind(p, dir, pose) {
        const by = pose.bob;
        if (dir !== 'side') p.rect(9, 12 + by, 14, 8, hair);
      },
      torso(p, dir, pose) {
        const y = 22 + pose.bob;
        if (dir === 'side') p.rect(11, y, 10, 4, dress);
        else { p.rect(10, y, 12, 4, dress); p.rect(9, y + 2, 14, 2, dress); }
      },
      head(p, dir, by) {
        haHeadShape(p, HA_SKIN, by);
        if (dir === 'back') p.ell(16, 11 + by, 8.6, 7.4, hair);
        else if (dir === 'front') {
          p.rect(8, 7 + by, 16, 3, hair); p.rect(8, 7 + by, 2, 10, hair); p.rect(22, 7 + by, 2, 10, hair);
          haFaceFront(p, by, { eyeY: 11 });
        } else {
          p.ell(12, 11 + by, 5, 7, hair); p.rect(14, 7 + by, 9, 2, hair); p.rect(9, 14 + by, 6, 5, hair);
          haFaceSide(p, by, { eyeY: 11 });
        }
        // Chapéu pontudo, com a ponta caída para o lado
        p.rect(4, 6 + by, 24, 2, hat);
        p.tri(9, 6 + by, 23, 6 + by, 19, -2 + by, hat);
        p.tri(18, 0 + by, 21, -1 + by, 25, 3 + by, hat);
        p.rect(10, 5 + by, 12, 1, band);
      },
    };
  },

  'Gato Gordo'() {
    const fur = haMat('#ee8a2a'), white = haMat('#fff2e0'), stripe = haMat('#7a3a12', { flat: true }), pink = haMat('#f08aa0', { flat: true });
    return {
      skin: fur, top: fur, pants: fur, shoe: white, hand: white,
      behind(p, dir, pose) {
        const y = 20 + pose.bob;
        if (dir === 'side') { p.rect(5, y, 6, 2, fur); p.rect(4, y - 3, 2, 4, fur); p.px(4, y - 3, stripe); }
        if (dir === 'back') { p.rect(15, y + 4, 2, 4, fur); }
      },
      torso(p, dir, pose) {
        const y = 18 + pose.bob;
        // Barriga gorda
        if (dir === 'front') { p.ell(16, y + 3.5, 6.5, 4.5, fur); p.ell(16, y + 3.5, 4, 3.2, white); }
        else if (dir === 'side') { p.ell(16, y + 3.5, 5.5, 4.5, fur); p.ell(18, y + 3.5, 3, 3, white); }
        else { p.ell(16, y + 3.5, 6.5, 4.5, fur); p.px(13, y + 2, stripe); p.px(19, y + 2, stripe); p.rect(15, y + 1, 2, 1, stripe); }
      },
      head(p, dir, by) {
        if (dir === 'side') { p.tri(9, 6 + by, 13, 1 + by, 15, 6 + by, fur); }
        else { p.tri(7, 7 + by, 9, 1 + by, 13, 5 + by, fur); p.tri(19, 5 + by, 23, 1 + by, 25, 7 + by, fur); }
        p.ell(16, 11 + by, 9.5, 7.2, fur);
        if (dir === 'back') {
          for (const x of [11, 15, 16, 20]) p.rect(x, 6 + by, 1, 3, stripe);
          return;
        }
        if (dir === 'front') {
          p.px(9, 3 + by, pink); p.px(22, 3 + by, pink);
          p.ell(16, 14 + by, 6.5, 3.8, white);
          p.rect(15, 6 + by, 2, 3, stripe); p.rect(12, 7 + by, 1, 2, stripe); p.rect(19, 7 + by, 1, 2, stripe);
          p.rect(7, 12 + by, 2, 1, stripe); p.rect(23, 12 + by, 2, 1, stripe);
          haFaceFront(p, by, { eyeY: 10, eyeH: 2, blush: false, mouth: false });
          p.rect(15, 13 + by, 2, 1, pink);
          p.px(14, 15 + by, HA_MOUTH); p.px(17, 15 + by, HA_MOUTH); p.rect(15, 16 + by, 2, 1, HA_MOUTH);
        } else {
          p.ell(20, 14 + by, 5, 3.6, white);
          p.rect(11, 7 + by, 1, 3, stripe); p.rect(14, 6 + by, 1, 3, stripe);
          haFaceSide(p, by, { eyeY: 10, eyeH: 2, blush: false, mouth: false });
          p.px(24, 13 + by, pink); p.px(22, 15 + by, HA_MOUTH);
        }
      },
    };
  },

  Doge() {
    const fur = haMat('#e9963a'), cream = haMat('#fbe6c2'), red = haMat('#d83a3a'), nose = haMat('#2a1a14', { flat: true });
    return {
      skin: fur, top: fur, pants: fur, shoe: cream, hand: cream,
      behind(p, dir, pose) {
        const y = 18 + pose.bob;
        if (dir === 'side') { p.ell(9, y + 1, 3, 3, fur); p.ell(9, y + 1, 1.6, 1.6, cream); }
        if (dir === 'back') { p.ell(16, y + 6, 3, 2.6, fur); p.ell(16, y + 6, 1.5, 1.4, cream); }
      },
      torso(p, dir, pose) {
        const y = 18 + pose.bob;
        if (dir === 'front') { p.rect(13, y + 1, 6, 5, cream); p.rect(11, y, 10, 2, red); p.tri(14, y + 2, 18, y + 2, 16, y + 5, red); }
        else if (dir === 'side') { p.rect(17, y + 1, 3, 4, cream); p.rect(12, y, 8, 2, red); }
        else p.rect(11, y, 10, 2, red);
      },
      head(p, dir, by) {
        if (dir === 'side') { p.tri(10, 7 + by, 12, 0 + by, 16, 5 + by, fur); p.tri(12, 6 + by, 12.5, 3 + by, 14.5, 5.5 + by, cream); }
        else {
          p.tri(7, 7 + by, 9, 0 + by, 14, 4 + by, fur); p.tri(18, 4 + by, 23, 0 + by, 25, 7 + by, fur);
          if (dir === 'front') { p.tri(9, 5 + by, 9.5, 2.5 + by, 12, 4 + by, cream); p.tri(20, 4 + by, 22.5, 2.5 + by, 23, 5 + by, cream); }
        }
        p.ell(16, 11 + by, 9, 7.2, fur);
        if (dir === 'back') return;
        if (dir === 'front') {
          p.ell(16, 14.5 + by, 6, 3.6, cream);
          p.rect(9, 9 + by, 3, 1, cream); p.rect(20, 9 + by, 3, 1, cream); // sobrancelhas creme
          haFaceFront(p, by, { eyeY: 10, eyeH: 2, blush: false, mouth: false });
          p.rect(15, 13 + by, 2, 2, nose);
          p.px(14, 16 + by, HA_MOUTH); p.px(17, 16 + by, HA_MOUTH); p.rect(15, 16 + by, 2, 1, HA_MOUTH);
        } else {
          p.ell(21, 14 + by, 5, 3.4, cream);
          p.rect(19, 9 + by, 3, 1, cream);
          haFaceSide(p, by, { eyeY: 10, eyeH: 2, blush: false, mouth: false });
          p.rect(25, 12 + by, 2, 2, nose);
          p.rect(22, 16 + by, 3, 1, HA_MOUTH);
        }
      },
    };
  },

  'Sapo Pero'() {
    const green = haMat('#6aa84f'), lid = haMat('#4f8a3a'), lips = haMat('#b8504a'), shirt = haMat('#2f5fc0'), pants = haMat('#3a3a4a');
    return {
      skin: green, top: shirt, sleeve: shirt, hand: green, pants, shoe: haMat('#1d1d26'),
      head(p, dir, by) {
        p.ell(16, 11 + by, 9.5, 7.4, green);
        if (dir === 'back') return;
        // Olhos grandes com pálpebra pesada
        const eye = (cx) => {
          p.ell(cx, 9 + by, 3.4, 2.6, HA_WHITE);
          p.rect(cx - 3, 7 + by, 6, 2, lid);
          p.rect(cx - 1, 9 + by, 2, 2, HA_EYE);
        };
        if (dir === 'front') {
          eye(12); eye(20);
          p.rect(10, 15 + by, 12, 2, lips); p.rect(11, 16 + by, 10, 1, haMat('#8a3632', { flat: true }));
        } else {
          eye(20);
          p.rect(18, 15 + by, 8, 2, lips);
        }
      },
    };
  },

  Samurai() {
    const red = haMat('#c4282e'), black = haMat('#262630'), gold = haMat('#f2c230'), pants = haMat('#2a2a3a'), hilt = haMat('#4a3a2a');
    return {
      skin: HA_SKIN, top: red, sleeve: black, pants, shoe: black, belt: gold, hand: HA_SKIN,
      behind(p, dir, pose) {
        const y = 15 + pose.bob;
        if (dir === 'side') { p.rect(7, y, 2, 7, hilt); p.rect(6, y - 2, 4, 2, gold); }
        if (dir === 'front') { p.rect(22, y - 1, 2, 3, hilt); }
      },
      torso(p, dir, pose) {
        const y = 18 + pose.bob;
        if (dir === 'back') { p.rect(18, y - 3, 2, 9, hilt); return; }
        for (const dy of [1, 3]) p.rect(dir === 'side' ? 12 : 11, y + dy, dir === 'side' ? 8 : 10, 1, black);
      },
      head(p, dir, by) {
        haHeadShape(p, HA_SKIN, by);
        // Kabuto vermelho com o crescente dourado
        p.ell(16, 8 + by, 9.2, 5.6, red, (x, y) => y <= 9 + by);
        if (dir === 'back') { p.rect(7, 9 + by, 18, 7, red); for (const dy of [11, 13]) p.rect(7, dy + by, 18, 1, black); return; }
        if (dir === 'front') {
          p.rect(7, 9 + by, 3, 7, red); p.rect(22, 9 + by, 3, 7, red);
          p.tri(10, 3 + by, 7, -2 + by, 14, 3 + by, gold); p.tri(18, 3 + by, 25, -2 + by, 22, 3 + by, gold);
          p.rect(14, 3 + by, 4, 2, gold);
          haFaceFront(p, by, { eyeY: 11, blush: false, mouth: false });
          p.rect(11, 14 + by, 10, 3, black);                // menpo
        } else {
          p.rect(7, 9 + by, 8, 7, red);
          p.tri(15, 3 + by, 20, -2 + by, 19, 4 + by, gold);
          haFaceSide(p, by, { eyeY: 11, blush: false, mouth: false });
          p.rect(18, 14 + by, 7, 3, black);
        }
      },
    };
  },

  Kakatorto() {
    const hair = haMat('#ff5fa8'), gi = haMat('#f2892a'), pants = haMat('#2b3f8a'), belt = haMat('#1d1d26');
    return {
      skin: HA_SKIN, top: gi, sleeve: gi, pants, shoe: haMat('#3a2a1a'), belt,
      torso(p, dir, pose) {
        if (dir === 'front') p.tri(13, 18 + pose.bob, 19, 18 + pose.bob, 16, 21 + pose.bob, HA_SKIN);
      },
      head(p, dir, by) {
        haHeadShape(p, HA_SKIN, by);
        // Cabelo espetado
        const spikes = dir === 'side'
          ? [[6, 8, 4], [7, 4, 1], [11, 2, -1], [15, 2, 1], [19, 4, 3]]
          : [[6, 8, 2], [8, 3, 4], [12, 0, 6], [16, -1, 8], [20, 0, 10], [24, 3, 12], [26, 8, 14]];
        p.ell(16, 7.5 + by, 9, 5, hair, (x, y) => y <= 9 + by);
        for (const [x, y] of spikes) p.tri(x - 3, 8 + by, x + 3, 8 + by, x, y + by, hair);
        if (dir === 'back') { p.ell(16, 10 + by, 8.8, 7, hair); return; }
        if (dir === 'front') {
          p.rect(9, 8 + by, 2, 6, hair); p.rect(21, 8 + by, 2, 6, hair);
          p.tri(12, 8 + by, 16, 8 + by, 14, 11 + by, hair); p.tri(17, 8 + by, 21, 8 + by, 19, 11 + by, hair);
          haFaceFront(p, by, { eyeY: 11 });
        } else {
          p.ell(12, 10 + by, 5, 6, hair);
          haFaceSide(p, by, { eyeY: 11 });
        }
      },
    };
  },

  Vampiro() {
    const skin = haMat('#d8d0e8'), hair = haMat('#22202e'), cape = haMat('#1d1b26'), inner = haMat('#b8202e'), shirt = haMat('#f2f2f2');
    return {
      ...haCape(cape, inner),
      skin, top: haMat('#2a2836'), sleeve: haMat('#2a2836'), hand: skin, pants: haMat('#22202e'), shoe: haMat('#121018'),
      torso(p, dir, pose) {
        const y = 18 + pose.bob;
        if (dir === 'front') { p.rect(14, y, 4, 5, shirt); p.rect(14, y, 4, 1, inner); p.px(15, y + 1, inner); p.px(16, y + 1, inner); }
        if (dir === 'side') p.rect(18, y, 2, 5, shirt);
      },
      head(p, dir, by) {
        // Gola alta da capa
        if (dir !== 'side') { p.rect(7, 13 + by, 3, 6, inner); p.rect(22, 13 + by, 3, 6, inner); }
        haHeadShape(p, skin, by);
        const red = haMat('#e02830', { flat: true });
        if (dir === 'back') { p.ell(16, 10 + by, 8.6, 7.2, hair); return; }
        if (dir === 'front') {
          p.ell(16, 6 + by, 9, 4.2, hair);
          p.rect(8, 6 + by, 2, 6, hair); p.rect(22, 6 + by, 2, 6, hair);
          p.tri(13, 8 + by, 19, 8 + by, 16, 11 + by, hair);   // bico na testa
          haFaceFront(p, by, { eyeY: 11, eye: red, blush: false, mouth: false });
          p.rect(14, 15 + by, 4, 1, HA_MOUTH); p.px(14, 16 + by, HA_WHITE); p.px(17, 16 + by, HA_WHITE);
        } else {
          p.ell(16, 6.5 + by, 8.7, 4.3, hair, (x, y) => y <= 7 + by);
          p.ell(13, 8 + by, 7, 5.5, hair);
          p.rect(17, 6 + by, 6, 2, hair);
          haFaceSide(p, by, { eyeY: 11, eye: red, blush: false, mouth: false });
          p.px(22, 16 + by, HA_WHITE);
        }
      },
    };
  },

  'Morcegão'() {
    const cowl = haMat('#3a3d4a'), suit = haMat('#5a5f70'), cape = haMat('#1d1f28'), belt = haMat('#f2c230');
    return {
      ...haCape(cape),
      skin: HA_SKIN, top: suit, sleeve: suit, hand: cape, pants: suit, shoe: cape, belt,
      head(p, dir, by) {
        haHeadShape(p, HA_SKIN, by);
        if (dir === 'side') p.tri(10, 6 + by, 12, -1 + by, 15, 5 + by, cowl);
        else { p.tri(8, 6 + by, 10, -1 + by, 13, 4 + by, cowl); p.tri(19, 4 + by, 22, -1 + by, 24, 6 + by, cowl); }
        // Capuz até o nariz; queixo à mostra
        p.ell(16, 10.5 + by, 8.6, 7.6, cowl, (x, y) => dir === 'back' || y < 13 + by || (dir === 'side' && x < 17));
        if (dir === 'front') {
          p.rect(11, 10 + by, 3, 2, HA_WHITE); p.rect(18, 10 + by, 3, 2, HA_WHITE);
          p.rect(15, 15 + by, 2, 1, HA_MOUTH);
        } else if (dir === 'side') {
          p.rect(20, 10 + by, 3, 2, HA_WHITE);
          p.px(22, 15 + by, HA_MOUTH);
        }
      },
    };
  },

  Lanterna() {
    const hair = haMat('#7a4a22'), green = haMat('#2fbf4a'), black = haMat('#22242e'), glove = haMat('#f4f4f4');
    const glow = haMat('#9dff8a', { flat: true }), glow2 = haMat('#5fe85a', { flat: true });
    return {
      skin: HA_SKIN, top: green, sleeve: green, hand: glove, pants: black, shoe: green,
      torso(p, dir, pose) {
        const y = 18 + pose.bob;
        if (dir === 'front') { p.rect(11, y, 2, 6, black); p.rect(19, y, 2, 6, black); p.ell(16, y + 2, 1.6, 1.6, HA_WHITE); }
        if (dir === 'side') p.rect(12, y, 2, 6, black);
      },
      head(p, dir, by) {
        haHeadShape(p, HA_SKIN, by);
        if (dir === 'back') { p.ell(16, 9 + by, 8.6, 6.4, hair); return; }
        if (dir === 'front') {
          p.ell(16, 6 + by, 8.8, 4.4, hair); p.rect(8, 6 + by, 2, 5, hair); p.rect(22, 6 + by, 2, 5, hair);
          p.rect(10, 10 + by, 12, 4, green);                  // máscara
          haFaceFront(p, by, { eyeY: 11, eyeH: 2, eye: HA_WHITE, blush: false });
        } else {
          p.ell(16, 6.5 + by, 8.7, 4.3, hair, (x, y) => y <= 7 + by);
          p.ell(13, 8 + by, 7, 5.6, hair);
          p.rect(17, 10 + by, 7, 4, green);
          haFaceSide(p, by, { eyeY: 11, eyeH: 2, eye: HA_WHITE, blush: false });
        }
      },
      front(p, dir, pose) {
        // Brilho verde na mão
        const y = 24 + pose.bob;
        const x = dir === 'side' ? 16 + pose.swing : 23;
        p.px(x + 1, y - 1, glow); p.px(x + 2, y, glow2); p.px(x + 1, y + 1, glow2); p.px(x + 2, y - 2, glow2);
      },
    };
  },

  'Super M'() {
    const hair = haMat('#1d1f2e'), blue = haMat('#2f5fd8'), red = haMat('#d8282e'), gold = haMat('#f2d030', { flat: true });
    return {
      ...haCape(red),
      skin: HA_SKIN, top: blue, sleeve: blue, pants: blue, shoe: red, belt: haMat('#f2d030'),
      torso(p, dir, pose) {
        const y = 18 + pose.bob;
        if (dir !== 'front') return;
        // Escudo com um "M"
        p.rect(13, y, 6, 4, gold); p.rect(14, y + 4, 4, 1, gold);
        const m = haMat('#c4202a', { flat: true });
        p.rect(14, y + 1, 1, 3, m); p.rect(17, y + 1, 1, 3, m); p.px(15, y + 1, m); p.px(16, y + 1, m); p.px(15, y + 2, m); p.px(16, y + 2, m);
      },
      head(p, dir, by) {
        haHeadShape(p, HA_SKIN, by);
        if (dir === 'back') { p.ell(16, 9 + by, 8.6, 6.4, hair); return; }
        if (dir === 'front') {
          p.ell(16, 6 + by, 8.8, 4.2, hair); p.rect(8, 6 + by, 2, 5, hair); p.rect(22, 6 + by, 2, 4, hair);
          p.px(16, 9 + by, hair); p.px(17, 10 + by, hair);   // cachinho
          haFaceFront(p, by, { eyeY: 11 });
        } else {
          p.ell(16, 6.5 + by, 8.7, 4.3, hair, (x, y) => y <= 7 + by);
          p.ell(13, 8 + by, 7, 5.4, hair); p.rect(17, 6 + by, 5, 2, hair);
          haFaceSide(p, by, { eyeY: 11 });
        }
      },
    };
  },
};

// ---------- Cache e API ----------

const HERO_DIRS = ['front', 'side', 'back'];
const HERO_FRAMES = [-1, 0, 1, 2, 3];
const HERO_ART_CACHE = {};
const HERO_PORTRAITS = {};

function heroArt(name) {
  if (!HERO_ART_CACHE[name]) {
    const spec = (HERO_ART[name] || HERO_ART.Ninja)();
    const sprites = {};
    for (const dir of HERO_DIRS) sprites[dir] = HERO_FRAMES.map((f) => haBuild(spec, dir, f));
    HERO_ART_CACHE[name] = sprites;
  }
  return HERO_ART_CACHE[name];
}

// dir: 'front' | 'side' | 'back'; frame: -1 parado, 0..3 caminhada.
function heroSprite(hero, dir = 'front', frame = -1) {
  const name = HERO_ART[heroBaseName(hero)] ? heroBaseName(hero) : 'Ninja';
  return heroArt(name)[dir][frame + 1];
}

// <img> do herói para cartões e menus (de frente, parado), com a aura da raridade.
function heroPortrait(hero, cls = 'hero-portrait') {
  const name = HERO_ART[heroBaseName(hero)] ? heroBaseName(hero) : 'Ninja';
  if (!HERO_PORTRAITS[name]) HERO_PORTRAITS[name] = heroArt(name).front[0].toDataURL();
  return `<img class="${cls}" src="${HERO_PORTRAITS[name]}" alt="" style="--aura:${rarityColor(hero.rarity)}">`;
}

// Direção e quadro de um herói que anda de (x, y) para (tx, ty).
// progress: 0..1 dentro da célula (2 passos por célula).
function heroWalkPose(x, y, tx, ty, progress, prevDir = 'front') {
  const dx = tx - x, dy = ty - y;
  if (!dx && !dy) return { dir: prevDir, frame: -1, flip: false };
  const dir = Math.abs(dx) >= Math.abs(dy) ? 'side' : dy > 0 ? 'front' : 'back';
  return { dir, frame: Math.floor(progress * 4) % 4, flip: dir === 'side' && dx < 0 };
}
