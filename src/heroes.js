// Definição dos personagens (heróis): atributos, raridade e habilidades.

const Rarity = Object.freeze([
  'Comum',
  'Incomum',
  'Raro',
  'Lendário',
  'Imortal',
  'Arcano',
  'Além',
  'Celestial',
  'Divino',
  'Cósmico',
]);

// Chance de cada raridade ao sortear um herói (Loja, Jaula e prêmios usam a
// mesma tabela). O sorteio é proporcional à soma.
// 0.9.8v: Além, Celestial, Divino e Cósmico saíram do sorteio (chance
// 0): só se chega a eles pela Evolução no Laboratório.
const RARITY_CHANCES = Object.freeze([
  // 1.0.5: Comum 95% e as 10 raridades de volta. Os 5% restantes mantêm a
  // proporção da tabela anterior (Incomum a Arcano) e, de Além a Cósmico, a
  // proporção antiga do topo (a mesma dos itens da Aventura).
  { rarity: 'Comum', chance: 95 },
  { rarity: 'Incomum', chance: 3.017274 },
  { rarity: 'Raro', chance: 1.508581 },
  { rarity: 'Lendário', chance: 0.303119 },
  { rarity: 'Imortal', chance: 0.151503 },
  { rarity: 'Arcano', chance: 0.011654 },
  { rarity: 'Além', chance: 0.004371 },
  { rarity: 'Celestial', chance: 0.00204 },
  { rarity: 'Divino', chance: 0.000875 },
  { rarity: 'Cósmico', chance: 0.000583 },
]);

// Limite de Poder, Velocidade e Estamina (valor total: base + fusão +
// upgrade) por raridade (0.9.8v). Nenhuma forma de ganho passa disso.
// 0.9.19: limites 50% maiores.
const RARITY_STAT_LIMITS = Object.freeze({
  'Comum': 30,
  'Incomum': 75,
  'Raro': 150,
  'Lendário': 300,
  'Imortal': 750,
  'Arcano': 1500,
  'Além': 3000,
  'Celestial': 7500,
  'Divino': 15000,
  'Cósmico': 75000,
});
const STAT_LIMIT_MESSAGE = 'Esse herói atingiu o limite máximo de Status.';

// Chances com o bônus do Renascer (rebirth.js), quando houver.
// extraPP: pontos percentuais a mais em Raro, Lendário, Imortal e Arcano
// (Artefato nas jaulas, 0.9.48), somados ao bônus do Renascer.
function currentRarityChances(extraPP = 0) {
  return typeof effectiveRarityChances === 'function' ? effectiveRarityChances(extraPP) : RARITY_CHANCES;
}

function rollRarity(rng = Math.random, extraPP = 0) {
  const chances = currentRarityChances(extraPP);
  const total = chances.reduce((sum, r) => sum + r.chance, 0);
  let roll = rng() * total;
  for (const r of chances) {
    roll -= r.chance;
    if (roll < 0) return r.rarity;
  }
  return chances[0].rarity;
}

// Upgrade de herói (0.9.9d): até o nível 100. Cada upgrade sobe 1 nível e
// dá +2 em Poder, Velocidade e Estamina (0.9.10; antes +1 sorteado). O ganho fica
// em hero.upgradeBonus, separado do valor base, e PODE passar do limite de
// Status da raridade. Custo: 3 moedas no Nv. 1 e +1 moeda por nível
// (Nv. 1 → 2 custa 3, Nv. 2 → 3 custa 4 ... Nv. 99 → 100 custa 101).
// 0.9.81: +1 em um atributo sorteado por nível (como antes da 0.9.10) e
// custo que cresce 6% a cada nível: 10 moedas no Nv. 1, ×1,06 por nível.
const HERO_UPGRADE_COST = 10;
const HERO_UPGRADE_COST_GROWTH = 1.06;
const HERO_MAX_LEVEL = 100;

// Elevação (0.9.9g; 25 Estrelas desde a 0.9.10): cada Estrela dá +50 de
// nível máximo (100 → 1.350). Visualmente são 5 Estrelas que trocam de cor a
// cada conjunto de 5: dourado, azul, verde neon, vermelho, roxo neon.
const HERO_MAX_STARS = 25;
const STARS_PER_SET = 5;
const LEVELS_PER_STAR = 50;
// Elevação em Essência (0.9.33): 50 na 1ª Estrela e +50 a cada uma (50, 100, 150…).
const ELEVATION_ESSENCE_STEP = 50;
const ELEVATION_COSTS = Object.freeze(Array.from({ length: HERO_MAX_STARS }, (_, i) => ELEVATION_ESSENCE_STEP * (i + 1)));
const STAR_SET_COLORS = Object.freeze(['#f5c542', '#1e90ff', '#39ff14', '#ff2b2b', '#c13bff']);
const STAR_SET_NAMES = Object.freeze(['Dourado', 'Azul', 'Verde Neon', 'Vermelho', 'Roxo Neon']);

function heroMaxLevel(hero) {
  return HERO_MAX_LEVEL + LEVELS_PER_STAR * Math.min(HERO_MAX_STARS, hero.stars || 0);
}

// Limite de Estrelas de Elevação pela raridade (0.9.81). Heróis que já
// passaram do limite numa versão antiga mantêm as Estrelas que têm.
const ELEVATION_STAR_LIMITS = Object.freeze({
  'Comum': 0, 'Incomum': 5, 'Raro': 5, 'Lendário': 10, 'Imortal': 10,
  'Arcano': 15, 'Além': 15, 'Celestial': 20, 'Divino': 20, 'Cósmico': 25,
});
function heroStarLimit(hero) {
  return ELEVATION_STAR_LIMITS[hero.rarity] ?? HERO_MAX_STARS;
}

// Custo da próxima Estrela, ou null se já chegou ao limite da raridade.
function heroElevationCost(hero) {
  const stars = hero.stars || 0;
  return stars >= heroStarLimit(hero) ? null : ELEVATION_COSTS[stars];
}

function heroUpgradeCost(level) {
  return Math.ceil(HERO_UPGRADE_COST * HERO_UPGRADE_COST_GROWTH ** Math.max(0, level - 1));
}

// Custo de n upgrades seguidos a partir do nível `level`.
function heroUpgradeCostMany(level, n) {
  let sum = 0;
  for (let i = 0; i < n; i++) sum += heroUpgradeCost(level + i);
  return sum;
}

// Quantos upgrades ainda cabem até o nível máximo.
function heroLevelRoom(hero) {
  return Math.max(0, heroMaxLevel(hero) - hero.level);
}
const HERO_UPGRADE_STATS = Object.freeze(['poder', 'velocidade', 'estamina']);
const HERO_UPGRADE_GAIN = 1; // 0.9.81: por upgrade, em UM atributo sorteado

// Limites gerais do valor BASE de cada atributo (o maior em qualquer raridade).
// Poder vai até 39 por causa dos upgrades antigos (até a 0.9.3v davam +1 de
// Poder direto no valor base, até o nível 10).
const ATTRIBUTES = Object.freeze({
  poder:      { label: 'Poder',      min: 1, max: 39 }, // dano da bomba
  velocidade: { label: 'Velocidade', min: 1, max: 30 }, // velocidade de locomoção
  // Estamina define o tamanho da Bateria: 1 de Estamina = 50 de Energia.
  estamina:   { label: 'Estamina',   min: 1, max: 30 },
  // Quantidade de Bombas: bombas no mapa ao mesmo tempo (fixa por raridade: Comum 1 ... Cósmico 10).
  bombas:     { label: 'Quantidade de Bombas', min: 1, max: 10 },
  // Range da Bomba: quantas células a explosão vai a partir do centro da bomba,
  // em cada direção (1 = só as células adjacentes, 10 = até 10 células).
  // Fixo por raridade: Comum 1 ... Cósmico 10.
  distancia:  { label: 'Range da Bomba', min: 1, max: 10 },
});

// Por raridade: faixa [mín, máx] de cada atributo e o número
// de habilidades (abilityCount: quantas o herói tem). Quantidade de Bombas e
// Range da Bomba são fixos por raridade.
const RARITY_DEFS = Object.freeze({
  'Comum': {
    abilityCount: 1,
    stats: { poder: [1, 3], velocidade: [1, 3], estamina: [1, 3], bombas: [1, 1], distancia: [1, 1] },
  },
  'Incomum': {
    abilityCount: 2,
    stats: { poder: [3, 6], velocidade: [3, 6], estamina: [3, 6], bombas: [2, 2], distancia: [2, 2] },
  },
  'Raro': {
    abilityCount: 3,
    stats: { poder: [6, 9], velocidade: [6, 9], estamina: [6, 9], bombas: [3, 3], distancia: [3, 3] },
  },
  'Lendário': {
    abilityCount: 4,
    stats: { poder: [9, 12], velocidade: [9, 12], estamina: [9, 12], bombas: [4, 4], distancia: [4, 4] },
  },
  'Imortal': {
    abilityCount: 5,
    stats: { poder: [12, 15], velocidade: [12, 15], estamina: [12, 15], bombas: [5, 5], distancia: [5, 5] },
  },
  'Arcano': {
    abilityCount: 6,
    stats: { poder: [15, 18], velocidade: [15, 18], estamina: [15, 18], bombas: [6, 6], distancia: [6, 6] },
  },
  'Além': {
    abilityCount: 7,
    stats: { poder: [18, 21], velocidade: [18, 21], estamina: [18, 21], bombas: [7, 7], distancia: [7, 7] },
  },
  'Celestial': {
    abilityCount: 8,
    stats: { poder: [21, 24], velocidade: [21, 24], estamina: [21, 24], bombas: [8, 8], distancia: [8, 8] },
  },
  'Divino': {
    abilityCount: 9,
    stats: { poder: [24, 27], velocidade: [24, 27], estamina: [24, 27], bombas: [9, 9], distancia: [9, 9] },
  },
  'Cósmico': {
    abilityCount: 10,
    stats: { poder: [27, 30], velocidade: [27, 30], estamina: [27, 30], bombas: [10, 10], distancia: [10, 10] },
  },
});

// Habilidades (0.8.2v): cada raridade nasce com um número fixo de habilidades
// (abilityCount), sorteadas sem repetir entre todas: Comum 1, Incomum 2 ...
// Além 7, Celestial 8, Divino 9, Cósmico 10.

const Ability = Object.freeze({
  DANO_BAU: 'Dano de Baú',
  DANO_JAULA: 'Dano de Jaula',
  EXPLOSAO_ATRAVESSAVEL: 'Explosão Atravessável',
  GUARDAR_ENERGIA: 'Guardar Energia',
  RESTAURACAO: 'Restauração',
  ARREMESSAR_BOMBA: 'Arremessar Bomba',
  ATRAVESSAR_BLOCO: 'Atravessar Bloco',
  // 0.8.3v
  REGEN_ACELERADA: 'Regeneração Acelerada',   // +50% na recarga da Bateria, de qualquer fonte
  REGEN_APRIMORADA: 'Regeneração Aprimorada', // +1,5 de Energia por minuto
  REGEN_MASTER: 'Regeneração Master',         // +5 de Energia por minuto
  REGEN_EXPLOSIVA: 'Regeneração Explosiva',   // +0,2 de Energia por bomba colocada
  RARIDADE_BAU: 'Raridade de Baú',            // baús mais raros no próximo mapa
  CHANCE_BAU: 'Chance de Baú',                // +5% de baús no próximo mapa
  CHANCE_JAULA: 'Chance de Jaula',            // +5% de jaulas no próximo mapa
  MAIS_GANHO: 'Mais Ganho',                   // +10% de moedas nos baús que a bomba dele destrói
  // 0.9.44
  BOMBA_FANTASMA: 'Bomba Fantasma',           // bomba em célula que já tem bomba; todos atravessam; não pode ser chutada
  // 1.0.4: só no Modo Aventura
  VIDA_EXTRA: '+Vida',                        // +20% de vida na Aventura
  ESCUDO_REFORCADO: 'Escudo Reforçado',       // o Escudo gasta 20% menos para segurar o mesmo dano
  REGENERACAO: 'Regeneração',                 // recupera 10% da vida ao concluir uma fase da Aventura
});

const ABILITY_VALUES = Object.freeze({
  danoBauBonus: 0.05,             // +5% de dano em baús
  danoJaulaBonus: 0.10,           // +10% de dano em jaulas
  guardarEnergiaDesconto: 0.20,   // bombas custam 20% menos Energia
  restauracaoPorMinuto: 0.5,      // +0,5 de Energia por minuto
  regenAceleradaMultiplicador: 1.5, // x1,5 em toda recarga (por minuto e por bomba)
  regenAprimoradaPorMinuto: 1.5,  // +1,5 de Energia por minuto
  regenMasterPorMinuto: 5,        // +5 de Energia por minuto
  regenExplosivaPorBomba: 0.2,    // +0,2 de Energia a cada bomba colocada
  // Habilidades de mapa: valem para o próximo mapa gerado e somam por herói
  // trabalhando no mapa que tem a habilidade (2 heróis = o dobro).
  raridadeBauBonus: 0.05,         // 0.9.80: +5% na chance de cada BauTier02..05 por herói (sai do BauTier01); era +50% desde a 0.9.42
  chanceBauBonus: 0.05,           // +5% de baús
  chanceJaulaBonus: 0.05,         // +5% de jaulas
  maisGanhoBonus: 0.10,           // +10% de moedas por baú destruído
  // Modo Aventura (1.0.4)
  vidaExtraBonus: 0.20,           // +Vida: +20% de vida
  escudoReforcadoReducao: 0.20,   // Escudo Reforçado: o dano no Escudo cai 20%
  regeneracaoPorFase: 0.10,       // Regeneração: +10% da vida máxima ao concluir uma fase
});

// Multiplicador de recarga da Bateria (Regeneração Acelerada).
function heroRegenMultiplier(hero) {
  return hero.abilities.has(Ability.REGEN_ACELERADA) ? ABILITY_VALUES.regenAceleradaMultiplicador : 1;
}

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

// Valor efetivo de um atributo: base + bônus de fusão + bônus de upgrade.
// Ascensão (0.9.12): cada Ascensão dobra o valor base de Poder, Velocidade
// e Estamina. hero.stats guarda o valor base sorteado; o dobro fica por fora
// do limite de Status (como o bônus de Upgrade).
const ASCENSION_LIMITS = Object.freeze({
  Comum: 1, Incomum: 3, 'Raro': 5, 'Lendário': 7, 'Imortal': 10,
  'Arcano': 13, Além: 17, 'Celestial': 20, 'Divino': 25, 'Cósmico': 30,
});
const ASCENSION_STATS = Object.freeze(['poder', 'velocidade', 'estamina']);

function heroAscensionLimit(hero) {
  return ASCENSION_LIMITS[hero.rarity] || 0;
}
// Faixas da Ascensão (0.9.38): o ganho cresce junto com o custo.
//   1ª à 9ª: +5 por 50 Essências · 10ª à 19ª: +15 por 250 · 20ª em diante: +50 por 500.
const ASCENSION_TIERS = Object.freeze([
  { from: 20, gain: 50, cost: 500 },
  { from: 10, gain: 15, cost: 250 },
  { from: 1, gain: 5, cost: 50 },
]);
const ascensionTier = (n) => ASCENSION_TIERS.find((t) => n >= t.from);

// Custo em Essência da próxima Ascensão; null no limite da raridade.
function heroAscensionCost(hero) {
  const next = (hero.ascensions || 0) + 1;
  if (next > heroAscensionLimit(hero)) return null;
  return ascensionTier(next).cost;
}
// Quanto a próxima Ascensão dá em cada atributo base.
function heroNextAscensionGain(hero) {
  return ascensionTier((hero.ascensions || 0) + 1).gain;
}
// Total somado ao valor base por `n` Ascensões.
function ascensionStatTotal(n) {
  let total = 0;
  for (let i = 1; i <= n; i++) total += ascensionTier(i).gain;
  return total;
}
function heroBaseStat(hero, key) {
  const add = ASCENSION_STATS.includes(key) ? ascensionStatTotal(hero.ascensions || 0) : 0;
  return hero.stats[key] + add;
}

// Re-Roll de Habilidade (0.9.12): 15 moedas, dobrando a cada Re-Roll do herói.
const REROLL_BASE_COST = 15;
function heroRerollCost(hero) {
  return REROLL_BASE_COST * 2 ** (hero.rerolls || 0);
}

function heroStat(hero, key) {
  return heroBaseStat(hero, key) + ((hero.fusionBonus && hero.fusionBonus[key]) || 0)
    + ((hero.upgradeBonus && hero.upgradeBonus[key]) || 0)
    + heroEquipStat(hero, key); // Equipamentos (0.9.46): fora do limite de Status
}

function heroStatLimit(hero) {
  return RARITY_STAT_LIMITS[hero.rarity] || Infinity;
}

// Reciclar (0.9.87): herói do Depósito reciclado vira moedas e Essência,
// pela raridade: [moedas, Essência].
const HERO_RECYCLE_REWARD = Object.freeze({
  'Comum': [2, 1], 'Incomum': [15, 7], 'Raro': [50, 20], 'Lendário': [150, 70], 'Imortal': [300, 95],
  'Arcano': [500, 150], 'Além': [2000, 500], 'Celestial': [5000, 1500], 'Divino': [10000, 4500], 'Cósmico': [15000, 7500],
});
function heroRecycleReward(hero) {
  const [coins, essence] = HERO_RECYCLE_REWARD[hero.rarity] || [0, 0];
  return { coins, essence };
}
function heroesRecycleReward(list) {
  return list.reduce((s, h) => { const r = heroRecycleReward(h); s.coins += r.coins; s.essence += r.essence; return s; }, { coins: 0, essence: 0 });
}

// Custo em moedas para descartar um herói na Fusão (lado direito, 0.9.9f).
const FUSION_COIN_COST = Object.freeze({
  // 0.9.82: ×5 dos valores da 0.9.13
  'Comum': 25, 'Incomum': 125, 'Raro': 250, 'Lendário': 750, 'Imortal': 2500,
  'Arcano': 5000, 'Além': 25000, 'Celestial': 50000, 'Divino': 125000, 'Cósmico': 250000,
});
// 0.9.82: cada herói já fundido no herói da esquerda deixa as próximas fusões
// nele 1% mais caras (juros compostos: 100 fusões = ×2,7). O contador fica
// no herói que recebe (hero.fusionCount).
const FUSION_COST_GROWTH = 1.01;
function heroFusionMultiplier(left, extra = 0) {
  return FUSION_COST_GROWTH ** (((left && left.fusionCount) || 0) + extra);
}

// Custo de fusão de um herói: o da raridade + o de todos que já foram
// fundidos nele (acumulativo). Ex.: Comum que recebeu 3 Cósmicos custa
// 5 + 3 × 50.000 = 150.005.
// 0.9.19: na Fusão, o herói da esquerda ganha um valor fixo pela raridade de
// cada herói da direita, em Poder, Velocidade e Estamina (até o limite).
// 0.9.38: Lendário ×2 e Imortal em diante ×3 (+200%), para o custo por ponto
// subir de forma contínua (≈5 moedas por ponto no Lendário até ≈111 no Super
// Divino, a faixa de custo do Upgrade entre o Nv. 100 e o 300).
const FUSION_STAT_GAIN = Object.freeze({
  'Comum': 1, 'Incomum': 2, 'Raro': 3, 'Lendário': 10, 'Imortal': 21,
  'Arcano': 30, 'Além': 45, 'Celestial': 60, 'Divino': 90, 'Cósmico': 150,
});
// 0.9.38: Além em diante também custam Essência na Fusão (pela raridade do
// herói fundido; não acumula como o custo em moedas).
const FUSION_ESSENCE_COST = Object.freeze({
  'Além': 100, 'Celestial': 200, 'Divino': 400, 'Cósmico': 800,
});
function heroFusionEssenceCost(hero) {
  return FUSION_ESSENCE_COST[hero.rarity] || 0;
}

function heroFusionCost(hero) {
  return (FUSION_COIN_COST[hero.rarity] || 0) + (hero.fusionCostExtra || 0);
}

// Custo em moedas da Evolução, pela raridade ATUAL do herói principal (0.9.9f).
// Cósmico é o topo e não evolui (o valor fica só de referência).
const EVOLUTION_COIN_COST = Object.freeze({
  'Comum': 50, 'Incomum': 100, 'Raro': 250, 'Lendário': 500, 'Imortal': 5000,
  'Arcano': 50000, 'Além': 100000, 'Celestial': 250000, 'Divino': 500000, 'Cósmico': 1000000,
});

// Custo extra em Essência (0.9.33) pela raridade de DESTINO da Evolução.
const EVOLUTION_ESSENCE_COST = Object.freeze({ 'Além': 5000, 'Celestial': 10000, 'Divino': 15000, 'Cósmico': 20000 });
function evolutionEssenceCost(rarity) {
  const to = Rarity[Rarity.indexOf(rarity) + 1];
  return (to && EVOLUTION_ESSENCE_COST[to]) || 0;
}

// Parte do atributo que conta para o limite de Status: base + fusão.
// O bônus de upgrade (0.9.9d) fica fora e pode passar do limite.
function heroCappedStat(hero, key) {
  return hero.stats[key] + ((hero.fusionBonus && hero.fusionBonus[key]) || 0);
}

// Quanto ainda cabe em um atributo até o limite da raridade (Fusão/Evolução).
function heroStatRoom(hero, key) {
  return Math.max(0, heroStatLimit(hero) - heroCappedStat(hero, key));
}

// Todos os atributos que podem subir (Poder, Velocidade, Estamina) no limite?
function isHeroAtStatLimit(hero) {
  return FUSION_STATS.every((k) => heroStatRoom(hero, k) === 0);
}

// Corta o que passar do limite (saves antigos e Evolução): só a parte
// base + fusão; o bônus de upgrade não é cortado. A Energia acompanha.
function clampHeroStats(hero) {
  for (const key of FUSION_STATS) {
    const excess = heroCappedStat(hero, key) - heroStatLimit(hero);
    if (excess > 0 && hero.fusionBonus) {
      hero.fusionBonus[key] -= Math.min(excess, hero.fusionBonus[key] || 0);
    }
  }
  hero.energy = Math.min(hero.energy, heroMaxEnergy(hero));
}

// Bateria: Energia que o herói gasta para colocar bombas.
// 1 ponto de Estamina = 2 pontos de Energia (0.9.12; antes 50).
// 0.9.19: a Energia por ponto de Estamina cai em faixas (Estamina total:
// base + fusão + melhoria + Ascensão). 1 a 30: 50 por ponto; 31 a 50: 5 por
// ponto; 51 em diante: 2 por ponto. Ex.: 30 = 1.500; 31 = 1.505; 50 = 1.600.
const ENERGY_STAMINA_TIERS = Object.freeze([
  { upTo: 30, perPoint: 50 },
  { upTo: 50, perPoint: 5 },
  { upTo: Infinity, perPoint: 2 },
]);
function staminaToEnergy(stamina) {
  let energy = 0;
  let from = 0;
  for (const t of ENERGY_STAMINA_TIERS) {
    if (stamina <= from) break;
    energy += (Math.min(stamina, t.upTo) - from) * t.perPoint;
    from = t.upTo;
  }
  return energy;
}
const ENERGY_PER_BOMB = 1;

function heroMaxEnergy(hero) {
  return staminaToEnergy(heroStat(hero, 'estamina'));
}

// Energia gasta por bomba (Guardar Energia: 20% a menos).
function heroBombCost(hero) {
  const discount = (hero.abilities.has(Ability.GUARDAR_ENERGIA) ? ABILITY_VALUES.guardarEnergiaDesconto : 0)
    + (typeof heroArtifactValue === 'function' ? heroArtifactValue(hero, 'custoBomba') / 100 : 0); // Artefatos (0.9.48)
  return ENERGY_PER_BOMB * Math.max(0, 1 - discount);
}

// Nomes que um herói pode receber, todos com a mesma chance. Só visual:
// não mudam nenhum atributo. O nome final leva o número do herói ("Ninja #12").
const HERO_NAMES = Object.freeze([
  'Cavaleiro', 'Ninja', 'Sapo', 'Bruxa', 'Gato Gordo', 'Doge', 'Cowboy',
  'Sapo Pero', 'Samurai', 'Kakatorto', 'Vampiro',
  'Morcegão', 'Lanterna', 'Super M',
]);

// Nomes trocados na 0.9.5v (saves antigos são renomeados ao carregar).
const HERO_NAME_RENAMES = Object.freeze({ Princesa: 'Gato Gordo', Arqueiro: 'Doge', Rei: 'Cowboy' });

// Nome base do herói, sem o número: "Gato Gordo #12" -> "Gato Gordo".
function heroBaseName(hero) {
  return (hero.name || '').replace(/ #\d+$/, '');
}

function randomHeroName(rng = Math.random) {
  return HERO_NAMES[Math.floor(rng() * HERO_NAMES.length)];
}

// name: nome completo (saves). heroName: só o nome base, sorteado se faltar.
function createHero({ name, heroName, rarity = 'Comum', stats, abilities = [], level = 1, fusionBonus = null, upgradeBonus = null }) {
  if (!Number.isInteger(level) || level < 1) {
    throw new Error(`Nível deve ser inteiro a partir de 1; recebeu ${level}`);
  }
  if (!Rarity.includes(rarity)) throw new Error(`Raridade desconhecida: ${rarity}`);
  const validAbilities = Object.values(Ability);
  for (const a of abilities) {
    if (!validAbilities.includes(a)) throw new Error(`Habilidade desconhecida: ${a}`);
  }
  const s = {};
  for (const key of Object.keys(ATTRIBUTES)) s[key] = clampAttribute(key, stats[key]);
  // Quantidade de Bombas e Range da Bomba são fixos por raridade (0.8v): vale
  // também para heróis antigos, das jaulas e de compras pendentes.
  s.bombas = RARITY_DEFS[rarity].stats.bombas[0];
  s.distancia = RARITY_DEFS[rarity].stats.distancia[0];

  const id = nextHeroId++;
  return {
    id,
    name: name || `${heroName || randomHeroName()} #${id}`,
    rarity,
    level,
    stats: s,
    fusionBonus: { ...emptyFusionBonus(), ...(fusionBonus || {}) },
    upgradeBonus: { ...emptyFusionBonus(), ...(upgradeBonus || {}) },
    // Custo de fusão acumulado (0.9.9f): soma do custo de todos os heróis já
    // fundidos neste. Fica junto do custo da raridade (heroFusionCost).
    fusionCostExtra: 0,
    fusionCount: 0, // 0.9.82: quantos heróis já foram fundidos neste
    stars: 0, // Elevação (0.9.9g)
    ascensions: 0, // Ascensão (0.9.12)
    rerolls: 0,    // Re-Rolls de habilidade feitos (0.9.12)
    // Equipamentos e Artefatos (0.9.46): itens do Inventário acoplados ao herói.
    equipment: emptyEquipment(),
    artifacts: new Array(ARTIFACT_SLOT_COUNT).fill(null),
    artifactAbilities: [], // habilidades extras dos slots de Artefato (0.9.48)
    // Heróis antigos (de antes da 0.8.2v), de jaulas e de compras pendentes
    // recebem habilidades sorteadas até completar o número da raridade.
    abilities: new Set(fillAbilities(abilities, RARITY_DEFS[rarity].abilityCount)),
    // Bateria começa cheia
    energy: staminaToEnergy(s.estamina + ((fusionBonus && fusionBonus.estamina) || 0) + ((upgradeBonus && upgradeBonus.estamina) || 0)),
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

  const abilities = fillAbilities([], def.abilityCount, rng);
  return { heroName: randomHeroName(rng), rarity, stats, abilities };
}

// Completa a lista com habilidades sorteadas (sem repetir) até `count`.
function fillAbilities(abilities, count, rng = Math.random) {
  const result = [...abilities];
  const all = Object.values(Ability);
  while (result.length < Math.min(count, all.length)) {
    const remaining = all.filter((a) => !result.includes(a));
    result.push(remaining[Math.floor(rng() * remaining.length)]);
  }
  return result;
}

function randomHero(rng = Math.random) {
  return createHero(randomHeroData(rng));
}
