// Moeda e Essência: ícones da carteira e moeda que voa até a carteira.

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
