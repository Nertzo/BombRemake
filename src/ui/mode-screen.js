// Tela de seleção de modo (0.9.20e): aparece ao entrar no jogo.
// Aventura (PVE, em desenvolvimento), Caça ao Tesouro (o modo atual) e
// Arena (PVP, futuro). As artes das cartas são pixel art desenhada aqui,
// com os sprites dos heróis, baús e bombas do jogo.

const MODE_ART_W = 72;
const MODE_ART_H = 84;

function modeArtCanvas() {
  const c = document.createElement('canvas');
  c.width = MODE_ART_W;
  c.height = MODE_ART_H;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const px = (x, y, col) => rect(x, y, 1, 1, col);
  const disc = (cx, cy, r, col) => {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) px(cx + x, cy + y, col);
  };
  const sprite = (img, x, y, scale = 2, flip = false) => {
    g.save();
    if (flip) { g.translate(x + img.width * scale, y); g.scale(-1, 1); g.drawImage(img, 0, 0, img.width * scale, img.height * scale); }
    else g.drawImage(img, x, y, img.width * scale, img.height * scale);
    g.restore();
  };
  const cloud = (x, y) => { rect(x + 2, y, 8, 3, '#ffffff'); rect(x, y + 2, 13, 3, '#ffffff'); rect(x + 1, y + 5, 11, 1, '#d8ecff'); };
  return { c, g, rect, px, disc, sprite, cloud };
}

function drawModeAdventure() {
  const a = modeArtCanvas();
  a.rect(0, 0, 72, 22, '#4aa8f8'); a.rect(0, 22, 72, 18, '#6cbcff'); a.rect(0, 40, 72, 16, '#98d4ff');
  a.cloud(44, 6); a.cloud(52, 26); a.cloud(4, 30);
  // Castelo rosa
  const wall = '#f4a6c8', wallD = '#d47aa6', roof = '#5a6ee0', roofD = '#3a48b0';
  a.rect(26, 30, 22, 22, wall); a.rect(44, 30, 4, 22, wallD);
  for (let x = 26; x < 48; x += 4) a.rect(x, 28, 2, 2, wall);
  [[22, 24], [46, 24], [33, 16]].forEach(([x, y], i) => {
    const w = i === 2 ? 8 : 6;
    a.rect(x, y, w, 52 - y, wall); a.rect(x + w - 2, y, 2, 52 - y, wallD);
    for (let k = 0; k < 6; k++) a.rect(x + Math.floor(k / 2) - 1 + (k % 2 ? 0 : 0), y - k - 1, w - Math.floor(k / 2) * 2 + 2 - (k % 2), 1, k < 2 ? roofD : roof);
    a.rect(x + Math.floor(w / 2), y - 10, 1, 4, '#5a3a2a'); a.rect(x + Math.floor(w / 2) + 1, y - 10, 3, 2, '#ff4a4a');
    a.rect(x + 2, y + 6, 2, 3, '#4a2a5a');
  });
  a.rect(34, 42, 6, 10, '#6a3a2a'); a.rect(34, 42, 6, 1, '#8a5a3a');
  // Balão
  a.disc(10, 9, 6, '#ff5a5a');
  for (let y = 3; y <= 15; y++) { a.rect(8, y, 2, 1, '#ffd84a'); a.rect(13, y, 1, 1, '#4ad86a'); }
  a.px(6, 6, '#ffb0b0'); a.px(7, 5, '#ffb0b0');
  a.rect(9, 16, 1, 3, '#5a3a2a'); a.rect(12, 16, 1, 3, '#5a3a2a'); a.rect(8, 19, 6, 3, '#a86a3a'); a.rect(8, 19, 6, 1, '#c88a4a');
  // Morros e chão
  for (let x = 0; x < 72; x++) {
    const h = 52 + Math.round(Math.sin(x / 9) * 2);
    a.rect(x, h, 1, 84 - h, '#5cc94a'); a.px(x, h, '#8ae86a');
  }
  a.rect(0, 64, 72, 20, '#46b03c');
  for (let x = 0; x < 72; x += 5) a.px(x + ((x / 5) % 2 ? 2 : 0), 66 + ((x / 5) % 3), '#7ad85a');
  // Heróis
  a.sprite(HERO_SPRITES.Bruxa.front[0], 2, 48);
  a.sprite(HERO_SPRITES.Ninja.front[0], 34, 46);
  a.sprite(SPRITES.bombSpark, 58, 52, 1);
  return a.c;
}

function drawModeTreasure() {
  const a = modeArtCanvas();
  a.rect(0, 0, 72, 30, '#7ccaff'); a.rect(0, 30, 72, 10, '#a8dcff');
  a.cloud(48, 4);
  // Montanhas
  for (let x = 0; x < 72; x++) {
    const h = 30 + Math.abs(((x * 3) % 40) - 20) / 2;
    a.rect(x, h, 1, 50 - h, '#8a7ad8'); a.px(x, h, '#b0a4f0');
  }
  for (let x = 0; x < 72; x++) {
    const h = 44 + Math.round(Math.sin(x / 7 + 1) * 3);
    a.rect(x, h, 1, 84 - h, '#4cbf4a'); a.px(x, h, '#86e46a');
  }
  a.rect(0, 70, 72, 14, '#3aa03a');
  // Raios de luz saindo do baú
  a.g.globalAlpha = 0.35;
  for (let i = 0; i < 5; i++) {
    const ang = -Math.PI / 2 + (i - 2) * 0.38;
    for (let r = 4; r < 44; r++) {
      const w = 1 + Math.floor(r / 10);
      a.rect(36 + Math.round(Math.cos(ang) * r) - Math.floor(w / 2), 56 + Math.round(Math.sin(ang) * r), w, 1, '#fff27a');
    }
  }
  a.g.globalAlpha = 1;
  // Baú de ouro e moedas voando
  a.sprite(SPRITES[ObjectType.BAU_TIER03], 20, 46);
  [[30, 34], [40, 28], [24, 26], [46, 40], [16, 38], [34, 20], [50, 30]].forEach(([x, y]) => a.sprite(SPRITES.coinFly, x, y, 0.5));
  [[28, 44], [44, 46], [20, 42]].forEach(([x, y]) => { a.px(x, y, '#ffffff'); a.px(x - 1, y, '#fff27a'); a.px(x + 1, y, '#fff27a'); a.px(x, y - 1, '#fff27a'); a.px(x, y + 1, '#fff27a'); });
  // Heróis pulando atrás do tesouro
  a.sprite(HERO_SPRITES.Ninja.side[1], 0, 8);
  a.sprite(HERO_SPRITES.Bruxa.side[1], 40, 2, 2, true);
  return a.c;
}

function drawModeArena() {
  const a = modeArtCanvas();
  // Fundo de fogo
  a.rect(0, 0, 72, 84, '#2a0606');
  for (let r = 40; r > 0; r -= 4) {
    const t = r / 40;
    const col = t > 0.75 ? '#4a0c08' : t > 0.5 ? '#7a1a0c' : t > 0.3 ? '#b8360e' : '#e8641e';
    a.disc(38, 44, r, col);
  }
  for (let i = 0; i < 9; i++) {
    const x = (i * 23) % 72, y = (i * 37) % 84;
    for (let k = 0; k < 10; k++) a.px(x + k, y - k, k % 3 ? '#ffb43a' : '#fff27a');
  }
  a.sprite(HERO_SPRITES.Vampiro.side[1], 4, 14);
  a.sprite(HERO_SPRITES.Cowboy.side[1], 36, 44, 2, true);
  a.sprite(SPRITES.bombSpark, 42, 10, 1);
  a.sprite(SPRITES.bombSpark, 10, 56, 1);
  // Escurece e coloca o cadeado
  a.g.globalAlpha = 0.55; a.rect(0, 0, 72, 84, '#000000'); a.g.globalAlpha = 1;
  const lx = 26, ly = 24;
  for (let y = 0; y < 10; y++) for (let x = 0; x < 14; x++) {
    const d = Math.sqrt((x + 0.5 - 10) ** 2 + ((y + 0.5 - 10) * 1.1) ** 2);
    if (d >= 4 && d <= 6.5) a.px(lx + x - 3, ly + y, d < 5.3 ? '#e2e8f4' : '#8a94a8');
  }
  a.rect(lx - 2, ly + 10, 24, 18, '#ffc42a'); a.rect(lx - 2, ly + 10, 24, 3, '#fff0a0'); a.rect(lx - 2, ly + 25, 24, 3, '#c07a08');
  a.rect(lx - 2, ly + 10, 2, 18, '#ffe27a'); a.rect(lx + 20, ly + 10, 2, 18, '#a86a08');
  a.rect(lx + 8, ly + 16, 4, 4, '#4a2a08'); a.rect(lx + 9, ly + 20, 2, 4, '#4a2a08');
  return a.c;
}

const MODE_CARDS = [
  { id: 'aventura', name: 'AVENTURA', draw: drawModeAdventure, pcOnly: true }, // 0.9.92: aberto no PC
  { id: 'tesouro', name: 'CAÇA AO TESOURO', draw: drawModeTreasure },
  { id: 'arena', name: 'ARENA', draw: drawModeArena, locked: true },
];

function buildModeScreen() {
  const wrap = document.getElementById('mode-cards');
  wrap.innerHTML = '';
  for (const m of MODE_CARDS) {
    const btn = document.createElement('button');
    btn.className = `mode-card${m.locked ? ' locked' : ''}${m.soon ? ' soon' : ''}`;
    btn.dataset.mode = m.id;
    const art = m.draw();
    art.className = 'mode-art';
    btn.appendChild(art);
    if (m.locked) btn.insertAdjacentHTML('beforeend', '<span class="mode-lock-text">EM BREVE</span>');
    if (m.soon) btn.insertAdjacentHTML('beforeend', '<span class="mode-ribbon">EM BREVE</span>');
    if (m.pcOnly) btn.insertAdjacentHTML('beforeend', '<span class="mode-ribbon pc-only-ribbon">SÓ NO PC</span>');
    btn.insertAdjacentHTML('beforeend', `<span class="mode-name">${m.name}</span>`);
    wrap.appendChild(btn);
  }
}

function setModeScreen(open) {
  document.getElementById('mode-screen').classList.toggle('open', open);
  document.body.classList.toggle('mode-open', open);
}

buildModeScreen();
setModeScreen(true); // sempre começa na escolha de modo

document.getElementById('mode-cards').addEventListener('click', (e) => {
  const card = e.target.closest('.mode-card');
  if (!card) return;
  const mode = card.dataset.mode;
  if (mode === 'tesouro') { setModeScreen(false); return; }
  if (mode === 'aventura' && !document.body.classList.contains('mobile')) {
    setModeScreen(false);
    openAdventure();
    return;
  }
  card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
  showToast(mode === 'aventura'
    ? 'Modo Aventura: por enquanto só no PC.'
    : 'Modo Arena (PVP) chega quando o jogo tiver servidor online.');
});
document.getElementById('open-modes').addEventListener('click', () => setModeScreen(true));
