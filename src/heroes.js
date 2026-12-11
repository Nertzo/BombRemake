// Definição dos personagens (heróis): atributos, raridade e habilidades.

const Rarity = Object.freeze([
  'Comum',
  'Raro',
  'Super Raro',
  'Épico',
  'Lendário',
  'Super Lendário',
  'Mega',
  'Super Mega',
  'Místico',
  'Super Místico',
]);

// Chance de cada raridade ao sortear um herói (Loja e Jaula usam a mesma tabela).
// A soma dá 100,025%; o sorteio é proporcional, então a diferença é desprezível.
const RARITY_CHANCES = Object.freeze([
  { rarity: 'Comum', chance: 82.858 },
  { rarity: 'Raro', chance: 10.36 },
  { rarity: 'Super Raro', chance: 5.18 },
  { rarity: 'Épico', chance: 1.04 },
  { rarity: 'Lendário', chance: 0.52 },
  { rarity: 'Super Lendário', chance: 0.04 },
  { rarity: 'Mega', chance: 0.015 },
  { rarity: 'Super Mega', chance: 0.007 },
  { rarity: 'Místico', chance: 0.003 },
  { rarity: 'Super Místico', chance: 0.002 },
]);

function rollRarity(rng = Math.random) {
  const total = RARITY_CHANCES.reduce((sum, r) => sum + r.chance, 0);
  let roll = rng() * total;
  for (const r of RARITY_CHANCES) {
    roll -= r.chance;
    if (roll < 0) return r.rarity;
  }
  return RARITY_CHANCES[0].rarity;
}

// Upgrade de herói: começa no nível 1 e pode evoluir até o nível 10.
// Cada upgrade custa 3 moedas e dá +1 de Poder.
const HERO_MAX_LEVEL = 10;
const HERO_UPGRADE_COST = 3;
const HERO_UPGRADE_POWER = 1;

// Limites gerais de cada atributo (o maior valor possível em qualquer raridade).
// Poder vai até 39: 30 do Super Místico + 9 upgrades.
const ATTRIBUTES = Object.freeze({
  poder:      { label: 'Poder',      min: 1, max: 30 + (HERO_MAX_LEVEL - 1) * HERO_UPGRADE_POWER }, // dano da bomba
  velocidade: { label: 'Velocidade', min: 1, max: 30 }, // velocidade de locomoção
  // Estamina define o tamanho da Bateria: 1 de Estamina = 50 de Energia.
  estamina:   { label: 'Estamina',   min: 1, max: 30 },
  bombas:     { label: 'Bombas',     min: 1, max: 10 }, // bombas no mapa ao mesmo tempo
  // Distância: quantas células a explosão vai a partir do centro da bomba,
  // em cada direção (1 = só as células adjacentes, 10 = até 10 células).
  distancia:  { label: 'Distância',  min: 1, max: 10 },
});

// Por raridade: faixa [mín, máx] de cada atributo e o máximo
// de habilidades. allAbilities = nasce com todas as habilidades.
const RARITY_DEFS = Object.freeze({
  'Comum': {
    maxAbilities: 1,
    stats: { poder: [1, 3], velocidade: [1, 3], estamina: [1, 3], bombas: [1, 1], distancia: [1, 1] },
  },
  'Raro': {
    maxAbilities: 2,
    stats: { poder: [3, 6], velocidade: [3, 6], estamina: [3, 6], bombas: [1, 2], distancia: [1, 2] },
  },
  'Super Raro': {
    maxAbilities: 3,
    stats: { poder: [6, 9], velocidade: [6, 9], estamina: [6, 9], bombas: [1, 3], distancia: [1, 3] },
  },
  'Épico': {
    maxAbilities: 4,
    stats: { poder: [9, 12], velocidade: [9, 12], estamina: [9, 12], bombas: [1, 4], distancia: [1, 4] },
  },
  'Lendário': {
    maxAbilities: 5,
    stats: { poder: [12, 15], velocidade: [12, 15], estamina: [12, 15], bombas: [1, 5], distancia: [1, 5] },
  },
  'Super Lendário': {
    maxAbilities: 6,
    stats: { poder: [15, 18], velocidade: [15, 18], estamina: [15, 18], bombas: [1, 6], distancia: [1, 6] },
  },
  'Mega': {
    maxAbilities: 7,
    stats: { poder: [18, 21], velocidade: [18, 21], estamina: [18, 21], bombas: [1, 7], distancia: [1, 7] },
  },
  'Super Mega': {
    maxAbilities: 7, allAbilities: true,
    stats: { poder: [21, 24], velocidade: [21, 24], estamina: [21, 24], bombas: [1, 8], distancia: [1, 8] },
  },
  'Místico': {
    maxAbilities: 7, allAbilities: true,
    stats: { poder: [24, 27], velocidade: [24, 27], estamina: [24, 27], bombas: [1, 9], distancia: [1, 9] },
  },
  'Super Místico': {
    maxAbilities: 7, allAbilities: true,
    stats: { poder: [27, 30], velocidade: [27, 30], estamina: [27, 30], bombas: [1, 10], distancia: [1, 10] },
  },
});

// Até Mega: cada vaga de habilidade (maxAbilities) tem 25% de chance de
// receber 1 habilidade sorteada entre as que o herói ainda não tem.
const ABILITY_SLOT_CHANCE = 0.25;

const Ability = Object.freeze({
  DANO_BAU: 'Dano de Baú',
  DANO_JAULA: 'Dano de Jaula',
  EXPLOSAO_ATRAVESSAVEL: 'Explosão Atravessável',
  GUARDAR_ENERGIA: 'Guardar Energia',
  RESTAURACAO: 'Restauração',
  ARREMESSAR_BOMBA: 'Arremessar Bomba',
  ATRAVESSAR_BLOCO: 'Atravessar Bloco',
});

const ABILITY_VALUES = Object.freeze({
  danoBauBonus: 0.05,             // +5% de dano em baús
  danoJaulaBonus: 0.10,           // +10% de dano em jaulas
  guardarEnergiaDesconto: 0.20,   // bombas custam 20% menos Energia
  restauracaoPorMinuto: 0.5,      // +0,5 de Energia por minuto
});

function clampAttribute(key, value) {
  const { min, max } = ATTRIBUTES[key];
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${ATTRIBUTES[key].label} deve ser inteiro entre ${min} e ${max}; recebeu ${value}`);
  }
  return value;
}

let nextHeroId = 1;

// Atributos que a Fusão transfere. O bônus fica separado do valor base
// (hero.stats) em hero.fusionBonus e só é somado no valor efetivo.
const FUSION_STATS = Object.freeze(['poder', 'velocidade', 'estamina']);

function emptyFusionBonus() {
  return { poder: 0, velocidade: 0, estamina: 0 };
}

// Valor efetivo de um atributo: base + bônus de fusão.
function heroStat(hero, key) {
  return hero.stats[key] + ((hero.fusionBonus && hero.fusionBonus[key]) || 0);
}

// Bateria: Energia que o herói gasta para colocar bombas.
// 1 ponto de Estamina (base + bônus de fusão) = 50 pontos de Energia.
const ENERGY_PER_STAMINA = 50;
const ENERGY_PER_BOMB = 1;

function heroMaxEnergy(hero) {
  return heroStat(hero, 'estamina') * ENERGY_PER_STAMINA;
}

// Energia gasta por bomba (Guardar Energia: 20% a menos).
function heroBombCost(hero) {
  const discount = hero.abilities.has(Ability.GUARDAR_ENERGIA) ? ABILITY_VALUES.guardarEnergiaDesconto : 0;
  return ENERGY_PER_BOMB * (1 - discount);
}

// Nomes que um herói pode receber, todos com a mesma chance. Só visual:
// não mudam nenhum atributo. O nome final leva o número do herói ("Ninja #12").
const HERO_NAMES = Object.freeze(['Cavaleiro', 'Ninja', 'Sapo', 'Bruxa', 'Princesa', 'Arqueiro', 'Rei']);

function randomHeroName(rng = Math.random) {
  return HERO_NAMES[Math.floor(rng() * HERO_NAMES.length)];
}

// name: nome completo (saves). heroName: só o nome base, sorteado se faltar.
function createHero({ name, heroName, rarity = 'Comum', stats, abilities = [], level = 1, fusionBonus = null }) {
  if (!Number.isInteger(level) || level < 1 || level > HERO_MAX_LEVEL) {
    throw new Error(`Nível deve ser inteiro entre 1 e ${HERO_MAX_LEVEL}; recebeu ${level}`);
  }
  if (!Rarity.includes(rarity)) throw new Error(`Raridade desconhecida: ${rarity}`);
  const validAbilities = Object.values(Ability);
  for (const a of abilities) {
    if (!validAbilities.includes(a)) throw new Error(`Habilidade desconhecida: ${a}`);
  }
  const s = {};
  for (const key of Object.keys(ATTRIBUTES)) s[key] = clampAttribute(key, stats[key]);

  const id = nextHeroId++;
  return {
    id,
    name: name || `${heroName || randomHeroName()} #${id}`,
    rarity,
    level,
    stats: s,
    fusionBonus: { ...emptyFusionBonus(), ...(fusionBonus || {}) },
    abilities: new Set(abilities),
    // Bateria começa cheia
    energy: (s.estamina + ((fusionBonus && fusionBonus.estamina) || 0)) * ENERGY_PER_STAMINA,
    // Visão através das paredes: o herói sempre sabe onde estão todos os
    // baús e jaulas do mapa (a IA usa isso para escolher o alvo).
    seeThroughWalls: true,
    // Estado no mapa (preenchido ao entrar no jogo)
    x: 0, y: 0,          // célula atual
    moveTo: null,        // próxima célula enquanto anda
    progress: 0,         // 0..1 do caminho até moveTo
    path: [],
    plan: null,          // { spot: {x, y} } onde vai colocar a bomba
    state: 'trabalhando',
    activeBombs: 0,
    thinkCooldown: 0,
  };
}

// Dados de um herói sorteado (raridade, atributos, habilidades), sem criar o
// herói ainda. Usado pela Loja e pela Jaula. Passe rarity para forçar uma.
function randomHeroData(rng = Math.random, rarity = rollRarity(rng)) {
  const def = RARITY_DEFS[rarity];
  const randInt = (min, max) => min + Math.floor(rng() * (max - min + 1));

  const stats = {};
  for (const [key, [min, max]] of Object.entries(def.stats)) stats[key] = randInt(min, max);

  const all = Object.values(Ability);
  let abilities;
  if (def.allAbilities) {
    abilities = [...all];
  } else {
    abilities = [];
    for (let slot = 0; slot < def.maxAbilities; slot++) {
      if (rng() >= ABILITY_SLOT_CHANCE) continue;
      const remaining = all.filter((a) => !abilities.includes(a));
      abilities.push(remaining[Math.floor(rng() * remaining.length)]);
    }
  }
  return { heroName: randomHeroName(rng), rarity, stats, abilities };
}

function randomHero(rng = Math.random) {
  return createHero(randomHeroData(rng));
}
