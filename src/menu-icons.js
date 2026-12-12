// Ícones do menu (0.9.20): Heróis, Casa, Loja, Roleta, Rendimento e Renascer.
// Pixel art 24x24 gerada por código (sem emojis nem imagens externas), no
// mesmo estilo dos sprites do jogo: contorno escuro automático e luz vindo
// de cima à esquerda.
//
// MENU_ICONS[chave] -> data URL
// Usa makeSprite e HERO_SPRITES (sprites.js).

const MENU_ICON_PX = 24;
const MENU_OUTLINE = '#1a1020';

// Tela 24x24 de cores; no fim recebe contorno em volta de tudo.
function menuCanvas() {
  const cells = Array.from({ length: MENU_ICON_PX }, () => Array(MENU_ICON_PX).fill(null));
  const inside = (x, y) => x >= 0 && y >= 0 && x < MENU_ICON_PX && y < MENU_ICON_PX;
  return {
    cells,
    px(x, y, c) { if (inside(x, y)) cells[y][x] = c; },
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); },
    get(x, y) { return inside(x, y) ? cells[y][x] : null; },
  };
}

function finishMenuIcon(m) {
  const out = m.cells.map((row) => row.slice());
  for (let y = 0; y < MENU_ICON_PX; y++) {
    for (let x = 0; x < MENU_ICON_PX; x++) {
      if (m.cells[y][x]) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const c = m.get(x + dx, y + dy);
        return c && c !== MENU_OUTLINE;
      });
      if (near) out[y][x] = MENU_OUTLINE;
    }
  }
  return makeSprite((api) => {
    out.forEach((row, y) => row.forEach((c, x) => api.px(x, y, c)));
  }, MENU_ICON_PX).toDataURL();
}

// ---------- Heróis: Cavaleiro com espada e escudo ----------
function drawMenuHero() {
  const m = menuCanvas();
  // Espada atrás, na diagonal.
  for (let i = 0; i < 9; i++) { m.px(15 + i * 0.9 | 0, 12 - i, '#e8f0ff'); m.px(16 + i * 0.9 | 0, 12 - i, '#9aa8c0'); }
  m.rect(14, 12, 4, 1, '#c88a1a'); m.px(15, 13, '#7a4a10');
  // Cavaleiro (sprite de frente, 16x16) no centro.
  const hero = HERO_SPRITES.Cavaleiro && HERO_SPRITES.Cavaleiro.front[0];
  if (hero) {
    const data = hero.getContext('2d').getImageData(0, 0, 16, 16).data;
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const k = (y * 16 + x) * 4;
        if (data[k + 3] < 128) continue;
        const hex = `#${[data[k], data[k + 1], data[k + 2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
        m.px(x + 3, y + 6, hex);
      }
    }
  }
  // Escudo azul com cruz dourada, à frente.
  for (let y = 0; y < 8; y++) {
    const w = y < 5 ? 6 : 6 - (y - 4) * 2;
    const x0 = 2 + (6 - w) / 2;
    for (let i = 0; i < w; i++) m.px(x0 + i, 13 + y, i < w / 2 ? '#4a8ef0' : '#2a5cc0');
  }
  m.rect(4, 14, 2, 5, '#ffd24a'); m.rect(3, 15, 4, 1, '#ffd24a');
  return finishMenuIcon(m);
}

// ---------- Casa de madeira ----------
function drawMenuHouse() {
  const m = menuCanvas();
  // Chaminé
  m.rect(16, 3, 3, 5, '#8a5a40'); m.rect(16, 3, 3, 1, '#b07a58');
  // Telhado de tábuas (triângulo)
  for (let y = 0; y < 8; y++) {
    for (let x = 11 - y - 1; x <= 12 + y; x++) {
      const plank = (y % 2 === 0) ? '#b0402a' : '#8e2e1e';
      m.px(x, 4 + y, x === 11 - y - 1 || x === 12 + y ? '#6a1e12' : plank);
    }
  }
  m.rect(1, 12, 22, 1, '#6a1e12');
  // Paredes de madeira (tábuas horizontais)
  for (let y = 13; y < 22; y++) {
    for (let x = 3; x < 21; x++) {
      const light = (y - 13) % 3 === 0 ? '#e0a060' : '#c88440';
      m.px(x, y, (x * 7 + y * 3) % 11 === 0 ? '#a86a30' : light);
    }
  }
  // Porta
  m.rect(10, 15, 4, 7, '#6a3a18'); m.rect(11, 16, 2, 5, '#8a4e24'); m.px(13, 18, '#ffd24a');
  // Janela
  m.rect(4, 14, 4, 4, '#ffe9a0'); m.rect(5, 14, 1, 4, '#6a3a18'); m.rect(4, 15, 4, 1, '#6a3a18');
  m.rect(16, 14, 4, 4, '#ffe9a0'); m.rect(17, 14, 1, 4, '#6a3a18'); m.rect(16, 15, 4, 1, '#6a3a18');
  // Grama
  m.rect(1, 22, 22, 1, '#3aa84a');
  return finishMenuIcon(m);
}

// ---------- Loja: barraca com toldo listrado ----------
function drawMenuShop() {
  const m = menuCanvas();
  // Placa no topo
  m.rect(6, 1, 12, 3, '#ffd24a'); m.rect(6, 1, 12, 1, '#fff2a0'); m.rect(8, 2, 8, 1, '#c87a10');
  // Postes
  m.rect(3, 9, 2, 13, '#8a5a30'); m.rect(19, 9, 2, 13, '#8a5a30');
  // Toldo listrado vermelho e branco, com bordas onduladas
  for (let y = 4; y < 9; y++) {
    for (let x = 1; x < 23; x++) {
      const stripe = Math.floor((x - 1) / 3) % 2 === 0;
      m.px(x, y, stripe ? (y < 6 ? '#ff5a5a' : '#d83030') : (y < 6 ? '#ffffff' : '#e0e0e8'));
    }
  }
  for (let x = 1; x < 23; x++) if ((x - 1) % 3 !== 2) m.px(x, 9, Math.floor((x - 1) / 3) % 2 === 0 ? '#d83030' : '#e0e0e8');
  // Fundo da barraca
  m.rect(5, 10, 14, 7, '#7a4a28');
  // Mercadorias: maçãs e pão
  m.rect(6, 14, 3, 3, '#ff4a4a'); m.px(7, 13, '#3aa84a');
  m.rect(10, 14, 4, 3, '#e8a040'); m.rect(10, 14, 4, 1, '#ffd080');
  m.rect(15, 14, 3, 3, '#7ad04a'); m.px(16, 13, '#8a5a30');
  // Balcão
  m.rect(2, 17, 20, 5, '#c88440'); m.rect(2, 17, 20, 1, '#e8b070'); m.rect(2, 21, 20, 1, '#8a5a30');
  for (let x = 5; x < 22; x += 5) m.rect(x, 18, 1, 3, '#a86a30');
  return finishMenuIcon(m);
}

// ---------- Roleta de cassino (azul e vermelho) ----------
function drawMenuWheel() {
  const m = menuCanvas();
  const cx = 12;
  const cy = 13;
  for (let y = 0; y < MENU_ICON_PX; y++) {
    for (let x = 0; x < MENU_ICON_PX; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      if (d > 10.5) continue;
      if (d > 9) { m.px(x, y, dx + dy < 0 ? '#ffe27a' : '#d0961a'); continue; } // aro dourado
      if (d < 2.2) { m.px(x, y, d < 1.2 ? '#fff6c8' : '#e0a820'); continue; } // centro
      const sector = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 12) % 2;
      const lit = dx + dy < 0;
      if (d > 7.6) { m.px(x, y, lit ? '#3a2a20' : '#2a1a12'); continue; } // trilho escuro
      m.px(x, y, sector ? (lit ? '#ff5050' : '#d02a2a') : (lit ? '#4a86ff' : '#2456d0'));
    }
  }
  // Raios dourados do centro
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    for (let r = 2; r < 7; r++) m.px(Math.round(cx - 0.5 + Math.cos(a) * r), Math.round(cy - 0.5 + Math.sin(a) * r), '#ffd24a');
  }
  // Bolinha branca no trilho e o ponteiro em cima
  m.rect(16, 6, 2, 2, '#ffffff');
  m.rect(11, 0, 3, 2, '#ffffff'); m.px(12, 2, '#ffffff'); m.px(11, 0, '#d0d0e0');
  return finishMenuIcon(m);
}

// ---------- Rendimento: gráfico "stonks" subindo ----------
function drawMenuStonks() {
  const m = menuCanvas();
  // Quadro azul com grade
  m.rect(1, 3, 22, 19, '#1a3a6a');
  for (let x = 1; x < 23; x += 4) m.rect(x, 3, 1, 19, '#24508a');
  for (let y = 3; y < 22; y += 4) m.rect(1, y, 22, 1, '#24508a');
  // Barras do gráfico
  [[3, 17], [7, 15], [11, 16], [15, 12]].forEach(([x, top]) => m.rect(x, top, 3, 21 - top, '#4a7ac8'));
  // Seta verde em ziguezague subindo
  const pts = [[2, 19], [7, 14], [11, 16], [19, 7]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let s = 0; s <= n; s++) {
      const x = Math.round(x0 + ((x1 - x0) * s) / n);
      const y = Math.round(y0 + ((y1 - y0) * s) / n);
      m.rect(x, y, 2, 2, '#3ae05a');
      m.px(x, y, '#a8ff9c');
    }
  }
  // Ponta da seta
  m.rect(16, 4, 6, 2, '#3ae05a'); m.rect(20, 4, 2, 6, '#3ae05a'); m.rect(16, 4, 6, 1, '#a8ff9c');
  return finishMenuIcon(m);
}

// ---------- Renascer: par de asas de anjo com auréola ----------
function drawMenuRebirth() {
  const m = menuCanvas();
  // Auréola dourada: anel em elipse, com o miolo vazado
  m.rect(8, 1, 8, 1, '#fff2a0');
  m.rect(6, 2, 2, 1, '#fff2a0'); m.rect(16, 2, 2, 1, '#ffd94a');
  m.rect(5, 3, 2, 1, '#ffe27a'); m.rect(17, 3, 2, 1, '#ffc42a');
  m.rect(6, 4, 2, 1, '#ffc42a'); m.rect(16, 4, 2, 1, '#e8a010');
  m.rect(8, 5, 8, 1, '#e8a010');
  m.rect(9, 1, 3, 1, '#ffffff');
  // Asas: penas em camadas, abrindo para os lados (espelhadas)
  const wing = (side) => {
    for (let row = 0; row < 4; row++) {
      const top = 9 + row * 3;
      const len = 10 - row * 2;
      for (let i = 0; i < len; i++) {
        const x = side < 0 ? 10 - i : 13 + i;
        const sag = Math.floor((i * i) / 18);
        for (let t = 0; t < 3; t++) {
          const shade = t === 0 ? '#ffffff' : t === 1 ? '#e6ecff' : '#b8c4e8';
          m.px(x, top + sag + t - (row === 0 ? Math.floor(i / 3) : 0), shade);
        }
      }
    }
  };
  wing(-1);
  wing(1);
  // Brilho no centro
  m.rect(11, 11, 2, 6, '#fff6c8');
  m.px(11, 10, '#ffffff'); m.px(12, 17, '#ffe27a');
  return finishMenuIcon(m);
}

const MENU_ICONS = {
  herois: drawMenuHero(),
  casa: drawMenuHouse(),
  loja: drawMenuShop(),
  roleta: drawMenuWheel(),
  rendimento: drawMenuStonks(),
  renascer: drawMenuRebirth(),
};

// Coloca os ícones nos botões do menu.
document.querySelectorAll('.menu-tile[data-tab]').forEach((b) => {
  const img = b.querySelector('.menu-icon');
  if (img && MENU_ICONS[b.dataset.tab]) img.src = MENU_ICONS[b.dataset.tab];
});
