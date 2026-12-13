// Tema Dungeon (0.9.53): chão, caixa, vaso, coluna e moldura do mapa,
// convertidos pixel a pixel das referências do jogador (eram ampliadas 6x).
// Carregado depois de sprites.js (usa makeSprite e SPRITES).

const DUNGEON_GRIDS = {
  // Chão de pedra
  floor: {
    palette: { A: '#75644f', B: '#d2b584', C: '#998d7a', D: '#59463a', E: '#472a24', F: '#170a0a' },
    rows: [
      'ABBBBBBCABBBBDAA',
      'ACCCCCCBACCCCCEA',
      'ACCCCCCBACCCCCAE',
      'FCCCCCCBACCCCCBA',
      'ACCCCCCBACCCCCCB',
      'ACCCCCCAACCCCCCB',
      'ABCCCCABDBCCCCCB',
      'FADDDDEECDEEEEEE',
      'ABBBBBBCDBBBBBBC',
      'ACCCCCCBECCCCCCB',
      'ACCCCCCBECCCCCCB',
      'FCCCCCCBECCCCCCB',
      'ACCCCCCBECCCCCCB',
      'ACCCCCCBDCCCCCCB',
      'ABCCCCCBDBCCCCCB',
      'FDDDDDEEDDDDDDEE',
    ],
  },
  // Caixa (Objeto_Destrutivo)
  block: {
    palette: { A: '#170a0a', B: '#450a21', C: '#80333c', D: '#f07e2c', E: '#d34d32', F: '#561f35', G: '#fcbb40' },
    rows: [
      'AABBBBBBBBBBBBAA',
      'ACDEEEEEEEEEEEFA',
      'ACCDGGGDDGGDDFFA',
      'ACCGEEEEEEDDEFFA',
      'ACCGEEEEEEEDDFFA',
      'ACCGEEEEEEEEDFFA',
      'ACCGDEEEEEEEEFFA',
      'ACCGDDEEEEEEEFFA',
      'ACCGDDDEEEEEEFFA',
      'ACCGDDDDEEEEEFFA',
      'ACCGDDDDDEEEEFFA',
      'ACCDEDDDDDEEEFFA',
      'ACCDCCCCCCCCDFFA',
      'ACGEEEEEEEEEEGFA',
      'BDEEEEEEEEEEEEDB',
      'BBBBBBBBBBBBBBBB',
    ],
  },
  // Vaso (Objeto_Destrutivo)
  pot: {
    palette: { A: '#450a21', B: '#80333c', C: '#000000', D: '#d34d32', E: '#4e1111', F: '#f07e2c', G: '#561f35', H: '#e56b3f', I: '#fab25a', J: '#fff75f' },
    rows: [
      '....AAAAAAAA....',
      '...ABBBBBBBBA...',
      '..ABCCCCCCCCBA..',
      '.ADCCCCCCCCCCDA.',
      '.ADCCCEEEECCCDA.',
      '.ADCCEEEEEECCDA.',
      '.CBFCEEEEEECFBC.',
      '..CBFFFFFFFFBC..',
      '.CGGBBBBBBBBGGC.',
      '.CBGGDDDDDDGGBC.',
      '.CHBDDDDDDDDBHC.',
      '.CHHIJJDDJJIHHC.',
      '.CBIIBJJJJBIIBC.',
      '..CBBDDDDDDBBC..',
      '...CBBDDDDBBC...',
      '....CCCCCCCC....',
    ],
  },
  // Coluna de pedra (Objeto_Parede), recortada da moldura
  pillar: {
    palette: { A: '#f7bf82', B: '#877569', C: '#331d1d', D: '#4c352d', E: '#624d46', F: '#170a0a' },
    rows: [
      'ABBAAAAAABABBBBB',
      'CCDDDCCDCCCCCCCD',
      'EEEBBBECEEEBBBEC',
      'EEEEBBBDEEEEBBBD',
      'EEEEEEEFEEEEEECE',
      'DDCCCCFDFFFCCCCD',
      'EEBBBBBAABEDEBBB',
      'BEEEEEEEBBBEDEEE',
      'EDEEEEEEEEBEFDEE',
      'DCDCCCCFFFFFDCCC',
      'ECEEBBBECEEBBAAE',
      'ECEEEEEBDEEEEEEB',
      'CFDEEEEEDDDDDDDD',
      'DDFFDDCFFFFCCCCC',
      'DCCBBCCCCDEBBDEE',
      'CCDEEDCCCCEEBBCC',
    ],
  },
  // Moldura: canto de cima à esquerda
  frameCorner: {
    palette: { A: '#877569', B: '#331d1d', C: '#f7bf82', D: '#4c352d', E: '#624d46', F: '#170a0a' },
    rows: [
      'ABAACCCAAAACCCCC',
      'DCCBBEEBDBDDDBBD',
      'CCBBDBEEEEEAAAEB',
      'CBEDBAAEDEEEAAAD',
      'CEDBCCBAEEEEEEEF',
      'CEDCCABAADBBBBFD',
      'CEBAAEDEEEAAAAAC',
      'CCBEEBCCDEEEEEEE',
      'ACEBBCCAEDEEEEEE',
      'CAEBBCCADBDBBBBF',
      'AEBEBAAEBBEEAAAE',
      'ADCAEBBBBBEEEEEA',
      'ADCCEDBEDFDEEEEE',
      'ABDADAEBBDFFDDBF',
      'ABEEACEBBBBAABBB',
      'ABEDEEDBBBDEEDBB',
    ],
  },
  // Moldura: lado de cima
  frameTop: {
    palette: { A: '#f7bf82', B: '#877569', C: '#624d46', D: '#331d1d', E: '#4c352d', F: '#170a0a' },
    rows: [
      'ABBAAAAAABABBBBB',
      'CDEEEDDEDDDDDDDE',
      'ECCBBACDBBBAAABD',
      'DCCCBBBEBBBBAAAE',
      'BCCCCCCFCCCCCCDC',
      'EEDDDDFEFFFDDDDE',
      'ECBACBAAABCECBBB',
      'BCACBBBAAABCEBBB',
      'ECCECCCCEEEEFCCC',
      'EDEDDDDFFFFFEDDD',
      'EDCBBAABDCCCBBAC',
      'DDBBBBAAECCCCBBB',
      'EFECCCCCEEEEEEEE',
      'EEFFEEDFFFFDDDDD',
      'DDDBBDDDDECBBECC',
      'DDECCEDDDDCCBBDD',
    ],
  },
  // Moldura: lado esquerdo
  frameLeft: {
    palette: { A: '#f7bf82', B: '#331d1d', C: '#877569', D: '#624d46', E: '#4c352d', F: '#170a0a' },
    rows: [
      'ABCBDEDCB.......',
      'ADBCCECCB.......',
      'ACBCDEDDB.......',
      'ACDBBEDFB.......',
      'AACCDEFFB.......',
      'AACCCEEDB.......',
      'CCCDCEDCB.......',
      'CDEBEEDFB.......',
      'AECECEBEB.......',
      'CBCCDEDDB.......',
      'CBDCEECEF.......',
      'CBDBBDEFE.......',
      'CDABDCEDE.......',
      'CAAEDCEDE.......',
      'AACCBDEFB.......',
      'CCCDBEFEB.......',
    ],
  },
};

const DUNGEON_SPRITES = {};
for (const [key, { palette, rows }] of Object.entries(DUNGEON_GRIDS)) {
  DUNGEON_SPRITES[key] = makeSprite((api) => api.grid(rows, palette));
}

// Coluna: as pedras da moldura com contorno escuro e sombra embaixo, para
// parecer um bloco em pé.
DUNGEON_SPRITES.wall = makeSprite(({ g }) => {
  g.drawImage(DUNGEON_SPRITES.pillar, 0, 0);
  g.fillStyle = '#170a0a';
  g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1); g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16);
  g.fillStyle = 'rgba(255, 220, 160, 0.35)';
  g.fillRect(1, 1, 14, 1);
  g.fillStyle = 'rgba(0, 0, 0, 0.35)';
  g.fillRect(1, 13, 14, 2);
});

// Moldura do mapa (border-image 9 fatias): o canto, o lado de cima e o lado
// esquerdo; os outros lados são os mesmos, espelhados. A parede de cima tem
// 16 px e a do lado só 9 px (como na referência do Dungeon). Também usada
// pelos temas Armazém (0.9.57) e Santuário (0.9.58, mais grossa: 16 e 24 px).
const MAP_FRAME_SIDE = 9;
function buildMapFrame({ frameCorner: C, frameTop: T, frameLeft: L }, side = MAP_FRAME_SIDE, top = 16) {
  const S = side;
  const TH = top;
  const TW = T.width; // largura do pedaço do meio (16 ou 32)
  const c = document.createElement('canvas');
  c.width = S * 2 + TW;
  c.height = TH * 2 + 16;
  const g = c.getContext('2d');
  // Recorte (sx, sy, w, h) de `img` em (x, y), espelhado se preciso.
  const put = (img, sx, sy, w, h, x, y, flipX, flipY) => {
    g.save();
    g.translate(x + (flipX ? w : 0), y + (flipY ? h : 0));
    g.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    g.drawImage(img, sx, sy, w, h, 0, 0, w, h);
    g.restore();
  };
  const R = S + TW; // x do lado direito
  const B = TH + 16; // y de baixo
  put(C, 0, 0, S, TH, 0, 0, false, false); put(T, 0, 0, TW, TH, S, 0, false, false); put(C, 0, 0, S, TH, R, 0, true, false);
  put(L, 0, 0, S, 16, 0, TH, false, false); put(L, 0, 0, S, 16, R, TH, true, false);
  put(C, 0, 0, S, TH, 0, B, false, true); put(T, 0, 0, TW, TH, S, B, false, true); put(C, 0, 0, S, TH, R, B, true, true);
  return c.toDataURL();
}
document.documentElement.style.setProperty('--dungeon-frame', `url(${buildMapFrame(DUNGEON_SPRITES)})`);
