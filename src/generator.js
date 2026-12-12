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
// - raridadeBau: cada BauTier02..05 ganha esse valor a mais de chance, em
//   pontos percentuais (0,015 = +1,5%: o BauTier05 vai de 0,02% para 1,52%).
//   O total somado sai do BauTier01 (até zerar), então o total de baús não
//   muda enquanto o BauTier01 tiver chance para ceder;
// - chanceBau / chanceJaula: baús / jaulas saem essa fração a mais
//   (0,05 = +5%).
// - renascerBau (0.9.11): bônus do Renascer, em pontos percentuais só nos
//   baús Tier 3, 4 e 5, também tirados do BauTier01.
const REBIRTH_CHEST_TYPES = [ObjectType.BAU_TIER03, ObjectType.BAU_TIER04, ObjectType.BAU_TIER05];
function spawnTable({ raridadeBau = 0, chanceBau = 0, chanceJaula = 0, renascerBau = 0 } = {}) {
  const table = SPAWN_TABLE.map((e) => ({ ...e }));
  const entry = (type) => table.find((e) => e.type === type);
  let moved = 0;
  for (const type of RARE_CHEST_TYPES) {
    const e = entry(type);
    const add = raridadeBau + (REBIRTH_CHEST_TYPES.includes(type) ? renascerBau : 0);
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
  map.cells[map.index(x, y)] = createObject(ObjectType.BAU_TIER01);
}
