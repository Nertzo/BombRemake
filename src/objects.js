// Definição dos objetos (obstáculos) que podem ocupar uma célula do mapa.

const ObjectType = Object.freeze({
  PAREDE: 'Objeto_Parede',
  DESTRUTIVO: 'Objeto_Destrutivo',
  BAU_TIER01: 'BauTier01', // antigo Objeto_BauDeMadeira
  BAU_TIER02: 'BauTier02', // antigo Objeto_BauDeFerro
  BAU_TIER03: 'BauTier03', // antigo Objeto_BauDeOuro
  BAU_TIER04: 'BauTier04', // antigo Objeto_BauDeDiamante
  BAU_TIER05: 'BauTier05', // Baú Lendário (antigo Objeto_BauArco-Íris)
  JAULA: 'Objeto_Jaula',
});

// Baús do modo Aventura (0.9.52): já têm sprite e nome, mas ainda não têm
// regras (vida, prêmio) nem aparecem no mapa. Ficam fora de ObjectType para
// o gerador e as contagens do modo Tesouro não os verem.
const AdventureChestType = Object.freeze({
  VERMELHO: 'BauVermelho',
  AZUL: 'BauAzul',
  VERDE: 'BauVerde',
  CHEFAO: 'BauChefao',
});

const CHEST_NAMES_SHORT = Object.freeze({
  BauTier01: 'Baú de Madeira',
  BauTier02: 'Baú de Ferro',
  BauTier03: 'Baú de Ouro',
  BauTier04: 'Baú de Diamante',
  BauTier05: 'Baú Lendário',
  BauVermelho: 'Baú Vermelho',
  BauAzul: 'Baú Azul',
  BauVerde: 'Baú Verde',
  BauChefao: 'Baú de Chefão',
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
// 0.9.39: baús dão 4x mais (2 · 4 · 20 · 40 · 200) para acelerar o começo.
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
    hpOptions: [1], // 0.8.4v: qualquer explosão destrói (0.9.81: a vida cresce +1% por mapa concluído)
    coins: 0, // blocos não dão moedas
  },
  [ObjectType.BAU_TIER01]: {
    category: Category.BAU, rarity: 1,
    passage: Passage.COM_HABILIDADE, destructible: true, hpOptions: [20], coins: 2,
  },
  [ObjectType.BAU_TIER02]: {
    category: Category.BAU, rarity: 2,
    passage: Passage.COM_HABILIDADE, destructible: true, hpOptions: [50], coins: 4,
  },
  [ObjectType.BAU_TIER03]: {
    category: Category.BAU, rarity: 3,
    passage: Passage.COM_HABILIDADE, destructible: true, hpOptions: [250], coins: 20,
  },
  [ObjectType.BAU_TIER04]: {
    category: Category.BAU, rarity: 4,
    passage: Passage.COM_HABILIDADE, destructible: true, hpOptions: [500], coins: 40,
  },
  [ObjectType.BAU_TIER05]: {
    category: Category.BAU, rarity: 5,
    passage: Passage.COM_HABILIDADE, destructible: true, hpOptions: [1000], coins: 200,
  },
  // Baú Vermelho (0.9.92): aparece no Caça ao Tesouro (5% por mapa, no máximo
  // 1) e dá uma Chave Vermelha, que paga uma partida do Modo Aventura.
  [AdventureChestType.VERMELHO]: {
    category: Category.BAU, rarity: 3,
    passage: Passage.COM_HABILIDADE, destructible: true, hpOptions: [850], coins: 0, redKey: true,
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

// Nomes antigos dos baús (saves antigos) -> nomes novos.
const LEGACY_OBJECT_TYPES = Object.freeze({
  'Objeto_BauDeMadeira': ObjectType.BAU_TIER01,
  'Objeto_BauDeFerro': ObjectType.BAU_TIER02,
  'Objeto_BauDeOuro': ObjectType.BAU_TIER03,
  'Objeto_BauDeDiamante': ObjectType.BAU_TIER04,
  'Objeto_BauArco-Íris': ObjectType.BAU_TIER05,
});

// Baús e jaulas são os alvos do mapa: quando acabam, o mapa reseta.
function isPriorityObject(obj) {
  const { category } = getObjectDef(obj.type);
  return category === Category.BAU || category === Category.JAULA;
}
