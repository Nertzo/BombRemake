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

// Quando sai um Objeto_Destrutivo, a vida dele é sorteada com estas chances.
const DESTRUTIVO_HP_CHANCES = [
  { hp: 10, chance: 0.30 },
  { hp: 30, chance: 0.50 },
  { hp: 100, chance: 0.20 },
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

// Sorteia o objeto de uma célula livre, ou null se ela deve ficar vazia.
function rollCellObject(rng = Math.random) {
  if (rng() >= FILL_CHANCE) return null;
  const { type } = pickWeighted(SPAWN_TABLE, rng);
  const hp = type === ObjectType.DESTRUTIVO
    ? pickWeighted(DESTRUTIVO_HP_CHANCES, rng).hp
    : undefined;
  return createObject(type, hp);
}

function populateMap(map, rng = Math.random) {
  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < map.cols; x++) {
      if (!map.isEmpty(x, y)) continue;
      const obj = rollCellObject(rng);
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
