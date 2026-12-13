// Sprites dos itens (0.9.65): pixel art 16x16 desenhada no estilo dos
// pacotes de ícones que o jogador enviou (contorno escuro, cores chapadas,
// luz e sombra). Equipamentos: Chapéu de Mago, Armadura de Couro, Luva e
// Bota. Artefatos: Colar, Pergaminho, Livro e Poção; neles as letras R/S/T
// recebem a cor da raridade (média, clara e escura).

const ITEM_SPRITE_GRIDS = {
  // Chapéu de Mago
  chapeu: {
    palette: { K: '#1a1420', P: '#7a3fc0', Q: '#a86ae8', U: '#4e2384', Y: '#f8d23a', Z: '#c08a10', W: '#f3e9ff' },
    rows: [
      '................',
      '.........KK.....',
      '........KQPK....',
      '.......KQPPUK...',
      '.......KQPUK....',
      '......KQPPUK....',
      '......KQPPPUK...',
      '.....KQPWPPUK...',
      '.....KQPPPPPUK..',
      '....KKYYYYYYZKK.',
      '..KKQZYYYYYYZUKK',
      '.KQQPPPPPPPPPPUK',
      'KQPPPPPPPPPPPPPU',
      '.KUUUUUUUUUUUUK.',
      '..KKKKKKKKKKKK..',
      '................',
    ],
  },
  // Armadura de Couro
  camisa: {
    palette: { K: '#1a1420', B: '#9a5a2a', C: '#c27a3a', D: '#6a3a18', E: '#4a2810', G: '#d8a050', Y: '#e8c050' },
    rows: [
      '................',
      '..KKKK....KKKK..',
      '.KCBBDKKKKDBBCK.',
      'KCBBBBDGGDBBBBDK',
      'KCBBBBBDDBBBBBDK',
      'KCCBBBBYYBBBBDDK',
      '.KKCBBBBBBBBDKK.',
      '..KCBBBBBBBBDK..',
      '..KCBDDDDDDBDK..',
      '..KCBBBYYBBBDK..',
      '..KCBBBBBBBBDK..',
      '..KCBBBBBBBBDK..',
      '..KCBBBBBBBBDK..',
      '..KCEEEEEEEEDK..',
      '..KKKKKKKKKKKK..',
      '................',
    ],
  },
  // Luva de couro
  luva: {
    palette: { K: '#1a1420', B: '#9a5a2a', C: '#c27a3a', D: '#6a3a18', G: '#d8a050', Y: '#e8c050', E: '#4a2810' },
    rows: [
      '................',
      '.....K.K.K......',
      '....KCKCKCK.....',
      '....KCKCKCKK....',
      '....KCBCBCBCK...',
      '....KCBBBBBCK...',
      '..KKKCBBBBBBK...',
      '.KCCKCBBBBBDK...',
      '.KCBBCBBBBBDK...',
      '..KCBBBBBBDDK...',
      '...KCBBBBBDK....',
      '...KYYYYYYYK....',
      '...KGGGGGGDK....',
      '...KDDDDDDEK....',
      '...KKKKKKKKK....',
      '................',
    ],
  },
  // Bota de couro
  bota: {
    palette: { K: '#1a1420', B: '#9a5a2a', C: '#c27a3a', D: '#6a3a18', E: '#4a2810', G: '#d8a050', Y: '#e8c050' },
    rows: [
      '................',
      '....KKKKKKK.....',
      '....KGGGGGDK....',
      '....KCBBBBDK....',
      '....KCBBBBDK....',
      '....KYYYYYYK....',
      '....KCBBBBDK....',
      '....KCBBBBDK....',
      '....KCBBBBBKK...',
      '....KCBBBBBBDKK.',
      '...KCBBBBBBBBDDK',
      '...KCBBBBBBBBBDK',
      '...KEEEEEEEEEEEK',
      '...KKKKKKKKKKKK.',
      '................',
      '................',
    ],
  },
  // Colar (a gema tem a cor da raridade)
  colar: {
    palette: { K: '#1a1420', Y: '#f8d23a', Z: '#c08a10' },
    rows: [
      '................',
      '...KKK....KKK...',
      '..KYZK....KZYK..',
      '..KYK......KYK..',
      '..KYK......KYK..',
      '..KZYK....KYZK..',
      '...KZYK..KYZK...',
      '....KZYKKYZK....',
      '.....KZYYZK.....',
      '.....KKKKKK.....',
      '....KSSRRTK.....',
      '....KSWRRTK.....',
      '....KRRRRTK.....',
      '.....KRTTK......',
      '......KKK.......',
      '................',
    ],
  },
  // Pergaminho (fita na cor da raridade)
  pergaminho: {
    palette: { K: '#1a1420', P: '#f2dcb0', Q: '#d8b884', O: '#a8804c', X: '#4a2a1a' },
    rows: [
      '................',
      '..KKKKKKKKKKK...',
      '.KPPQQQQQQQPPK..',
      '.KOKPPPPPPPPOK..',
      '..KQPPXXXXPPQK..',
      '..KQPPPPPPPPQK..',
      '..KQPXXXXXPPQK..',
      '..KQPPPPPPPPQK..',
      '..KQPXXXXPPPQK..',
      '..KSSSSSSSSTQK..',
      '..KRRRRRRRRTQK..',
      '..KQPPPRTPPPQK..',
      '.KPPQQRKRTQPPK..',
      '.KOKKKKKKKKKOK..',
      '..KK........K...',
      '................',
    ],
  },
  // Livro (capa na cor da raridade)
  livro: {
    palette: { K: '#1a1420', P: '#f2ead8', Q: '#c8bca0', Y: '#f8d23a', Z: '#c08a10' },
    rows: [
      '................',
      '...KKKKKKKKKK...',
      '..KSSSSSSSSSRK..',
      '..KSRRRRRRRRTK..',
      '..KSRRYYYYRRTK..',
      '..KSRRYRRYRRTK..',
      '..KSRRYYYYRRTK..',
      '..KSRRRRRRRRTK..',
      '..KSRRRRRRRRTK..',
      '..KSRRRRRRRRTK..',
      '..KSRRRRRRRRTK..',
      '..KTTTTTTTTTTK..',
      '..KKPPPPPPPPPK..',
      '...KQQQQQQQQK...',
      '...KKKKKKKKKK...',
      '................',
    ],
  },
  // Poção (líquido na cor da raridade)
  pocao: {
    palette: { K: '#1a1420', C: '#b8865a', D: '#7a5230', G: '#d8eef4', H: '#ffffff', J: '#9cc6d2' },
    rows: [
      '................',
      '......KKKK......',
      '......KCDK......',
      '......KKKK......',
      '.......KGK......',
      '.......KGK......',
      '.....KKGGJKK....',
      '....KGGGGGGJK...',
      '...KGHSSRRRRJK..',
      '...KGSSRRRRRTK..',
      '...KGSRRRRRRTK..',
      '...KGRRRRRRTTK..',
      '....KRRRRRTTK...',
      '.....KKKKKKK....',
      '................',
      '................',
    ],
  },
};

function itemMix(hex, target, k) {
  const a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(target.slice(i, i + 2), 16));
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
}

const itemSpriteCache = new Map();
// URL do desenho de um item (cacheado por tipo e raridade).
function itemSpriteURL(item) {
  const key = item.kind === ItemKind.ARTEFATO ? (item.art || 'colar') : item.slot;
  const rarity = item.rarity;
  const cacheKey = `${key}|${rarity}`;
  if (itemSpriteCache.has(cacheKey)) return itemSpriteCache.get(cacheKey);
  const grid = ITEM_SPRITE_GRIDS[key];
  if (!grid) return '';
  const rc = rarityColor(rarity);
  const palette = { W: '#ffffff', ...grid.palette, R: rc, S: itemMix(rc, '#ffffff', 0.45), T: itemMix(rc, '#140a28', 0.4) };
  const url = makeSprite((api) => api.grid(grid.rows, palette)).toDataURL();
  itemSpriteCache.set(cacheKey, url);
  return url;
}
