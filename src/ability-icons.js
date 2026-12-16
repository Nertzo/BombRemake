// Ícones das habilidades (0.9.9h), em pixel art no estilo RPG das
// referências: moldura laranja com cantos arredondados, fundo com raios de
// luz na cor do ícone e o desenho no centro. Cada ícone é uma grade de 24x24
// "pixels" gerada por código (sem imagens externas), ampliada sem suavização.
//
// ABILITY_ICONS[nome da habilidade] -> data URL
// abilityIcon(nome) -> <img> com balão do nome (mouse ou toque)
// abilityIcons(hero) -> todos os ícones das habilidades do herói
//
// Usa makeSprite, SPRITES (baús e jaula), drawCoinIcon,
// rainbowChestFrame e SPRITE_PX do sprites.js.

const ABILITY_ICON_PX = 24;

// ---------- Utilidades de cor ----------

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * Math.max(0, Math.min(1, t))));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

// ---------- Moldura e fundo ----------

const ICON_FRAME = {
  outline: '#3a1a06',
  light: '#ffd56a',
  mid: '#f0962a',
  dark: '#b0520e',
  inner: '#6a3008',
};

// Fundo com raios saindo do centro: claro no meio, escuro nas bordas.
function drawIconBackground({ px }, center, edge) {
  for (let y = 3; y < 21; y++) {
    for (let x = 3; x < 21; x++) {
      const dx = x + 0.5 - 12;
      const dy = y + 0.5 - 12;
      const t = Math.min(1, Math.hypot(dx, dy) / 12);
      const ray = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 16) % 2 === 0;
      let c = mixHex(center, edge, t * 1.05);
      if (ray) c = mixHex(c, '#ffffff', 0.22 * (1 - t));
      px(x, y, c);
    }
  }
}

// Moldura laranja de 3 pixels com cantos arredondados (luz em cima à esquerda).
function drawIconFrame({ px }) {
  const F = ICON_FRAME;
  const S = ABILITY_ICON_PX;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const ring = Math.min(x, y, S - 1 - x, S - 1 - y);
      if (ring > 2) continue;
      // cantos arredondados: tira o pixel da ponta
      const corner = (x === 0 || x === S - 1) && (y === 0 || y === S - 1);
      if (corner) continue;
      if (ring === 0) { px(x, y, F.outline); continue; }
      if (ring === 2) { px(x, y, F.inner); continue; }
      const lit = x < S - 2 - y; // acima da diagonal: lado iluminado
      px(x, y, lit ? F.light : F.dark);
    }
  }
  // brilho e sombra no meio da moldura
  for (let i = 4; i < S - 4; i++) { px(i, 1, F.light); px(1, i, F.light); px(i, S - 2, F.dark); px(S - 2, i, F.dark); }
  for (let i = 2; i < S - 2; i++) { px(i, 2, F.mid); px(2, i, F.mid); }
  px(1, 1, F.light); px(S - 2, S - 2, F.dark);
}

// Desenha uma rotina de 16x16 (baú, jaula, moeda...) deslocada.
function drawAt(api, ox, oy, draw) {
  api.g.save();
  api.g.translate(ox, oy);
  draw(api);
  api.g.restore();
}

// Desenha um canvas pronto (ex.: um baú) deslocado.
function blitAt(api, canvas, ox, oy) {
  api.g.drawImage(canvas, ox, oy);
}

// ---------- Peças pequenas ----------

const ICON_GREEN = { K: '#0b4416', G: '#2fc84a', L: '#a8ff8c', W: '#ffffff' };

// Coração (13x12) das habilidades de vida da Aventura (1.0.4).
const ICON_HEART_ROWS = [
  '.KKK...KKK...',
  'KRLRK.KRRRK..',
  'KLWRRKRRRRDK.',
  'KRLRRRRRRRDK.',
  'KRRRRRRRRRDK.',
  '.KRRRRRRRDK..',
  '..KRRRRRDK...',
  '...KRRRDK....',
  '....KRDK.....',
  '.....KK......',
];
const ICON_HEART_PAL = { K: '#3a0610', R: '#e43141', L: '#ff9aa2', W: '#ffffff', D: '#9a1424' };

// Losango verde de brilho (5x5).
function drawGem(api, x, y) {
  api.grid([
    '..K..',
    '.KGK.',
    'KGLGK',
    '.KGK.',
    '..K..',
  ], ICON_GREEN, x, y);
}

// "+" verde (7x7), no canto de baixo à direita.
function drawPlusBadge(api, x = 15, y = 15) {
  api.grid([
    '..KKK..',
    '..KLK..',
    'KKKGKKK',
    'KLGGGGK',
    'KKKGKKK',
    '..KGK..',
    '..KKK..',
  ], ICON_GREEN, x, y);
}

// Seta para cima (7x8), verde ou amarela.
function drawUpArrow(api, x = 15, y = 14, color = 'green') {
  const pal = color === 'yellow'
    ? { K: '#5a3a00', G: '#ffc21a', L: '#fff3a0' }
    : ICON_GREEN;
  api.grid([
    '...K...',
    '..KLK..',
    '.KLGGK.',
    'KLGGGGK',
    'KKKGKKK',
    '..KGK..',
    '..KGK..',
    '..KKK..',
  ], pal, x, y);
}

// Espada na diagonal, ponta em cima à direita, cabo embaixo à esquerda (13x13).
function drawSword(api, x, y) {
  api.grid([
    '..........KKK',
    '.........KWSK',
    '........KWSDK',
    '.......KWSDK.',
    '......KWSDK..',
    '.....KWSDK...',
    '..K.KWSDK....',
    '.KGKWSDK.....',
    '..KGGDK......',
    '...KGGK......',
    '..KHKKGK.....',
    '.KHK..K......',
    'KHK..........',
  ], { K: '#1a1c2a', W: '#ffffff', S: '#c8d2e4', D: '#7c879e', G: '#ffc21a', H: '#7a4a1e' }, x, y);
}

// Raio amarelo (5x8).
function drawBolt(api, x, y) {
  api.grid([
    '..KKK',
    '.KYK.',
    '.KYK.',
    'KYYYK',
    '.KYK.',
    '.KYK.',
    'KYK..',
    'KK...',
  ], { K: '#6a3a00', Y: '#ffe13a' }, x, y);
}

// Bomba pequena (7x8) com pavio aceso.
function drawMiniBomb(api, x, y) {
  api.grid([
    '.....FY',
    '....KF.',
    '..KKKK.',
    '.KLBBBK',
    'KLBBBBK',
    'KBBBBDK',
    '.KBBDK.',
    '..KKK..',
  ], { K: '#070a1c', L: '#7f92d8', B: '#2a356e', D: '#161d48', F: '#8a5a2a', Y: '#ffd23f' }, x, y);
}

// Bonequinho correndo para a direita (9x11), na cor pedida.
function drawRunner(api, x, y, pal) {
  api.grid([
    '...KKKK..',
    '..KLLBBK.',
    '.KLBBBBBK',
    '.KLBBWPBK',
    '.KBBBWPBK',
    '.KBBBBBBK',
    '..KBBBDK.',
    '.KBBBBDK.',
    'KBBKBBDK.',
    '.KK.KBDK.',
    '.....KK..',
  ], { K: '#0a1428', ...pal, W: '#ffffff', P: '#101018' }, x, y);
}

// Linhas de velocidade (brancas) à esquerda.
function drawSpeedLines(api, x, y) {
  const W = 'rgba(255,255,255,0.85)';
  api.rect(x, y, 4, 1, W);
  api.rect(x + 1, y + 3, 3, 1, W);
  api.rect(x, y + 6, 4, 1, W);
}

// Tubo de líquido (pilha/frasco) no centro (10x18): tampa escura, vidro,
// líquido com brilho à esquerda e bolhas.
function drawTube(api, liquid, { fill = 10 } = {}) {
  const { rect, px } = api;
  const K = '#10141c';
  const cap = '#4a5260';
  const capL = '#8a94a6';
  // terminal e tampa de cima
  rect(10, 3, 4, 2, K); rect(11, 3, 2, 1, capL);
  rect(7, 5, 10, 2, K); rect(8, 5, 8, 1, cap); rect(8, 5, 3, 1, capL);
  // vidro
  rect(7, 7, 10, 12, K);
  rect(8, 7, 8, 12, '#2a3446');
  // líquido
  const top = 19 - fill;
  rect(8, top, 8, fill, liquid.mid);
  rect(8, top, 8, 1, liquid.light);
  rect(9, top + 1, 1, fill - 2, liquid.light);
  rect(14, top + 1, 2, fill - 1, liquid.dark);
  // bolhas
  px(11, top + 3, liquid.bubble); px(13, top + 6, liquid.bubble); px(10, top + 8, liquid.bubble);
  // reflexo do vidro
  rect(8, 8, 1, 2, 'rgba(255,255,255,0.7)');
  // base
  rect(7, 19, 10, 2, K); rect(8, 19, 8, 1, cap);
}

const LIQUIDS = {
  verde: { light: '#c8ff7a', mid: '#4fd832', dark: '#2a9a1e', bubble: '#eaffc8' },
  azul: { light: '#a8e8ff', mid: '#2f9cf0', dark: '#1a5ab8', bubble: '#e8f8ff' },
  roxo: { light: '#ffb8ff', mid: '#c03cff', dark: '#7a12c8', bubble: '#ffe8ff' },
};

// ---------- Ícones ----------

const ABILITY_ICON_DRAW = {
  // Baú com espada e brilhos verdes (fundo dourado).
  [Ability.DANO_BAU](api) {
    drawIconBackground(api, '#fff6b0', '#d8901a');
    blitAt(api, SPRITES[ObjectType.BAU_TIER01], 1, 7);
    drawSword(api, 8, 3);
    drawGem(api, 4, 4);
    drawGem(api, 16, 14);
  },
  // Jaula com rachadura, espada e brilhos verdes (fundo azul).
  [Ability.DANO_JAULA](api) {
    drawIconBackground(api, '#e0f2ff', '#3a78c8');
    blitAt(api, SPRITES[ObjectType.JAULA], 1, 6);
    drawBolt(api, 6, 11);
    drawSword(api, 8, 3);
    drawGem(api, 4, 4);
    drawGem(api, 16, 14);
  },
  // Pedra rachando no meio de uma explosão (fundo laranja).
  [Ability.EXPLOSAO_ATRAVESSAVEL](api) {
    drawIconBackground(api, '#fff2a0', '#c0560e');
    const { px } = api;
    for (let y = 5; y < 19; y++) {
      for (let x = 5; x < 19; x++) {
        const d = Math.hypot(x + 0.5 - 12, y + 0.5 - 12);
        if (d > 6.6 && d < 7.6 && (x + y) % 2 === 0) px(x, y, '#fff6c8');
        if (d > 5.6) continue;
        if (d > 4.7) { px(x, y, '#1a1418'); continue; }
        const lit = x + y < 22;
        px(x, y, lit ? '#8a7e86' : '#4e454c');
      }
    }
    // rachaduras claras
    for (const [x, y] of [[10, 9], [11, 10], [12, 10], [13, 11], [11, 12], [10, 13], [13, 13], [14, 14], [9, 11]]) px(x, y, '#ffe9a8');
    for (const [x, y] of [[12, 11], [12, 12], [11, 11]]) px(x, y, '#ffffff');
    // faíscas
    for (const [x, y] of [[4, 6], [19, 5], [5, 18], [18, 18], [12, 3], [3, 12], [20, 12]]) px(x, y, '#ffffff');
  },
  // Frasco com escudo azul (bomba custa 20% menos Energia).
  [Ability.GUARDAR_ENERGIA](api) {
    drawIconBackground(api, '#c8ecff', '#1e4ab8');
    const { rect, px } = api;
    const K = '#0c1424';
    rect(9, 3, 6, 2, K); rect(10, 3, 4, 1, '#5a6478');
    rect(6, 5, 12, 15, K);
    rect(7, 6, 10, 13, '#dfeeff');
    rect(7, 17, 10, 2, '#3ec84a'); rect(7, 17, 10, 1, '#9cff8a');
    // escudo
    api.grid([
      'KKKKKKKK',
      'KLLLDDDK',
      'KLLLDDDK',
      'KLLLDDDK',
      'KLLLDDDK',
      '.KLLDDK.',
      '..KLDK..',
      '...KK...',
    ], { K: '#0c2a6a', L: '#7ac8ff', D: '#2a6ee0' }, 8, 7);
    px(8, 7, '#ffffff');
    rect(7, 6, 1, 3, 'rgba(255,255,255,0.9)');
  },
  // Pilha de líquido verde com raio (Restauração).
  [Ability.RESTAURACAO](api) {
    drawIconBackground(api, '#d0fff6', '#14807e');
    drawTube(api, LIQUIDS.verde);
    drawBolt(api, 10, 10);
  },
  // Líquido azul (Regeneração Aprimorada).
  [Ability.REGEN_APRIMORADA](api) {
    drawIconBackground(api, '#d8f0ff', '#1e5aa8');
    drawTube(api, LIQUIDS.azul);
    drawBolt(api, 10, 10);
  },
  // Líquido roxo neon (Regeneração Master), com brilho em volta.
  [Ability.REGEN_MASTER](api) {
    drawIconBackground(api, '#f0c8ff', '#3a0a6a');
    const { px } = api;
    for (const [x, y] of [[5, 6], [18, 6], [4, 13], [19, 13], [6, 18], [17, 18]]) px(x, y, '#ff8cff');
    drawTube(api, LIQUIDS.roxo, { fill: 11 });
    drawBolt(api, 10, 10);
  },
  // Líquido verde energizado por tubos elétricos (Regeneração Acelerada).
  [Ability.REGEN_ACELERADA](api) {
    drawIconBackground(api, '#f4ffc0', '#2a8a3a');
    drawTube(api, LIQUIDS.verde);
    const { px } = api;
    // cabos elétricos dos dois lados, com faíscas
    const E = '#ffe13a';
    const C = '#4a5260';
    for (let y = 8; y < 19; y++) { px(5, y, C); px(18, y, C); }
    for (const [x, y] of [[4, 8], [3, 9], [4, 10], [3, 11], [4, 12], [19, 14], [20, 15], [19, 16], [20, 17], [19, 18]]) px(x, y, E);
    for (const [x, y] of [[6, 9], [6, 13], [17, 11], [17, 16]]) px(x, y, '#ffffff');
    drawBolt(api, 10, 10);
  },
  // Tubo verde com uma bomba dentro (Regeneração Explosiva).
  [Ability.REGEN_EXPLOSIVA](api) {
    drawIconBackground(api, '#fff0c8', '#2a8a5a');
    drawTube(api, LIQUIDS.verde);
    drawMiniBomb(api, 9, 10);
  },
  // Bonequinho azul chutando a bomba (fundo verde).
  [Ability.ARREMESSAR_BOMBA](api) {
    drawIconBackground(api, '#c8ffb8', '#1e8a3a');
    drawSpeedLines(api, 3, 9);
    drawMiniBomb(api, 6, 10);
    drawRunner(api, 12, 7, { L: '#a8e0ff', B: '#3a9cf0', D: '#1a5ab8' });
  },
  // Bonequinho verde atravessando um bloco (fundo azul).
  [Ability.ATRAVESSAR_BLOCO](api) {
    drawIconBackground(api, '#c8e8ff', '#1e5ab8');
    drawSpeedLines(api, 3, 8);
    const { rect } = api;
    // bloco (caixa)
    rect(6, 7, 9, 10, '#2a1404');
    rect(7, 8, 7, 8, '#b8642a');
    rect(7, 8, 7, 1, '#e8964a');
    rect(7, 15, 7, 1, '#7a3a12');
    rect(10, 8, 1, 8, '#7a3a12');
    // herói meio dentro do bloco: a parte de dentro fica transparente
    api.g.save();
    api.g.beginPath();
    api.g.rect(15, 0, 9, 24);
    api.g.clip();
    drawRunner(api, 11, 7, { L: '#b8ffb0', B: '#3ec84a', D: '#1e8a2a' });
    api.g.restore();
    api.g.save();
    api.g.globalAlpha = 0.45;
    api.g.beginPath();
    api.g.rect(0, 0, 15, 24);
    api.g.clip();
    drawRunner(api, 11, 7, { L: '#b8ffb0', B: '#3ec84a', D: '#1e8a2a' });
    api.g.restore();
  },
  // Baú Lendário com seta amarela para cima.
  [Ability.RARIDADE_BAU](api) {
    drawIconBackground(api, '#ffe0fa', '#8a32c0');
    blitAt(api, SPRITES[ObjectType.BAU_TIER05], 2, 4);
    drawUpArrow(api, 15, 13, 'yellow');
  },
  // Baú de madeira com "+" verde.
  [Ability.CHANCE_BAU](api) {
    drawIconBackground(api, '#fff2b8', '#c0801a');
    blitAt(api, SPRITES[ObjectType.BAU_TIER01], 2, 3);
    drawPlusBadge(api);
  },
  // Jaula com "+" verde.
  [Ability.CHANCE_JAULA](api) {
    drawIconBackground(api, '#e4eefa', '#4e6894');
    blitAt(api, SPRITES[ObjectType.JAULA], 2, 3);
    drawPlusBadge(api);
  },
  // Moeda do jogo com seta verde para cima.
  [Ability.MAIS_GANHO](api) {
    drawIconBackground(api, '#fff8c8', '#d0901a');
    drawAt(api, 3, 3, drawCoinIcon);
    drawUpArrow(api, 15, 13);
  },
  // +Vida (1.0.4): coração vermelho com o "+" verde.
  [Ability.VIDA_EXTRA](api) {
    drawIconBackground(api, '#ffe0e0', '#b02030');
    api.grid(ICON_HEART_ROWS, ICON_HEART_PAL, 4, 5);
    drawPlusBadge(api, 14, 13);
  },
  // Escudo Reforçado (1.0.4): escudo azul com borda de metal e rebites.
  [Ability.ESCUDO_REFORCADO](api) {
    drawIconBackground(api, '#d8f0ff', '#1e5ab8');
    api.grid([
      '..KKKKKKKKKK..',
      '.KMMMMMMMMMMK.',
      'KMWBBBBBBBBDMK',
      'KMBLBBBBBBBDMK',
      'KMBBBBWWBBBDMK',
      'KMBBBWLLWBBDMK',
      'KMBBBWLLWBBDMK',
      'KMBBBBWWBBBDMK',
      '.KMBBBBBBBDMK.',
      '.KMBBBBBBDDMK.',
      '..KMBBBBDDMK..',
      '...KMBBDDMK...',
      '....KMDDMK....',
      '.....KMMK.....',
      '......KK......',
    ], { K: '#0e1a2e', M: '#b8c4cc', W: '#ffffff', B: '#3a86e0', L: '#9ad0ff', D: '#1e4a9a' }, 5, 4);
  },
  // Regeneração (1.0.4): coração com a seta verde subindo.
  [Ability.REGENERACAO](api) {
    drawIconBackground(api, '#e8ffe0', '#1a8a3a');
    api.grid(ICON_HEART_ROWS, ICON_HEART_PAL, 4, 5);
    drawUpArrow(api, 14, 12);
  },
  // Bomba Fantasma (0.9.44): bomba no centro, azulada e 20% transparente.
  [Ability.BOMBA_FANTASMA](api) {
    drawIconBackground(api, '#fff6e0', '#2a8a7a');
    const { g } = api;
    // rastro fantasma atrás da bomba
    g.globalAlpha = 0.35;
    g.drawImage(SPRITES.bombGhost, 2, 5);
    g.globalAlpha = 1;
    g.drawImage(SPRITES.bombGhostSpark, 4, 4);
  },
};

const ABILITY_ICONS = {};
for (const [name, draw] of Object.entries(ABILITY_ICON_DRAW)) {
  const canvas = makeSprite((api) => {
    draw(api);
    drawIconFrame(api);
  }, ABILITY_ICON_PX);
  ABILITY_ICONS[name] = canvas.toDataURL();
}

// Descrição curta de cada habilidade: no menu do herói no mapa e, desde a
// 0.9.61, no balão que aparece ao passar o mouse (ou tocar) no ícone.
const ABILITY_DESCRIPTIONS = {
  [Ability.DANO_BAU]: '+5% de dano em baús.',
  [Ability.DANO_JAULA]: '+10% de dano em jaulas.',
  [Ability.EXPLOSAO_ATRAVESSAVEL]: 'A explosão atravessa blocos, baús e jaulas até o fim do Range.',
  [Ability.GUARDAR_ENERGIA]: 'Cada bomba custa 20% menos Energia.',
  [Ability.RESTAURACAO]: '+0,5 de Energia por minuto, em qualquer lugar.',
  [Ability.ARREMESSAR_BOMBA]: 'Chuta as bombas, que deslizam até bater em algo.',
  [Ability.ATRAVESSAR_BLOCO]: 'Anda através de blocos, baús, jaulas e bombas.',
  [Ability.REGEN_ACELERADA]: 'Toda recarga da Bateria fica 50% mais rápida.',
  [Ability.REGEN_APRIMORADA]: '+1,5 de Energia por minuto, em qualquer lugar.',
  [Ability.REGEN_MASTER]: '+5 de Energia por minuto, em qualquer lugar.',
  [Ability.REGEN_EXPLOSIVA]: 'Devolve 0,2 de Energia a cada bomba colocada.',
  [Ability.RARIDADE_BAU]: '+5% de chance de baús raros no próximo mapa (soma por herói).',
  [Ability.CHANCE_BAU]: '+5% de baús no próximo mapa.',
  [Ability.CHANCE_JAULA]: '+5% de jaulas no próximo mapa.',
  [Ability.MAIS_GANHO]: '+10% de moedas nos baús que este herói destrói.',
  [Ability.BOMBA_FANTASMA]: 'Coloca bomba onde já tem bomba; todos atravessam e ela não pode ser chutada.',
  [Ability.VIDA_EXTRA]: 'Modo Aventura: +20% de vida.',
  [Ability.ESCUDO_REFORCADO]: 'Modo Aventura: o dano no Escudo cai 20%.',
  [Ability.REGENERACAO]: 'Modo Aventura: recupera 10% da vida ao concluir uma fase.',
};

// Ícone de uma habilidade com o nome e a descrição num balão (mouse ou
// toque), como os ícones de atributo.
function abilityIcon(name, cls = 'ability-icon') {
  const src = ABILITY_ICONS[name];
  if (!src) return '';
  return `<span class="stat-tip" data-tip="${name}" data-desc="${ABILITY_DESCRIPTIONS[name] || ''}" tabindex="0" role="img" aria-label="${name}">`
    + `<img class="${cls}" src="${src}" alt=""></span>`;
}

// Todos os ícones das habilidades de um herói (ou de uma lista de nomes).
function abilityIcons(heroOrList, cls) {
  const list = Array.isArray(heroOrList) ? heroOrList : [...(heroOrList.abilities || [])];
  return list.map((a) => abilityIcon(a, cls)).join('');
}
