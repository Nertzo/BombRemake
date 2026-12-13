// Sprites dos itens (0.9.67), 16x16 com contorno colorido, luz e sombra.
// - Colar, Anel, Livro e Pergaminho: pixel art do jogador (a imagem veio
//   ampliada 3x; aqui estão os pixels reais).
// - Chapéu de Mago, Peitoral de ferro, Luva, Bota de metal e Poção:
//   redesenhados no mesmo estilo.
// `tint`: letras que recebem a cor da raridade (gema, capa, fita, líquido),
// mantendo a luz e a sombra originais.

const ITEM_SPRITE_GRIDS = {
  // Chapéu de Mago
  chapeu: {
    palette: { A: '#2a1838', B: '#9466cc', C: '#4c2c72', D: '#6e40a2', E: '#c9a6f2', F: '#4a2c08', G: '#c07a10', H: '#fff4c2' },
    tint: [],
    rows: [
      '..........AA....',
      '.........ABCA...',
      '........ABDCA...',
      '.......AEDCA....',
      '......AEDDCA....',
      '.....AEBDCCA....',
      '.....AEBDDCCA...',
      '....AEBDDDCCA...',
      '....AECCCCCCCA..',
      '..AFGHGGGGGGGFA.',
      '.ABBBBBBBBBBBBCA',
      'ABEBBDDDDDDDCCCC',
      'ACBBBDDDDDDCCCCA',
      '.ACCCCCCCCCCCCA.',
      '..AAAAAAAAAAAA..',
      '................',
    ],
  },
  // Peitoral de ferro
  camisa: {
    palette: { A: '#1c2228', B: '#a8b4bd', C: '#4a5660', D: '#e4ecf2', E: '#76848f', F: '#4a2c08', G: '#c07a10' },
    tint: [],
    rows: [
      '..AAA......AAA..',
      '.ABBCA....ABBCA.',
      'ABDECCAAAABBECCA',
      'ABBBBEBBBBECCCCA',
      'ACBBBEEDDEECCCCA',
      '.ACBBBEDEECCCCA.',
      '..ABBBEDEEECCCA.',
      '..ACCCCDCCCCCA..',
      '..FGGGGGGGGGGF..',
      '..ABBBBBBBBBCA..',
      '..ABBBEDEECCCA..',
      '..ACBBEEEECCCA..',
      '...ACCCCCCCCA...',
      '....AAAAAAAA....',
      '................',
      '................',
    ],
  },
  // Luva de couro
  luva: {
    palette: { A: '#2a160c', B: '#6a3818', C: '#bc7a44', D: '#e8b07a', E: '#94542a', F: '#4a2c08', G: '#c07a10' },
    tint: [],
    rows: [
      '.....A.A.A......',
      '....ABABABA.....',
      '...ACDCDCDBA....',
      '...ACCEEEBBA....',
      '..AACCEEEEBBA...',
      '.ACCCEEEEBBBA...',
      'ACDCEEEEEBBBA...',
      'ABCCEEEEEBBBA...',
      '.ABCCEEEBBBA....',
      '..ABBBBBBBBA....',
      '..FGGGGGGGGF....',
      '..ACCCCCCCBA....',
      '..ABBBBBBBBA....',
      '...AAAAAAAA.....',
      '................',
      '................',
    ],
  },
  // Bota de metal
  bota: {
    palette: { A: '#4a2c08', B: '#c07a10', C: '#1c2228', D: '#a8b4bd', E: '#e4ecf2', F: '#4a5660', G: '#76848f' },
    tint: [],
    rows: [
      '....AAAAAA......',
      '...ABBBBBBA.....',
      '...CDEDDDFC.....',
      '...CDEGGFFC.....',
      '...CDEGGFFC.....',
      '...CDEGGFFC.....',
      '...CDEGGGFFC....',
      '...CDEGGGGFFCC..',
      '...CDEDGGGGFDFC.',
      '...CDDDGGGGGFFFC',
      '...CFFFFFFFFFFFC',
      '..ABBBBBBBBBBBBA',
      '...AAAAAAAAAAAA.',
      '................',
      '................',
      '................',
    ],
  },
  // Poção (líquido na cor da raridade)
  pocao: {
    palette: { A: '#2a1a10', B: '#c08850', C: '#6a4020', D: '#e8b87a', E: '#1c2a30', F: '#e2f4f8', G: '#7aa4b4', H: '#ffffff', I: '#bfe0ea', J: '#f07a90', K: '#a02a4a', L: '#ffd0dc', M: '#d84a6a', N: '#24101c' },
    tint: ['J', 'K', 'L', 'M'],
    rows: [
      '......AAAA......',
      '.....ABBBCA.....',
      '.....ACDCCA.....',
      '......EFGE......',
      '.....EEHGEE.....',
      '....EFFIIFGE....',
      '...EFHGGGGGGE...',
      '..EFHJJJJJKGGE..',
      '..EGJLMMMMKKGE..',
      '..EGJJMMMMKKGE..',
      '..EGJJMMMMKKGE..',
      '...NKJMMMMKKN...',
      '....NKKKKKKN....',
      '.....NNNNNN.....',
      '................',
      '................',
    ],
  },
  // Colar · corrente de pedra (arte do jogador)
  colar0: {
    palette: { A: '#402523', B: '#d1caba', C: '#ffffff', D: '#a59183', E: '#dcc1a3', F: '#241414', G: '#635757', H: '#2e4509', I: '#588017', J: '#aaf234', K: '#b7f09d', L: '#77b119', M: '#385010' },
    tint: ['H', 'I', 'J', 'K', 'L', 'M'],
    rows: [
      '................',
      '...AAAAAA.......',
      '..ABCBCDCAA.....',
      '..AEFFFFFEEA....',
      '.AGF.....FDDA...',
      '.ADF......FEA...',
      '.ADBA.....FDA...',
      '..ACEA...AAAA...',
      '...ACA...AEDA...',
      '....AGA..FFAA...',
      '....FBAAABDDEF..',
      '....FDAEFDHHIF..',
      '.....FADFDHJJI..',
      '.......AAEIJKL..',
      '.........AFLIM..',
      '................',
    ],
  },
  // Colar · corrente de cobre (arte do jogador)
  colar1: {
    palette: { A: '#5b2c28', B: '#dfbda5', C: '#ffffff', D: '#815553', E: '#d7996e', F: '#361414', G: '#6f3b1d', H: '#092745', I: '#174c80', J: '#3494f2', K: '#9dadf0', L: '#1965b1', M: '#103050' },
    tint: ['H', 'I', 'J', 'K', 'L', 'M'],
    rows: [
      '................',
      '...AAAAAA.......',
      '..ABCBCDCAA.....',
      '..AEFFFFFEEA....',
      '.AGF.....FDDA...',
      '.ADF......FEA...',
      '.ADBA.....FDA...',
      '..ACEA...AAAA...',
      '...ACA...AEDA...',
      '....AGA..FFAA...',
      '....FBAAABDDEF..',
      '....FDAEFDHHIF..',
      '.....FADFDHJJI..',
      '.......AAEIJKL..',
      '.........AFLIM..',
      '................',
    ],
  },
  // Colar · corrente de prata (arte do jogador)
  colar2: {
    palette: { A: '#2b3d3f', B: '#d8c9d7', C: '#ffffff', D: '#918790', E: '#b3c6da', F: '#292629', G: '#596162', H: '#390945', I: '#6b1780', J: '#cb34f2', K: '#f09de7', L: '#9219b1', M: '#431050' },
    tint: ['H', 'I', 'J', 'K', 'L', 'M'],
    rows: [
      '................',
      '...AAAAAA.......',
      '..ABCBCDCAA.....',
      '..AEFFFFFEEA....',
      '.AGF.....FDDA...',
      '.ADF......FEA...',
      '.ADBA.....FDA...',
      '..ACEA...AAAA...',
      '...ACA...AEDA...',
      '....AGA..FFAA...',
      '....FBAAABDDEF..',
      '....FDAEFDHHIF..',
      '.....FADFDHJJI..',
      '.......AAEIJKL..',
      '.........AFLIM..',
      '................',
    ],
  },
  // Colar · corrente de ouro (arte do jogador)
  colar3: {
    palette: { A: '#40311e', B: '#e6d766', C: '#ffffff', D: '#bb6e2a', E: '#d1bb58', F: '#351b16', G: '#6f3b1d', H: '#351b16', I: '#450d09', J: '#801e17', K: '#f24034', L: '#f0bc9d', M: '#b12319', N: '#501410' },
    tint: ['H', 'I', 'J', 'K', 'L', 'M', 'N'],
    rows: [
      '................',
      '...AAAAAA.......',
      '..ABCBCDCAA.....',
      '..AEFFFFFEEA....',
      '.AGF.....FDDA...',
      '.ADF......FEA...',
      '.ADBA.....FDA...',
      '..ACEA...AAAA...',
      '...ACA...AEDA...',
      '....AGA..FFAA...',
      '....FBAAABDDEH..',
      '....FDAEFDIIJH..',
      '.....FADFDIKKJ..',
      '.......AAEJKLM..',
      '.........AHMJN..',
      '................',
    ],
  },
  // Anel · pedra (arte do jogador)
  anel0: {
    palette: { A: '#402523', B: '#2e4509', C: '#588017', D: '#dcc1a3', E: '#aaf234', F: '#bfa18b', G: '#241414', H: '#d1caba', I: '#b7f09d', J: '#77b119', K: '#385010', L: '#7a7279', M: '#635757', N: '#a59183', O: '#ffffff' },
    tint: ['B', 'C', 'E', 'I', 'J', 'K'],
    rows: [
      '................',
      '................',
      '.....AA.........',
      '...BBCDAAAA.....',
      '...BEECFGHHA....',
      '..ACEIJFGAAHA...',
      '..ADJCKLAAADA...',
      '..GAFLLA.GMFA...',
      '..ALAAA..GMNA...',
      '..AOOM..GMMNG...',
      '..AOOMGGMMNG....',
      '..AHOHMMMNG.....',
      '...AHHDNNG......',
      '....AAGGG.......',
      '................',
      '................',
    ],
  },
  // Anel · cobre (arte do jogador)
  anel1: {
    palette: { A: '#5b2c28', B: '#092745', C: '#174c80', D: '#d7996e', E: '#3494f2', F: '#a9604d', G: '#361414', H: '#dfbda5', I: '#9dadf0', J: '#1965b1', K: '#103050', L: '#6f3b1d', M: '#815553', N: '#ffffff' },
    tint: ['B', 'C', 'E', 'I', 'J', 'K'],
    rows: [
      '................',
      '................',
      '.....AA.........',
      '...BBCDAAAA.....',
      '...BEECFGHHA....',
      '..ACEIJFGAAHA...',
      '..ADJCKFAAADA...',
      '..GAFFFA.GLFA...',
      '..AFAAA..GLMA...',
      '..ANNL..GLLMG...',
      '..ANNLGGLLMG....',
      '..AHNHLLLMG.....',
      '...AHHDMMG......',
      '....AAGGG.......',
      '................',
      '................',
    ],
  },
  // Anel · prata (arte do jogador)
  anel2: {
    palette: { A: '#2b3d3f', B: '#390945', C: '#6b1780', D: '#b3c6da', E: '#cb34f2', F: '#a7b0bc', G: '#292629', H: '#d8c9d7', I: '#f09de7', J: '#9219b1', K: '#431050', L: '#7a7279', M: '#596162', N: '#918790', O: '#ffffff' },
    tint: ['B', 'C', 'E', 'I', 'J', 'K'],
    rows: [
      '................',
      '................',
      '.....AA.........',
      '...BBCDAAAA.....',
      '...BEECFGHHA....',
      '..ACEIJFGAAHA...',
      '..ADJCKLAAADA...',
      '..GAFLLA.GMFA...',
      '..ALAAA..GMNA...',
      '..AOOM..GMMNG...',
      '..AOOMGGMMNG....',
      '..AHOHMMMNG.....',
      '...AHHDNNG......',
      '....AAGGG.......',
      '................',
      '................',
    ],
  },
  // Anel · ouro (arte do jogador)
  anel3: {
    palette: { A: '#40311e', B: '#450d09', C: '#801e17', D: '#d1bb58', E: '#f24034', F: '#bc9e2d', G: '#351b16', H: '#e6d766', I: '#f0bc9d', J: '#b12319', K: '#501410', L: '#b47e19', M: '#351b16', N: '#6f3b1d', O: '#bb6e2a', P: '#ffffff' },
    tint: ['B', 'C', 'E', 'G', 'I', 'J', 'K'],
    rows: [
      '................',
      '................',
      '.....AA.........',
      '...BBCDAAAA.....',
      '...BEECFGHHA....',
      '..ACEIJFGAAHA...',
      '..ADJCKLAAADA...',
      '..MAFLLA.MNFA...',
      '..ALAAA..MNOA...',
      '..APPN..MNNOM...',
      '..APPNMMNNOM....',
      '..AHPHNNNOM.....',
      '...AHHDOOM......',
      '....AAMMM.......',
      '................',
      '................',
    ],
  },
  // Livro (arte do jogador; a capa vermelha ganha a cor da raridade)
  livro: {
    palette: { A: '#45151a', B: '#842929', C: '#9b3535', D: '#c63d3d', E: '#ae963b', F: '#251616', G: '#fcfcfc', H: '#dace72', I: '#612323', J: '#0a0a0a', K: '#3c312e', L: '#ceae9c', M: '#f8d7bf' },
    tint: ['A', 'B', 'C', 'D', 'F', 'I'],
    rows: [
      '................',
      '................',
      '......AAA.......',
      '....AABCDA......',
      '..AABCDDDEA.....',
      '.FBCDDDEGGHF....',
      '.FIDDHGGHHEDF...',
      '.JIBGGHHEDDDDF..',
      '.JIEHHCDDDCCBIF.',
      '..JEEBDDCCBAKLF.',
      '...JEIBCBAALMMF.',
      '....JIIAALMMCJJ.',
      '.....JILMMCJJ...',
      '......JCBJJ.....',
      '.......JJ.......',
      '................',
    ],
  },
  // Pergaminho (arte do jogador; a fita ganha a cor da raridade)
  pergaminho: {
    palette: { A: '#6a4e4c', B: '#ceae9c', C: '#3a2f34', D: '#673d25', E: '#f8d7bf', F: '#ae963b', G: '#f4e8d7', H: '#9c6442', I: '#a33027', J: '#a4897b', K: '#816257', L: '#dace72', M: '#170d0d', N: '#fcfcfc' },
    tint: ['I', 'M'],
    rows: [
      '................',
      '................',
      '................',
      '...........AA...',
      '..........ABBC..',
      '.......DDABEEBC.',
      '......DFABGGEBC.',
      '.....AHIIGGEBJC.',
      '..CCCEGIIFJCCC..',
      '.CAKBGGBDLDDD...',
      '.CJBKBBMDNDHLD..',
      '.CBKKJM.DFNLFD..',
      '.MABJM...DDDD...',
      '..MMM...........',
      '................',
      '................',
    ],
  },
};

// Metal do Colar e do Anel por raridade: cobre, pedra, prata e ouro.
const ITEM_METAL_BY_RARITY = [1, 1, 0, 0, 2, 2, 2, 3, 3, 3];

function itemHexToHsl(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? ((b - r) / d + 2) : ((r - g) / d + 4);
  return [h / 6, s, l];
}

function itemHslToHex(h, s, l) {
  const f = (n) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

// Troca a cor das letras de `tint` pela cor da raridade, mantendo a
// diferença de luz entre elas.
function itemTintedPalette(grid, rarityHex) {
  const tint = grid.tint || [];
  if (!tint.length) return grid.palette;
  const [H, S, L] = itemHexToHsl(rarityHex);
  const mean = tint.reduce((sum, c) => sum + itemHexToHsl(grid.palette[c])[2], 0) / tint.length;
  const palette = { ...grid.palette };
  for (const c of tint) {
    const l = itemHexToHsl(grid.palette[c])[2];
    palette[c] = itemHslToHex(H, S, Math.min(0.97, Math.max(0.03, l + (L - mean))));
  }
  return palette;
}

function itemSpriteKey(item) {
  if (item.kind !== ItemKind.ARTEFATO) return item.slot;
  const art = item.art || 'colar';
  if (art === 'colar' || art === 'anel') return `${art}${ITEM_METAL_BY_RARITY[Rarity.indexOf(item.rarity)] || 0}`;
  return art;
}

const itemSpriteCache = new Map();
// URL do desenho de um item (cacheado por tipo e raridade).
function itemSpriteURL(item) {
  const key = itemSpriteKey(item);
  const cacheKey = `${key}|${item.rarity}`;
  if (itemSpriteCache.has(cacheKey)) return itemSpriteCache.get(cacheKey);
  const grid = ITEM_SPRITE_GRIDS[key];
  if (!grid) return '';
  const palette = itemTintedPalette(grid, rarityColor(item.rarity));
  const url = makeSprite((api) => api.grid(grid.rows, palette)).toDataURL();
  itemSpriteCache.set(cacheKey, url);
  return url;
}

// ---------- Pacotes licenciados (0.9.68) ----------
// Folhas 16x16 compradas pelo jogador, desenhadas por CSS (background-position).
// - Peito (assets/items/peito.png, 9 x 19): cada raridade usa as linhas de um
//   material (couro, couro escuro, tecido azul, bronze, ferro, cobre, aço,
//   ouro, jade e verde); o modelo da linha vem de item.look.
// - Poção (assets/items/pocoes.png, 21 x 15): a coluna é a cor mais próxima
//   da raridade e a linha (o formato do frasco) vem de item.look.
const ITEM_SHEETS = {
  peito: { url: 'assets/items/peito.png', cols: 9, rows: 19 },
  // 0.9.69: Cabeça, Mãos e Pés, da parte do pacote que o jogador reenviou
  // (a imagem veio ampliada ~2,5x e borrada; os pixels 16x16 foram
  // reconstruídos e salvos nesta folha, 16 x 18).
  equip: { url: 'assets/items/equipamentos.png', cols: 16, rows: 18 },
  pocao: { url: 'assets/items/pocoes.png', cols: 21, rows: 15 },
};
const CHEST_ROWS_BY_RARITY = [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9, 10], [11, 12], [13, 14], [15, 16], [17], [18]];
const POTION_COL_BY_RARITY = [1, 8, 11, 13, 6, 16, 4, 18, 10, 20];

// Modelos de Cabeça, Mãos e Pés por raridade: [linha, coluna] na folha
// equip. Raridades baixas usam tecido e couro; as altas, elmos e botas de
// placa (cinza, verde, laranja e ouro) e os elmos com coroa.
const equipRowCols = (row, cols) => cols.map((c) => [row, c]);
const equipRange = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const EQUIP_LOOKS = {
  [EquipSlot.CHAPEU]: [
    equipRowCols(8, equipRange(0, 4)), equipRowCols(8, equipRange(5, 15)), equipRowCols(11, equipRange(0, 15)),
    equipRowCols(5, [0, 1, 7, 8, 14, 15]), equipRowCols(5, [3, 5, 9, 10, 12]), [...equipRowCols(5, [4, 11]), [0, 7]],
    [...equipRowCols(14, [3, 4, 5]), [0, 8]], equipRowCols(0, [9, 10, 14]), equipRowCols(5, [6, 13]), equipRowCols(0, [11, 12, 13, 15]),
  ],
  [EquipSlot.BOTA]: [
    equipRowCols(10, equipRange(0, 4)), equipRowCols(10, equipRange(5, 15)), equipRowCols(13, equipRange(0, 15)),
    equipRowCols(7, [0, 1, 7, 8, 14, 15]), equipRowCols(7, [3, 5, 9, 10, 12]), equipRowCols(7, [4, 11]),
    equipRowCols(7, [2, 0, 14]), equipRowCols(7, [4, 11]), equipRowCols(7, [6, 13]), equipRowCols(7, [6, 13]),
  ],
  // Mãos: o pacote não tem luvas legíveis; fica a luva desenhada.
};

function itemSheetCell(item) {
  const r = Math.max(0, Rarity.indexOf(item.rarity));
  const look = Math.abs(item.look || 0);
  if (item.kind === ItemKind.EQUIPAMENTO && item.slot === EquipSlot.CAMISA) {
    const rows = CHEST_ROWS_BY_RARITY[r];
    const n = rows.length * ITEM_SHEETS.peito.cols;
    const k = look % n;
    return { sheet: ITEM_SHEETS.peito, col: k % ITEM_SHEETS.peito.cols, row: rows[Math.floor(k / ITEM_SHEETS.peito.cols)] };
  }
  const looks = item.kind === ItemKind.EQUIPAMENTO && EQUIP_LOOKS[item.slot] && EQUIP_LOOKS[item.slot][r];
  if (looks) {
    const [row, col] = looks[look % looks.length];
    return { sheet: ITEM_SHEETS.equip, col, row };
  }
  if (item.kind === ItemKind.ARTEFATO && item.art === 'pocao') {
    return { sheet: ITEM_SHEETS.pocao, col: POTION_COL_BY_RARITY[r], row: look % ITEM_SHEETS.pocao.rows };
  }
  return null;
}

// HTML do desenho de um item: <img> dos desenhos próprios ou <span> com o
// pedaço da folha licenciada.
function itemSpriteHTML(item, cls = 'item-sprite') {
  const cell = itemSheetCell(item);
  if (!cell) return `<img class="${cls}" src="${itemSpriteURL(item)}" alt="">`;
  const { sheet, col, row } = cell;
  const x = sheet.cols > 1 ? (col / (sheet.cols - 1)) * 100 : 0;
  const y = sheet.rows > 1 ? (row / (sheet.rows - 1)) * 100 : 0;
  return `<span class="${cls} item-sheet" style="background-image:url(${sheet.url});background-size:${sheet.cols * 100}% ${sheet.rows * 100}%;background-position:${x}% ${y}%"></span>`;
}
