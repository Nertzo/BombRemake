// Geração dos obstáculos no mapa.
//
// Regra: cada célula livre primeiro sorteia se recebe um obstáculo
// (FILL_CHANCE). Se receber, um único sorteio escolhe qual, pelas chances de
// SPAWN_TABLE. Se a soma passar de 100%, as chances são proporcionais
// (ex.: soma 102,34% -> Destrutivo sai em 90/102,34 = 87,9% das vezes).

// Chance de uma célula livre receber algum obstáculo. As demais ficam vazias,
// para os personagens terem espaço. Valor provisório, ajustável.
const FILL_CHANCE = 0.75;

const SPAWN_TABLE = [
  { type: ObjectType.DESTRUTIVO, chance: 0.90 },      // 90%
  { type: ObjectType.BAU_TIER01, chance: 0.0867 },   // 8,67%
  { type: ObjectType.BAU_TIER02, chance: 0.03 },       // 3%
  { type: ObjectType.JAULA, chance: 0.005 },          // 0,5%
  { type: ObjectType.BAU_TIER03, chance: 0.001 },       // 0,1%
  { type: ObjectType.BAU_TIER04, chance: 0.0005 },  // 0,05%
  { type: ObjectType.BAU_TIER05, chance: 0.0002 }, // 0,02%
];


function pickWeighted(entries, rng) {
  const total = entries.reduce((sum, e) => sum + e.chance, 0);
  let roll = rng() * total;
  for (const e of entries) {
    roll -= e.chance;
    if (roll < 0) return e;
  }
  return entries[entries.length - 1];
}

const RARE_CHEST_TYPES = [ObjectType.BAU_TIER02, ObjectType.BAU_TIER03, ObjectType.BAU_TIER04, ObjectType.BAU_TIER05];

// Tabela de spawn com as habilidades de mapa dos heróis (0.8.3v):
// - raridadeBau: fração a mais na chance de cada BauTier02..05 (0.9.40:
//   1 = dobra; 0.9.42: 0,5 por herói; 0.9.80: 0,05 por herói). Antes eram pontos
//   percentuais fixos (+1,5), que deixavam o Tier 5 76x mais comum.
//   O total somado sai do BauTier01 (até zerar), então o total de baús não
//   muda enquanto o BauTier01 tiver chance para ceder;
// - chanceBau / chanceJaula: baús / jaulas saem essa fração a mais
//   (0,05 = +5%).
function spawnTable({ raridadeBau = 0, chanceBau = 0, chanceJaula = 0 } = {}) {
  const table = SPAWN_TABLE.map((e) => ({ ...e }));
  const entry = (type) => table.find((e) => e.type === type);
  let moved = 0;
  for (const type of RARE_CHEST_TYPES) {
    const e = entry(type);
    const add = e.chance * raridadeBau;
    e.chance += add;
    moved += add;
  }
  const t1 = entry(ObjectType.BAU_TIER01);
  t1.chance = Math.max(0, t1.chance - moved);
  for (const e of table) {
    if (isPriorityObject({ type: e.type }) && e.type !== ObjectType.JAULA) e.chance *= 1 + chanceBau;
  }
  entry(ObjectType.JAULA).chance *= 1 + chanceJaula;
  return table;
}

// Sorteia o objeto de uma célula livre, ou null se ela deve ficar vazia.
function rollCellObject(rng = Math.random, table = SPAWN_TABLE) {
  if (rng() >= FILL_CHANCE) return null;
  const { type } = pickWeighted(table, rng);
  return createObject(type);
}

function populateMap(map, rng = Math.random, bonuses = {}) {
  const table = spawnTable(bonuses);
  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < map.cols; x++) {
      if (!map.isEmpty(x, y)) continue;
      const obj = rollCellObject(rng, table);
      if (obj) map.placeObject(x, y, obj);
    }
  }
  ensurePriorityObject(map, rng);
  placeRedChest(map, rng, bonuses.redKeys || 0);
}

// Baú Vermelho (0.9.92; 25% na 1.0.4): 25% de chance por mapa, no máximo 1.
// Entra no lugar de um bloco (Objeto_Destrutivo) sorteado. Com 5 chaves ou
// mais guardadas ele não aparece; volta quando o jogador tiver menos de 5.
const RED_CHEST_CHANCE = 0.25;
const RED_KEY_CAP = 5;
function placeRedChest(map, rng = Math.random, redKeys = 0) {
  if (redKeys >= RED_KEY_CAP) return;
  if (rng() >= RED_CHEST_CHANCE) return;
  const spots = [];
  map.cells.forEach((o, i) => { if (o && o.type === ObjectType.DESTRUTIVO) spots.push(i); });
  if (!spots.length) return;
  map.setCellIndex(spots[Math.floor(rng() * spots.length)], createObject(AdventureChestType.VERMELHO));
}

// Vida dos objetos cresce com os mapas concluídos (0.9.81; 0,5% na 1.0.5): +0,5% por mapa,
// sem juros (200 mapas = 2x). Vale para blocos, baús e jaulas.
const MAP_HP_GROWTH_PER_MAP = 0.005; // 1.0.5: +0,5% por mapa (era 1%)
function mapHpMultiplier(mapsCompleted) {
  return 1 + MAP_HP_GROWTH_PER_MAP * Math.max(0, mapsCompleted || 0);
}
function scaleMapHp(map, mult) {
  if (mult <= 1) return;
  for (const o of map.cells) {
    if (!o || !o.maxHp) continue;
    o.maxHp = Math.max(1, Math.round(o.maxHp * mult));
    o.hp = o.maxHp;
  }
}

// O mapa reseta quando não há mais baús nem jaulas. Se o sorteio não gerou
// nenhum, um bloco (ou célula vazia) aleatório vira um BauTier01.
function ensurePriorityObject(map, rng = Math.random) {
  if (map.cells.some((o) => o && isPriorityObject(o))) return;
  const spots = [];
  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < map.cols; x++) if (!map.isWallPosition(x, y)) spots.push({ x, y });
  }
  const { x, y } = spots[Math.floor(rng() * spots.length)];
  map.setCellIndex(map.index(x, y), createObject(ObjectType.BAU_TIER01));
}
