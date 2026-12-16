// Modo Aventura (0.9.92): regras e tabelas, separadas da partida e da tela.
// PVE só para PC: o jogador controla 1 herói do Banco, enfrenta inimigos e
// avança por fases (Mundo-Fase: 1-1 ... 1-10, 2-1 ...). Cada fase custa 1
// Chave Vermelha (Baú Vermelho do Caça ao Tesouro) e, ao terminar, dá 1 caixa
// de itens. Tudo aqui é isolado do sistema de baús do Caça ao Tesouro.

const ADV_COLS = 29;           // mapa: 29 x 11
const ADV_ROWS = 11;
const ADV_VIEW_COLS = 24;      // a câmera mostra 24 x 11
// 0.9.95: a vida do herói é a Estamina (1 ponto = 1 de vida).
const ADV_PHASES_PER_WORLD = 10;
const ADV_FUSE_SECONDS = 2.5; // 1.0.0: 2,5 s no Modo Aventura (o Caça ao Tesouro segue com BOMB_FUSE_SECONDS)
const ADV_HIT_INVULNERABLE = 1.2;  // segundos sem tomar dano depois de um golpe
const ADV_SPAWN_SAFE = 3;          // células livres em volta do início do jogador

// ---------- Fases ----------

// Escudo (0.9.96; 5 na 1.0.2): 1 ponto de Estamina = 5 de Escudo. Só segura o dano das
// bombas do PRÓPRIO herói (bombas de inimigos, quando existirem, não).
const ADV_SHIELD_PER_STAMINA = 5; // 1.0.2: 1 Estamina = 5 de Escudo (era 20)
function advHeroShield(hero) {
  return Math.max(0, Math.round(heroStat(hero, 'estamina') * ADV_SHIELD_PER_STAMINA));
}

// Velocidade do herói (0.9.95; de volta na 1.0.3; piso 2,5 na 1.0.4): de 1 a
// 300 de Velocidade, sobe em linha reta de 2,5 até o teto de 7 células por
// segundo; de 300 em diante fica no teto.
const ADV_SPEED_MIN = 2.5;
const ADV_SPEED_MAX = 7;
const ADV_SPEED_CAP_AT = 300;
function advHeroSpeed(velocidade) {
  const v = Math.max(1, Math.min(ADV_SPEED_CAP_AT, velocidade));
  return ADV_SPEED_MIN + ((ADV_SPEED_MAX - ADV_SPEED_MIN) * (v - 1)) / (ADV_SPEED_CAP_AT - 1);
}

// Jornada (1.0.3): o herói escolhido segue de fase em fase com a vida e o
// Escudo que sobraram, e só dá para trocar de herói quando ele morre.
// Herói morto fica fora da Aventura por 24 horas.
const ADV_DEATH_COOLDOWN_MS = 24 * 60 * 60 * 1000;
// Na morte a jornada recomeça da primeira fase (1-1).

// Vida máxima na Aventura: Estamina (+20% com +Vida, 1.0.4).
function advHeroMaxHp(hero) {
  const bonus = hero.abilities.has(Ability.VIDA_EXTRA) ? 1 + ABILITY_VALUES.vidaExtraBonus : 1;
  return Math.max(1, Math.round(heroStat(hero, 'estamina') * bonus));
}

// Baú de Chefão (1.0.4): vencer o chefão (fase 10 de cada mundo) dá de 1 a 10
// caixas, cada uma com o tier sorteado na tabela normal.
const ADV_BOSS_BOXES_MIN = 1;
const ADV_BOSS_BOXES_MAX = 10;

function advWorld(phase) { return Math.floor((phase - 1) / ADV_PHASES_PER_WORLD) + 1; }
function advStage(phase) { return ((phase - 1) % ADV_PHASES_PER_WORLD) + 1; }
function advPhaseLabel(phase) { return `${advWorld(phase)}-${advStage(phase)}`; }
function advIsBossPhase(phase) { return advStage(phase) === ADV_PHASES_PER_WORLD; }

// ---------- Inimigos comuns ----------
// Vida 50 e +10% por fase; velocidade base e +0,1% por fase (acumulativo).
const ADV_ENEMY = Object.freeze({
  baseHp: 50, hpGrowth: 1.10,
  baseSpeed: 1.6, speedGrowth: 1.001, // células por segundo
  minCount: 5, maxCount: 10,
  contactDamage: 1,
  essenceMin: 1, essenceMax: 5,       // Essência que cada um deixa ao morrer
  sightCells: 8,                      // até onde enxerga em linha reta
});

function advEnemyHp(phase) { return Math.round(ADV_ENEMY.baseHp * ADV_ENEMY.hpGrowth ** (phase - 1)); }
function advEnemySpeed(phase) { return ADV_ENEMY.baseSpeed * ADV_ENEMY.speedGrowth ** (phase - 1); }

// ---------- Chefões ----------
// Fase 10 de cada mundo. Definidos à parte dos inimigos comuns para crescer
// depois (novos chefões, ataques, fases). Por enquanto (provisório):
// um inimigo grande, com muita vida, que sempre persegue o jogador, e
// alguns inimigos comuns de escolta.
const ADV_BOSS_DEFS = Object.freeze([
  Object.freeze({
    id: 'gigante', name: 'Chefão Gigante', sprite: null, // null: usa o inimigo da fase, ampliado
    hpMultiplier: 20, speedMultiplier: 0.85, scale: 1.7, contactDamage: 1,
    alwaysChase: true, escorts: 3, essence: [20, 40],
  }),
]);

// ---------- Caixas de recompensa (fim de fase) ----------
// Tier 1 a 5, nos padrões dos baús, mas dão itens (Equipamento ou Artefato).
const ADV_BOX_CHANCES = Object.freeze([98.5, 1.363636, 0.123967, 0.011270, 0.001127]);
const ADV_BOX_ITEMS = Object.freeze([1, 3, 5, 7, 10]);
// Garantia de alta raridade: 50% de chance; raridade mínima de cada tier.
const ADV_BOX_GUARANTEE_CHANCE = 0.5;
const ADV_BOX_GUARANTEE_MIN = Object.freeze([null, 'Lendário', 'Imortal', 'Arcano', 'Além']);
// Sprites das caixas: src/sprites/loot-boxes.js (próprios, não os baús; 0.9.94).

// Raridade dos itens: a tabela dos heróis (RARITY_CHANCES) de Comum a Arcano
// e, de Além a Cósmico, a distribuição antiga que o projeto já tinha para
// as 4 raridades do topo (0,015 · 0,007 · 0,003 · 0,002 contra 0,04 do tier
// abaixo), na mesma proporção sobre o Arcano atual. O Comum fica com o resto.
const ADV_ITEM_RARITY_CHANCES = (() => {
  const base = Object.fromEntries(RARITY_CHANCES.map((r) => [r.rarity, r.chance]));
  const top = { 'Além': 0.015, 'Celestial': 0.007, 'Divino': 0.003, 'Cósmico': 0.002 };
  const ratio = base['Arcano'] / 0.04;
  for (const [r, v] of Object.entries(top)) base[r] = Math.round(v * ratio * 1e6) / 1e6;
  const rest = Rarity.filter((r) => r !== 'Comum').reduce((s, r) => s + base[r], 0);
  base['Comum'] = Math.round((100 - rest) * 1e6) / 1e6;
  return Object.freeze(Rarity.map((r) => Object.freeze({ rarity: r, chance: base[r] })));
})();

// Garantia: pesos entre as raridades altas. Raro a Arcano próximos entre si;
// Além a Cósmico bem menores, caindo até o Cósmico. A tabela é filtrada pela
// raridade mínima da caixa e recalculada proporcionalmente.
const ADV_GUARANTEE_WEIGHTS = Object.freeze({
  'Raro': 30, 'Lendário': 28, 'Imortal': 26, 'Arcano': 24,
  'Além': 6, 'Celestial': 3, 'Divino': 1.5, 'Cósmico': 0.5,
});

function advPickWeighted(entries, rng) {
  const total = entries.reduce((s, e) => s + e.w, 0);
  let roll = rng() * total;
  for (const e of entries) { roll -= e.w; if (roll < 0) return e.v; }
  return entries[entries.length - 1].v;
}

function advRollBoxTier(rng = Math.random) {
  return advPickWeighted(ADV_BOX_CHANCES.map((w, i) => ({ v: i + 1, w })), rng);
}

function advRollItemRarity(rng = Math.random) {
  return advPickWeighted(ADV_ITEM_RARITY_CHANCES.map((r) => ({ v: r.rarity, w: r.chance })), rng);
}

// Tabela da garantia para um tier (só as raridades permitidas, recalculada).
function advGuaranteeTable(tier) {
  const min = ADV_BOX_GUARANTEE_MIN[tier - 1];
  if (!min) return [];
  const from = Rarity.indexOf(min);
  const allowed = Object.entries(ADV_GUARANTEE_WEIGHTS).filter(([r]) => Rarity.indexOf(r) >= from);
  const total = allowed.reduce((s, [, w]) => s + w, 0);
  return allowed.map(([rarity, w]) => ({ rarity, chance: (100 * w) / total }));
}

// Item aleatório: Equipamento ou Artefato com a mesma chance.
function advRandomItem(rarity, rng = Math.random) {
  return rng() < 0.5 ? randomEquipment(rng, rarity) : randomArtifact(rng, rarity);
}

// Abre uma caixa: lista de itens. Um espaço pode ser a garantia (50%); os
// outros usam a tabela normal (podem sair raridades altas também).
function advOpenBox(tier, rng = Math.random) {
  const n = ADV_BOX_ITEMS[tier - 1];
  const rarities = Array.from({ length: n }, () => advRollItemRarity(rng));
  let guaranteed = -1;
  const table = advGuaranteeTable(tier);
  if (table.length && rng() < ADV_BOX_GUARANTEE_CHANCE) {
    guaranteed = Math.floor(rng() * n);
    rarities[guaranteed] = advPickWeighted(table.map((r) => ({ v: r.rarity, w: r.chance })), rng);
  }
  return { tier, guaranteed, items: rarities.map((r) => advRandomItem(r, rng)) };
}
