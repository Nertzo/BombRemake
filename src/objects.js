// Definição dos objetos (obstáculos) que podem ocupar uma célula do mapa.

const ObjectType = Object.freeze({
  PAREDE: 'Objeto_Parede',
  DESTRUTIVO: 'Objeto_Destrutivo',
  BAU_MADEIRA: 'Objeto_BauDeMadeira',
  BAU_FERRO: 'Objeto_BauDeFerro',
  BAU_OURO: 'Objeto_BauDeOuro',
  BAU_DIAMANTE: 'Objeto_BauDeDiamante',
  BAU_ARCO_IRIS: 'Objeto_BauArco-Íris',
  JAULA: 'Objeto_Jaula',
});

// Como um personagem pode passar por um objeto.
const Passage = Object.freeze({
  NUNCA: 'nunca',                   // impossível atravessar, de qualquer forma
  COM_HABILIDADE: 'com_habilidade', // não atravessável, a não ser com alguma habilidade
});

const Category = Object.freeze({
  PAREDE: 'parede',
  DESTRUTIVO: 'destrutivo',
  BAU: 'bau',
  JAULA: 'jaula',
});

// hpOptions: valores de vida possíveis para o tipo (null = indestrutível).
// rarity: só para baús, de 1 (mais comum) a 5 (mais raro).
// coins: moedas que caem na carteira quando o objeto é destruído.
const OBJECT_DEFS = Object.freeze({
  [ObjectType.PAREDE]: {
    category: Category.PAREDE,
    passage: Passage.NUNCA,
    destructible: false,
    hpOptions: null,
  },
  [ObjectType.DESTRUTIVO]: {
    category: Category.DESTRUTIVO,
    passage: Passage.COM_HABILIDADE,
    destructible: true,
    hpOptions: [10, 30, 100],
    coins: 0.01,
  },
  [ObjectType.BAU_MADEIRA]: {
    category: Category.BAU, rarity: 1,
    passage: Passage.COM_HABILIDADE, destructible: true, hpOptions: [20], coins: 0.5,
  },
  [ObjectType.BAU_FERRO]: {
    category: Category.BAU, rarity: 2,
    passage: Passage.COM_HABILIDADE, destructible: true, hpOptions: [50], coins: 1,
  },
  [ObjectType.BAU_OURO]: {
    category: Category.BAU, rarity: 3,
    passage: Passage.COM_HABILIDADE, destructible: true, hpOptions: [250], coins: 5,
  },
  [ObjectType.BAU_DIAMANTE]: {
    category: Category.BAU, rarity: 4,
    passage: Passage.COM_HABILIDADE, destructible: true, hpOptions: [500], coins: 10,
  },
  [ObjectType.BAU_ARCO_IRIS]: {
    category: Category.BAU, rarity: 5,
    passage: Passage.COM_HABILIDADE, destructible: true, hpOptions: [1000], coins: 50,
  },
  [ObjectType.JAULA]: {
    category: Category.JAULA,
    passage: Passage.COM_HABILIDADE,
    destructible: true,
    hpOptions: [150],
    coins: 0, // jaula não dá moedas
  },
});

function getObjectDef(type) {
  const def = OBJECT_DEFS[type];
  if (!def) throw new Error(`Tipo de objeto desconhecido: ${type}`);
  return def;
}

// Cria uma instância de objeto para colocar no mapa.
// hp: obrigatório só quando o tipo tem mais de uma opção de vida (Objeto_Destrutivo).
function createObject(type, hp) {
  const def = getObjectDef(type);
  if (!def.destructible) return { type, hp: null, maxHp: null };

  const maxHp = hp ?? (def.hpOptions.length === 1 ? def.hpOptions[0] : undefined);
  if (!def.hpOptions.includes(maxHp)) {
    throw new Error(`${type} aceita vida ${def.hpOptions.join(', ')}; recebeu ${hp}`);
  }
  return { type, hp: maxHp, maxHp };
}
