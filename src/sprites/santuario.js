// Tema Santuário (0.9.58): pedra lilás, vasos, colunas quebradas e um canal
// de água com vitórias-régias em volta do mapa. Redesenhado à mão em pixel
// art a partir das referências do jogador. Carregado depois de armazem.js
// (usa makeGridSprite e buildMapFrame).

const SANTUARIO_GRIDS = {
  // Chão de lajotas lilás
  floor: {
    palette: { K: '#2b2440', D: '#5a4f7a', E: '#6e6392', M: '#8a7fb0', N: '#958bbb', L: '#b3a9d6' },
    rows: [
      'LMMMMMMMMMMMMMMD',
      'MNNNNNNNNNNNNNED',
      'MNEEEEEEEEEEEEED',
      'MNEEEEEENEEEEEED',
      'MNEEEEEEEEEEEEED',
      'MNEENEEEEEEEEEED',
      'MNEEEEEEEEEEEEED',
      'MNEEEEEEEEEENEED',
      'MNEEEEEEEEEEEEED',
      'MNEEEEEEEEEEEEED',
      'MNEEEEENEEEEEEED',
      'MNEEEEEEEEEEEEED',
      'MNEEEEEEEEEEEEED',
      'MNEEEEEEEEEEEEED',
      'MEDDDDDDDDDDDDDD',
      'DDDDDDDDDDDDDDDK',
    ],
  },
  // Vaso de pedra com grama (Objeto_Destrutivo)
  vase: {
    palette: { K: '#2b2440', D: '#5a4f7a', E: '#6e6392', M: '#8a7fb0', L: '#b3a9d6', H: '#d9d3f0', W: '#f1eeff', g: '#2f5a1a', h: '#5aa02e', i: '#8fd056' },
    rows: [
      '................',
      '.....KKKKKK.....',
      '....KHWWWWHK....',
      '....KLHHHHLK....',
      '.....KMDDMK.....',
      '....KLLHHLLK....',
      '...KLHWWHHLMK...',
      '..KLHHWHHLLMDK..',
      '..KLHHHLLLMMDK..',
      '..KDEEEEEEEEDK..',
      '..KLLHHLLLMMDK..',
      '..KMLLLLLMMMDK..',
      '...KMMMMMMMDK...',
      '..h.KDEEEEDK.h..',
      '.hiKKDDDDDDKKih.',
      'ghihKKKKKKKKhihg',
    ],
  },
  // Coluna de pedra quebrada (Objeto_Parede)
  pillar: {
    palette: { K: '#2b2440', D: '#5a4f7a', E: '#6e6392', M: '#8a7fb0', L: '#b3a9d6', H: '#d9d3f0', W: '#f1eeff' },
    rows: [
      '.KKKK...KKKKKK..',
      'KHWWHK.KHHWWLMK.',
      'KHHHLLKLHHHLLMDK',
      'KLHHHLLLHHLLMMDK',
      'KDLLLLLLLLLLMDDK',
      '.KDEEEEEEEEEEDK.',
      '.KLDHLDHLDHLMDK.',
      '.KLDHLDHLDHLMDK.',
      '.KLDHLDHLDHLMDK.',
      '.KLDHLDHLDHLMDK.',
      '.KLDHLDHLDHLMDK.',
      '.KLDHLDHLDHLMDK.',
      '.KMDLMDLMDLMDDK.',
      'KHHHHHHHHHHHHHLK',
      'KLMMMMMMMMMMMMDK',
      '.KKKKKKKKKKKKKK.',
    ],
  },
  // Moldura: tijolos lilás e canal de água em cima (32x24, com vitória-régia)
  frameTop: {
    palette: { K: '#2b2440', D: '#5a4f7a', E: '#6e6392', M: '#8a7fb0', L: '#b3a9d6', H: '#d9d3f0', W: '#f1eeff', a: '#0b4a63', b: '#1786a6', c: '#22b4d4', d: '#3fd0e8', e: '#9cf0fa', g: '#2f5a1a', h: '#5aa02e', i: '#8fd056' },
    rows: [
      'LWLLLLLDHWHHHHHDHWHHHHHDLWLLLLLD',
      'LLLLLLLDHHHHHHHDHHHHHHHDLLLLLLLD',
      'MMMMMMMDMMMMMMMDMMMMMMMDMMMMMMMD',
      'DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD',
      'LLLDHWHHHHHDLWLLLLLDHWHHHHHDHWHH',
      'LLLDHHHHHHHDLLLLLLLDHHHHHHHDHHHH',
      'MMMDMMMMMMMDMMMMMMMDMMMMMMMDMMMM',
      'DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD',
      'LWLLLLLDHWHHHHHDLWLLLLLDLWLLLLLD',
      'LLLLLLLDHHHHHHHDLLLLLLLDLLLLLLLD',
      'MMMMMMMDMMMMMMMDMMMMMMMDMMMMMMMD',
      'DDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD',
      'KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK',
      'EEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE',
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      'ccccccceccdccdcccccdccccccccccec',
      'eccdccdccccedcdccdccchhdcdccdccc',
      'cccceccdccdcccccdccchiihdccdcccc',
      'ccddccccdcccccccccceghhgcdcccccd',
      'cccccccccccceccdccdccggedcdccdcc',
      'ccdccdcccccdcccceccdccdcccccdccc',
      'ccceccdcedcdccddccccdcccccccccce',
      'cdcccccdcccccccccccccccceccdccdc',
    ],
  },
  // Moldura: canto de cima à esquerda (16x24)
  frameCorner: {
    palette: { K: '#2b2440', D: '#5a4f7a', E: '#6e6392', M: '#8a7fb0', L: '#b3a9d6', H: '#d9d3f0', W: '#f1eeff', a: '#0b4a63', b: '#1786a6', c: '#22b4d4', d: '#3fd0e8', e: '#9cf0fa' },
    rows: [
      'LWLLLLLDLWLLLLLD',
      'LLLLLLLDLLLLLLLD',
      'MMMMMMMDMMMMMMMD',
      'DDDDDDDDDDDDDDDD',
      'LLLDHWHHHHHDLWLL',
      'LLLDHHHHHHHDLLLL',
      'MMMDMMMMMMMDMMMM',
      'DDDDDDDDDDDDDDDD',
      'LWLLLLLDHWHHHHHD',
      'LLLLLLLDHHHHHHHD',
      'MMMMMMMDMMMMMMMD',
      'DDDDDDDDDDDDDDDD',
      'LLLDLWLKEKKKKKKK',
      'LLLDLLLKEEEEEEEE',
      'MMMDMMMKEabaaaaa',
      'DDDDDDDKEabbbbbb',
      'LWLLLLLKEabccdcc',
      'LLLLLLLKEabedcdc',
      'MMMMMMMKEabccccc',
      'DDDDDDDKEabccccc',
      'LLLDLWLKEabceccd',
      'LLLDLLLKEabdcccc',
      'MMMDMMMKEabdccdd',
      'DDDDDDDKEabccccc',
    ],
  },
  // Moldura: tijolos e canal do lado (16x16, com vitória-régia)
  frameLeft: {
    palette: { K: '#2b2440', D: '#5a4f7a', E: '#6e6392', M: '#8a7fb0', L: '#b3a9d6', H: '#d9d3f0', W: '#f1eeff', a: '#0b4a63', b: '#1786a6', c: '#22b4d4', d: '#3fd0e8', e: '#9cf0fa', g: '#2f5a1a', h: '#5aa02e', i: '#8fd056' },
    rows: [
      'HWHHHHHKEabcdccc',
      'HHHHHHHKEabccccc',
      'MMMMMMMKEabccedc',
      'DDDDDDDKEabceccd',
      'HHHDLWLKEabccdcc',
      'HHHDLLLKEabccced',
      'MMMDMMMKEabchhcc',
      'DDDDDDDKEabhiihc',
      'HWHHHHHKEabghhge',
      'HHHHHHHKEabcggdc',
      'MMMMMMMKEabedcdc',
      'DDDDDDDKEabccccc',
      'HHHDLWLKEabcccec',
      'HHHDLLLKEabccccc',
      'MMMDMMMKEabdcdcc',
      'DDDDDDDKEabcdccd',
    ],
  },
};

const SANTUARIO_SPRITES = {};
for (const [key, grid] of Object.entries(SANTUARIO_GRIDS)) SANTUARIO_SPRITES[key] = makeGridSprite(grid);

// Moldura mais grossa que a dos outros temas: 16 px dos lados e 24 em cima
// e embaixo, para caber o canal de água.
document.documentElement.style.setProperty('--santuario-frame', `url(${buildMapFrame(SANTUARIO_SPRITES, 16, 24)})`);
