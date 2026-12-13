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
  // 0.9.23: cavaleiro de elmo fechado (viseira com cruz dourada), armadura
  // de aço com detalhes dourados, capa vermelha, escudo vermelho com cruz e
  // espada erguida, no estilo das referências pixel art.
  const m = menuCanvas();
  const C = { s: '#dfe8f6', m: '#9aabcc', d: '#5a6890', v: '#141020', g: '#ffd04a',
    o: '#c8861a', r: '#d8303c', R: '#8a1a2a', b: '#f2f6ff', B: '#9aa8c0', h: '#6a3c12' };
  const put = (rows, ox, oy) => rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (C[ch]) m.px(ox + x, oy + y, C[ch]);
  }));
  // Capa e corpo
  put([
    '.........ssss...........',
    '........smmmmd..........',
    '........smvgvd..........',
    '........svgggd..........',
    '........smvgvd..........',
    '........smmmmd..........',
    '.........dmmd...........',
    '......ogsmmmsgo.........',
    '.....Rgsssmmmmgo........',
    '....RRgsmgggmmgmR.......',
    '....RRsmmmgmmmdmR.......',
    '....RR.smmgmmd.mR.......',
    '....RR.gggggggg.R.......',
    '...RRR.smmmdmmd.RR......',
    '...RRR.smmd.mmd.RR......',
    '...RR..smd..smd..R......',
    '...R...smd..smd.........',
    '.......sgd..sgd.........',
    '......smmd..smmd........',
    '......dddd..dddd........',
  ], 0, 1);
  // Espada erguida na mão direita (diagonal para cima e à direita)
  for (let i = 0; i < 6; i++) { m.px(19 + i, 9 - i, C.b); m.px(20 + i, 9 - i, C.b); m.px(20 + i, 10 - i, C.B); }
  m.px(17, 9, C.g); m.px(18, 10, C.g); m.px(20, 12, C.o); m.px(21, 13, C.o); // guarda
  m.px(19, 11, C.o); m.px(18, 12, C.h); m.px(17, 13, C.h); // cabo
  m.px(16, 13, C.s); m.px(16, 14, C.m); m.px(17, 14, C.d); // manopla
  // Escudo vermelho com cruz dourada, à frente
  put([
    'gggggggo',
    'grrggrRo',
    'grrggRRo',
    'gggggggo',
    'grrggRRo',
    'grrggRRo',
    '.grggRo.',
    '.grggRo.',
    '..ogoo..',
    '...oo...',
  ], 1, 10);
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
  // 0.9.23: só a seta verde do gráfico subindo, sem o quadro atrás.
  const m = menuCanvas();
  const LIGHT = '#8af07a', MID = '#3ccf4e', DARK = '#1e8a34';
  const pts = [[1, 20], [6, 14], [10, 17], [17, 6]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) {
      const x = Math.round(x0 + ((x1 - x0) * k) / n);
      const y = Math.round(y0 + ((y1 - y0) * k) / n);
      m.rect(x, y, 3, 3, MID);
    }
  }
  // Sombra embaixo e brilho em cima da haste
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) {
      const x = Math.round(x0 + ((x1 - x0) * k) / n);
      const y = Math.round(y0 + ((y1 - y0) * k) / n);
      if (m.get(x + 1, y + 3) == null) m.px(x + 1, y + 2, DARK);
      if (m.get(x + 2, y + 3) == null) m.px(x + 2, y + 2, DARK);
    }
  }
  // Ponta da seta: triângulo apontando para cima e à direita
  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 24; x++) {
      // ponta no canto (22,1); catetos de 10 px; hipotenusa voltada para a haste
      const dx = 22 - x, dy = y - 1;
      if (dx >= 0 && dy >= 0 && dx + dy <= 10) {
        m.px(x, y, dy <= 1 && dx > 1 ? LIGHT : dx <= 1 && dy > 1 ? DARK : MID);
      }
    }
  }
  return finishMenuIcon(m);
}

// ---------- Renascer: par de asas de anjo com auréola ----------
function drawMenuRebirth() {
  // 0.9.23: asas abertas em degraus com penas separadas por traços escuros e
  // auréola dourada em cima, no estilo das referências pixel art.
  const m = menuCanvas();
  const C = { W: '#ffffff', L: '#dde4f4', S: '#9fadd2', K: '#3c3756',
    a: '#fff4a8', b: '#ffd94a', c: '#e8a010' };
  const halo = [
    '..aaaaaa..',
    '.ab....ba.',
    'bb......bb',
    '.cb....bc.',
    '..cccccc..',
  ];
  halo.forEach((row, y) => [...row].forEach((ch, x) => { if (C[ch]) m.px(7 + x, 1 + y, C[ch]); }));
  // Asa esquerda (x 0..9), com vão no meio; a direita é o espelho.
  const wing = [
    'WWWW......',
    'WWWWWWW...',
    'KKKKLWWWW.',
    '.WWWWWWLWW',
    '.KKKKWWLWW',
    '..WWWWWLLW',
    '..KKKKWWLW',
    '...WWWWWLW',
    '...KKKWWSW',
    '....WWWWSW',
    '....KKWWSW',
    '.....WWSSW',
    '......WSS.',
  ];
  wing.forEach((row, y) => [...row].forEach((ch, x) => {
    if (!C[ch]) return;
    m.px(x, 7 + y, C[ch]);
    m.px(23 - x, 7 + y, C[ch]);
  }));
  return finishMenuIcon(m);
}

// ---------- Botões flutuantes do Banco de Heróis (0.9.20c) ----------
function drawMenuDepot() {
  // Caixote de madeira com cantos de ferro e travessa em X
  const m = menuCanvas();
  m.rect(3, 6, 18, 15, '#c07a3a');
  for (let y = 6; y < 21; y += 5) m.rect(3, y, 18, 1, '#8a4a1e');
  m.rect(3, 6, 18, 2, '#e0a060');
  for (let i = 0; i < 14; i++) { m.px(4 + i, 8 + Math.floor(i * 12 / 14), '#7a3e14'); m.px(19 - i, 8 + Math.floor(i * 12 / 14), '#7a3e14'); }
  m.rect(3, 6, 18, 1, '#f2c088');
  m.rect(3, 20, 18, 1, '#6a3410');
  [[3, 6], [18, 6], [3, 18], [18, 18]].forEach(([x, y]) => { m.rect(x, y, 3, 3, '#9aa4b8'); m.px(x + 1, y + 1, '#e2e8f4'); });
  m.rect(9, 3, 6, 3, '#d8b26a'); m.rect(10, 3, 4, 1, '#f4dca0'); // etiqueta
  return finishMenuIcon(m);
}
function drawMenuLab() {
  // Frasco de laboratório com líquido verde borbulhando
  const m = menuCanvas();
  m.rect(9, 2, 6, 2, '#c9d6e8'); m.rect(10, 4, 4, 5, '#e6eef8');
  for (let y = 9; y < 21; y++) {
    const half = 2 + Math.floor((y - 9) * 0.75);
    m.rect(12 - half, y, half * 2, 1, y < 12 ? '#e6eef8' : '#4ce060');
  }
  for (let y = 12; y < 21; y++) { const half = 2 + Math.floor((y - 9) * 0.75); m.px(12 - half, y, '#2a9a3a'); m.px(11 + half, y, '#2a9a3a'); }
  m.rect(4, 20, 16, 1, '#2a9a3a');
  m.rect(10, 13, 2, 2, '#b8ffbe'); m.px(14, 16, '#b8ffbe'); m.px(8, 17, '#b8ffbe'); m.rect(12, 18, 2, 1, '#b8ffbe');
  m.px(11, 6, '#ffffff'); m.px(11, 7, '#ffffff'); m.px(9, 11, '#ffffff');
  m.px(16, 1, '#7dff8a'); m.px(18, 3, '#b8ffbe'); m.px(6, 3, '#7dff8a');
  return finishMenuIcon(m);
}
function drawMenuTrainer() {
  // Apito prateado com cordão vermelho
  const m = menuCanvas();
  // cordão: um laço fino saindo da argola
  for (let t = 0; t < 40; t++) {
    const ang = (t / 40) * Math.PI * 2;
    m.px(Math.round(15 + 5 * Math.cos(ang)), Math.round(5 + 3.4 * Math.sin(ang)), t < 20 ? '#e83a3a' : '#b02424');
  }
  for (let y = 9; y < 21; y++) for (let x = 3; x < 21; x++) {
    const d = (x + 0.5 - 13) ** 2 + (y + 0.5 - 15) ** 2;
    if (d <= 30) m.px(x, y, d < 10 && x < 13 && y < 15 ? '#ffffff' : d < 20 ? '#d6dce8' : '#8e98ac');
  }
  m.rect(4, 11, 9, 5, '#c2cada'); m.rect(4, 11, 9, 1, '#f2f5fa'); m.rect(4, 15, 9, 1, '#7a8498');
  m.rect(13, 13, 3, 3, '#3a4258'); m.px(13, 13, '#5a6478');
  m.rect(2, 10, 3, 6, '#ffcf4a'); m.rect(2, 10, 3, 1, '#fff0a8'); m.rect(2, 15, 3, 1, '#c88a10');
  return finishMenuIcon(m);
}
function drawMenuRelease() {
  // Cadeado dourado aberto
  const m = menuCanvas();
  for (let y = 2; y < 11; y++) for (let x = 5; x < 15; x++) {
    const d = Math.sqrt((x + 0.5 - 10) ** 2 + ((y + 0.5 - 8) * 1.1) ** 2);
    if (d >= 3 && d <= 5 && (y < 8 || x < 10)) m.px(x, y, d < 4 ? '#e2e8f4' : '#9aa4b8');
  }
  m.rect(5, 8, 2, 3, '#9aa4b8'); m.rect(6, 8, 1, 3, '#e2e8f4');
  m.rect(6, 11, 14, 10, '#ffc42a'); m.rect(6, 11, 14, 2, '#fff0a0'); m.rect(6, 19, 14, 2, '#d08a10');
  m.rect(6, 11, 1, 10, '#ffe27a'); m.rect(19, 11, 1, 10, '#c07a08');
  m.rect(12, 14, 2, 2, '#5a3008'); m.rect(12, 16, 2, 2, '#3a1e04'); m.px(12, 14, '#7a4410');
  return finishMenuIcon(m);
}

// ---------- Estatísticas: troféu dourado (0.9.34) ----------
function drawMenuStats() {
  const m = menuCanvas();
  const L = '#fff3a0', M = '#ffc42a', D = '#d08a10', DD = '#9a5c06';
  // Taça: borda de cima mais larga, afinando até a haste
  for (let y = 2; y <= 12; y++) {
    const half = y <= 3 ? 8 : Math.round(8 - (y - 3) * 0.55);
    for (let x = 12 - half; x < 12 + half; x++) {
      const t = (x - (12 - half)) / (half * 2);
      m.px(x, y, y === 2 ? L : t < 0.22 ? L : t > 0.78 ? D : M);
    }
  }
  m.rect(6, 3, 12, 1, DD); // boca da taça (sombra interna)
  // Alças
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? 2 : 20;
    m.rect(x0, 4, 2, 1, M); m.rect(s < 0 ? 1 : 21, 5, 2, 4, s < 0 ? M : D); m.rect(x0, 9, 2, 1, D);
  }
  // Haste e base
  m.rect(11, 13, 2, 3, M); m.px(12, 13, D); m.px(12, 14, D); m.px(12, 15, D);
  m.rect(8, 16, 8, 2, M); m.rect(8, 16, 8, 1, L); m.rect(15, 16, 1, 2, D);
  m.rect(6, 18, 12, 4, '#8a4a1e'); m.rect(6, 18, 12, 1, '#c07a3a'); m.rect(17, 18, 1, 4, '#5a2e12');
  m.rect(9, 19, 6, 2, '#ffd84a'); // plaquinha
  // Estrela no meio da taça
  m.px(12, 5, '#ffffff'); m.rect(11, 6, 3, 1, '#ffffff'); m.px(11, 7, '#ffffff'); m.px(13, 7, '#ffffff');
  m.px(8, 4, '#ffffff'); m.px(8, 5, '#ffffff');
  return finishMenuIcon(m);
}

// Livro aberto (Informações, 0.9.41): capa vermelha, páginas creme com linhas.
function drawMenuBook() {
  const m = menuCanvas();
  const P = '#fff6dc', PS = '#e8d6a8', LN = '#9a8a6a', C = '#c83a2a', CD = '#8a1e14';
  m.rect(1, 6, 22, 14, C); m.rect(1, 18, 22, 2, CD);           // capa
  m.rect(2, 4, 9, 14, P); m.rect(13, 4, 9, 14, P);             // páginas
  m.rect(2, 4, 9, 1, '#ffffff'); m.rect(13, 4, 9, 1, '#ffffff');
  m.rect(9, 5, 2, 13, PS); m.rect(13, 5, 2, 13, PS);           // dobra
  m.rect(11, 5, 2, 14, CD);                                    // lombada
  for (const y of [7, 9, 11, 13, 15]) { m.rect(3, y, 5, 1, LN); m.rect(16, y, 5, 1, LN); }
  m.rect(4, 2, 2, 5, '#3a7ad8'); m.px(4, 7, '#3a7ad8');        // marcador
  return finishMenuIcon(m);
}

// Mochila (Inventário, 0.9.46): couro marrom, aba com fivela dourada.
function drawMenuBag() {
  const m = menuCanvas();
  const L = '#d89a5a', M = '#a8642a', D = '#6a3a14', S = '#4a2408';
  m.rect(8, 2, 8, 2, D); m.rect(9, 3, 6, 1, S);                       // alça de cima
  m.rect(4, 6, 16, 16, M);                                            // corpo
  m.rect(4, 6, 2, 16, L); m.rect(4, 6, 16, 1, L);                     // luz
  m.rect(18, 6, 2, 16, D); m.rect(4, 21, 16, 1, D);                   // sombra
  m.rect(5, 5, 14, 6, D); m.rect(5, 5, 14, 1, L); m.rect(6, 10, 12, 1, S); // aba
  m.rect(10, 9, 4, 4, '#ffd23a'); m.rect(11, 10, 2, 2, '#9a6a08');      // fivela
  m.rect(7, 14, 10, 6, D); m.rect(7, 14, 10, 1, L);                   // bolso
  m.rect(3, 9, 1, 9, S); m.rect(20, 9, 1, 9, S);                      // alças laterais
  return finishMenuIcon(m);
}

const MENU_ICONS = {
  inventario: drawMenuBag(),
  informacoes: drawMenuBook(),
  herois: drawMenuHero(),
  casa: drawMenuHouse(),
  loja: drawMenuShop(),
  roleta: drawMenuWheel(),
  rendimento: drawMenuStonks(),
  renascer: drawMenuRebirth(),
  estatisticas: drawMenuStats(),
  deposito: drawMenuDepot(),
  laboratorio: drawMenuLab(),
  treinador: drawMenuTrainer(),
  libertar: drawMenuRelease(),
};

// Coloca os ícones nos botões do menu.
document.querySelectorAll('.menu-tile[data-tab]').forEach((b) => {
  const img = b.querySelector('.menu-icon');
  if (img && MENU_ICONS[b.dataset.tab]) img.src = MENU_ICONS[b.dataset.tab];
});

// Ícones dos botões flutuantes (data-icon).
document.querySelectorAll('img[data-icon]').forEach((img) => {
  if (MENU_ICONS[img.dataset.icon]) img.src = MENU_ICONS[img.dataset.icon];
});

// Ícone de bateria (0.9.21): pilha verde em pixel art, usado no lugar do emoji.
let BATTERY_ICON_URL = ''; // ícone da Bateria (CSS e Glossário)
(() => {
  const c = makeSprite((api) => {
    const K = '#1a1020';
    api.rect(4, 0, 4, 2, K); api.rect(5, 1, 2, 1, '#c9d2e0');
    api.rect(1, 2, 10, 14, K);
    api.rect(2, 3, 8, 12, '#2a3a2a');
    api.rect(2, 7, 8, 8, '#3cd85a'); api.rect(2, 7, 8, 1, '#a8ffb8'); api.rect(8, 7, 2, 8, '#24a040');
    api.rect(3, 4, 1, 2, '#ffffff');
    api.rect(5, 9, 2, 1, '#ffffff'); api.rect(4, 10, 2, 1, '#ffffff'); api.rect(5, 11, 3, 1, '#ffffff'); api.rect(6, 12, 2, 1, '#ffffff');
  }, 16);
  const crop = document.createElement('canvas'); crop.width = 12; crop.height = 16;
  crop.getContext('2d').drawImage(c, 0, 0);
  BATTERY_ICON_URL = crop.toDataURL();
  document.documentElement.style.setProperty('--battery-icon', `url(${BATTERY_ICON_URL})`);
})();
