// Sprites dos itens (0.9.65): pixel art 16x16 desenhada no estilo dos
// pacotes de ícones que o jogador enviou (contorno escuro, cores chapadas,
// luz e sombra). Equipamentos: Chapéu de Mago, Peitoral de ferro, Luva e
// Bota de metal. Artefatos: Colar, Anel, Pergaminho, Livro e Poção; neles as letras R/S/T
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
  // Peitoral: armadura de ferro (0.9.66)
  camisa: {
    palette: { K: '#1a1420', A: '#eef3f6', B: '#c0cad0', C: '#929ca4', D: '#646c74', E: '#40464e', Y: '#f8d23a' },
    rows: [
      '................',
      '..KKKK....KKKK..',
      '.KABBCKKKKKCBBK.',
      'KABBCCKDDDKCCBDK',
      'KBBCCDKADCKDCCDK',
      'KBCCDKABBACKDCDK',
      '.KDDKABBACCDKDK.',
      '..KKKABBACCDKK..',
      '...KABBBACCDK...',
      '...KDDDDDDDDK...',
      '...KABBBACCDK...',
      '...KDDDDDDDDK...',
      '...KABBBACCDK...',
      '....KDDDDDDK....',
      '.....KKKKKK.....',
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
  // Bota de metal (0.9.66)
  bota: {
    palette: { K: '#1a1420', A: '#eef3f6', B: '#c0cad0', C: '#929ca4', D: '#646c74', E: '#40464e', Y: '#f8d23a' },
    rows: [
      '................',
      '.....KKKKKK.....',
      '.....KABBCK.....',
      '.....KDDDDK.....',
      '.....KABCDK.....',
      '.....KBBCDK.....',
      '.....KBBCDKK....',
      '.....KBBCCDDK...',
      '....KABBCCCDDKK.',
      '....KBBCCCCCCDDK',
      '....KBCCCCCCCCDK',
      '....KDDDDDDDDDDK',
      '....KEEEEEEEEEEK',
      '....KKKKKKKKKKKK',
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
  // Anel de ouro, com a gema na cor da raridade (0.9.66)
  anel: {
    palette: { K: '#1a1420', Y: '#f8d23a', W: '#fff4a8', Z: '#c08a10', X: '#7a5408' },
    rows: [
      '................',
      '......KKKK......',
      '.....KSWRTK.....',
      '.....KSRRTK.....',
      '....KKKTTKKK....',
      '...KYWYKKYYZK...',
      '..KYWYK..KYZZK..',
      '..KYYK....KYZK..',
      '..KYYK....KYZK..',
      '..KYYK....KYZK..',
      '..KYZYK..KYZXK..',
      '...KZZZKKZZXK...',
      '....KKZZZXKK....',
      '......KKKK......',
      '................',
      '................',
    ],
  },
  // Pergaminho enrolado, com a fita na cor da raridade (0.9.66)
  pergaminho: {
    palette: { K: '#1a1420', P: '#f6d8a8', Q: '#dcae74', O: '#8a5a2c' },
    rows: [
      '................',
      '.KKK.......KK...',
      'KPPPKK....KSK...',
      'KPPPPPK..KSRK...',
      'KQPPPPPK.KSRK...',
      '.KQQPPPPKSRK....',
      '..KKQPPPSRTK....',
      '....KQSRRTPK....',
      '....KSRRTPPPK...',
      '...KSRKKKPPPPK..',
      '..KSRK...KPPPPK.',
      '.KRTK.....KQPPOK',
      '.KTK.......KQOOK',
      '..K.........KKK.',
      '................',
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
