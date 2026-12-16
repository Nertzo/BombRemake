// Inteligência artificial dos heróis.
//
// Os heróis só caçam Baús e Jaulas. Com a visão através das paredes
// (hero.seeThroughWalls) eles sabem onde estão todos os baús e jaulas do mapa
// e sempre vão atrás do mais próximo, medido pela melhor rota até ele.
//
// A melhor rota é calculada com Dijkstra, onde cada célula tem um custo:
// - célula livre: 1 passo;
// - bloco (Objeto_Destrutivo ou outro objeto) no caminho: 1 passo + o tempo
//   de quebrá-lo (bombas necessárias x tempo do pavio, convertido em passos);
// - bomba no caminho: 1 passo + a espera até ela explodir/ser chutada.
// Assim o herói compara "dar a volta pelo caminho livre" com "quebrar os
// blocos do meio" e escolhe o que for mais rápido.
//
// Objetos que já vão ser destruídos por bombas colocadas são ignorados.
//
// Tracking de Objetivo: quando um herói escolhe um baú/jaula, ele reserva
// esse alvo (obj.claimedBy). Os outros heróis ignoram alvos reservados e vão
// atrás dos livres mais próximos deles. hero.focus é o alvo atual.
//
// Lista de prioridade (hero.claims): o herói reserva até 1 alvo por bomba que
// pode ter no mapa, sempre escolhendo o mais próximo pela melhor rota.
// Com bombas sobrando, depois de colocar uma bomba num baú/jaula ele segue
// para o próximo alvo da lista que dá para alcançar sem esperar — o mesmo
// baú por outro lado, o 2º mais próximo, o 3º, e assim por diante. Se o
// caminho travar (bomba ou bloco que já vai explodir), desvia para outro
// alvo alcançável por caminho aberto. Espera quando todas as bombas dele já
// estão no mapa ou quando não há outro alvo alcançável sem quebrar blocos.
// As reservas caem quando o alvo já tem dano suficiente a caminho, quando o
// herói sai do mapa ou fica sem Energia (descansando).
// Se não sobrar nenhum alvo livre, o herói ajuda num alvo já reservado.

const IDLE_RETHINK_SECONDS = 1;
const WAIT_RETHINK_SECONDS = 0.25;
const PLAN_MAX_AGE_SECONDS = 5;      // recalcula a rota de tempos em tempos
const BOMB_IN_PATH_COST = 4;         // passos extras por uma bomba no caminho
const RESERVED_BLOCK_COST = 2;       // bloco que já vai ser destruído: só esperar
const NO_SIGHT_RADIUS = 6;           // sem visão através das paredes: só enxerga até aqui
const BLOCK_TARGET_MAX_STEPS = 4;     // blocos (última prioridade): só os bem perto
const BLOCK_MIN_ENERGY = 0.5;         // ...e só com mais de 50% da Bateria (guarda para os baús)

function needsDamage(obj) {
  return getObjectDef(obj.type).destructible && (obj.pending || 0) < obj.hp;
}

// Objetos que uma bomba do herói em (x, y) atingiria e que ainda precisam de dano.
function usefulHits(game, hero, x, y) {
  const pierce = hero.abilities.has(Ability.EXPLOSAO_ATRAVESSAVEL);
  const { hits } = game.computeBlast(x, y, heroBombRange(hero), pierce);
  return hits.filter(({ obj }) => needsDamage(obj));
}

// ---------- Tracking de Objetivo ----------

// A reserva só vale enquanto o herói que reservou está trabalhando no mapa
// e ainda tem esse alvo como foco.
function claimIsActive(obj) {
  const h = obj.claimedBy;
  return !!h && h.location === HeroLocation.MAPA && h.state === 'trabalhando'
    && !!h.claims && h.claims.some((c) => c.obj === obj);
}

function claimedByOther(obj, hero) {
  return claimIsActive(obj) && obj.claimedBy !== hero;
}

// focus.shared: o herói está ajudando num alvo reservado por outro (não
// havia nenhum livre). Volta a procurar alvo livre quando recalcula a rota.
function focusIsValid(game, hero) {
  const f = hero.focus;
  if (!f || game.map.getObject(f.x, f.y) !== f.obj || !needsDamage(f.obj)) return false;
  return f.shared || !claimedByOther(f.obj, hero);
}

// Define o alvo atual e o coloca na lista de prioridade (reserva).
// A lista guarda no máximo 1 alvo por bomba; os mais antigos saem primeiro.
function setFocus(hero, target, shared = false) {
  hero.focus = { ...target, shared };
  if (shared) return;
  if (!hero.claims) hero.claims = [];
  if (!hero.claims.some((c) => c.obj === target.obj)) hero.claims.push({ x: target.x, y: target.y, obj: target.obj });
  target.obj.claimedBy = hero;
  const max = Math.max(1, heroBombCount(hero));
  while (hero.claims.length > max) dropClaim(hero, hero.claims.findIndex((c) => c.obj !== target.obj));
}

function dropClaim(hero, i) {
  const [c] = hero.claims.splice(i, 1);
  if (c && c.obj.claimedBy === hero) c.obj.claimedBy = null;
}

// Tira da lista os alvos destruídos ou que já têm dano suficiente a caminho.
function pruneClaims(game, hero) {
  if (!hero.claims) return;
  for (let i = hero.claims.length - 1; i >= 0; i--) {
    const c = hero.claims[i];
    if (game.map.getObject(c.x, c.y) !== c.obj || !needsDamage(c.obj)) dropClaim(hero, i);
  }
}

// Solta o alvo atual e todas as reservas (herói saiu do mapa, descansando...).
function releaseFocus(hero) {
  if (hero.claims) while (hero.claims.length) dropClaim(hero, 0);
  const f = hero.focus;
  if (f && f.obj.claimedBy === hero) f.obj.claimedBy = null;
  hero.focus = null;
}

// O herói tem bomba sobrando (e Energia para ela)?
function hasSpareBomb(hero) {
  return hero.activeBombs < heroBombCount(hero) && hasEnergyForBomb(hero);
}

// Baús e jaulas que o herói conhece e que ainda precisam de dano.
// Sem `includeClaimed`, ignora os reservados por outros heróis.
function knownTargets(game, hero, { includeClaimed = false } = {}) {
  const { map } = game;
  const targets = [];
  const { cells, cols } = map;
  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < cols; x++) {
      const obj = cells[y * cols + x]; // 1.0.8: direto na lista (era getObject por célula)
      if (!obj || !isPriorityObject(obj) || !needsDamage(obj)) continue;
      if (!hero.seeThroughWalls && Math.abs(x - hero.x) + Math.abs(y - hero.y) > NO_SIGHT_RADIUS) continue;
      if (!includeClaimed && claimedByOther(obj, hero)) continue;
      targets.push({ x, y, obj });
    }
  }
  return targets;
}

// Última prioridade (0.9v): Objeto_Destrutivo que ainda precisa de dano.
// Só quando o herói não tem nenhum baú ou jaula para ir (nem ajudando outro
// herói). Blocos agora podem dar cupons, então quebrar é melhor que ficar parado.
function knownBlocks(game, hero) {
  const { map } = game;
  const blocks = [];
  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < map.cols; x++) {
      const obj = map.getObject(x, y);
      if (!obj || obj.type !== ObjectType.DESTRUTIVO || !needsDamage(obj) || claimedByOther(obj, hero)) continue;
      if (!hero.seeThroughWalls && Math.abs(x - hero.x) + Math.abs(y - hero.y) > NO_SIGHT_RADIUS) continue;
      blocks.push({ x, y, obj });
    }
  }
  return blocks;
}

// Índices das células com bomba (para não procurar na lista a cada passo).
function bombCells(game) {
  const set = new Set();
  for (const b of game.bombs) if (!b.ghost) set.add(game.map.index(b.x, b.y));
  return set;
}

// Marca as células de onde uma bomba do herói atingiria algum alvo.
// Retorna Map(índice da célula -> alvo). Uma célula ocupada por bloco também
// conta (o herói quebra o bloco primeiro e depois bomba dali).
function goalCells(game, hero, targets, bombs) {
  const { map } = game;
  const pierce = hero.abilities.has(Ability.EXPLOSAO_ATRAVESSAVEL);
  const passBlocks = hero.abilities.has(Ability.ATRAVESSAR_BLOCO);
  const range = heroBombRange(hero);
  const goals = new Map();
  for (const t of targets) {
    for (const [dx, dy] of DIRS) {
      for (let i = 1; i <= range; i++) {
        const cx = t.x + dx * i;
        const cy = t.y + dy * i;
        if (!map.inBounds(cx, cy)) break;
        const k = map.index(cx, cy);
        const obj = map.cells[k];
        if (obj && obj.type === ObjectType.PAREDE) break;
        // Quem atravessa blocos pode estar "dentro" de um, mas não bombar dali.
        if (!(passBlocks && obj) && !goals.has(k)) goals.set(k, t);
        if ((obj || bombs.has(k)) && !pierce) break;
      }
    }
  }
  return goals;
}

// Dijkstra com fila de prioridade (heap binário em arrays tipados).
const MAX_CELLS = MAP_COLS * MAP_ROWS;
const heapKeys = new Int32Array(MAX_CELLS * 4);
const heapCosts = new Float64Array(MAX_CELLS * 4);
const distBuf = new Float64Array(MAX_CELLS);
const prevBuf = new Int32Array(MAX_CELLS);

// Custo para o herói entrar na célula k, ou Infinity se impossível.
// walkOnly: só células por onde dá para andar agora (sem quebrar nada).
// noWait: sem nada que obrigue a esperar (bomba no caminho, bloco que já vai
// explodir, células em `avoid`); blocos que ainda precisam de dano valem,
// porque o herói gasta uma bomba neles.
// poder: Poder do herói, calculado uma vez por busca (1.0.8; antes era
// heroStat a cada célula visitada).
function stepCost(game, poder, k, bombs, passBlocks, bombStepCost, walkOnly, noWait, avoid) {
  if (avoid && avoid.has(k)) return Infinity;
  const obj = game.map.cells[k];
  if (obj) {
    const def = getObjectDef(obj.type);
    if (def.passage === Passage.NUNCA) return Infinity; // parede
    if (passBlocks) return 1;
    if (walkOnly) return Infinity;
    const remaining = obj.hp - (obj.pending || 0);
    if (remaining <= 0) return noWait ? Infinity : 1 + RESERVED_BLOCK_COST;
    return 1 + Math.ceil(remaining / poder) * bombStepCost;
  }
  if (bombs.has(k) && !passBlocks) return noWait ? Infinity : 1 + BOMB_IN_PATH_COST;
  return 1;
}

// Melhor rota até a célula de bomba mais próxima dos alvos.
// Sem `targets`, os alvos são os baús e jaulas que o herói conhece.
function findPlan(game, hero, targets = knownTargets(game, hero), { walkOnly = false, noWait = false, avoid = null } = {}) {
  const { map } = game;
  if (!targets.length) return null;
  const bombs = bombCells(game);
  const goals = goalCells(game, hero, targets, bombs);
  if (!goals.size) return null;

  const passBlocks = hero.abilities.has(Ability.ATRAVESSAR_BLOCO);
  // Tempo do pavio convertido em passos: quantas células o herói andaria
  // enquanto espera uma bomba explodir.
  const bombStepCost = BOMB_FUSE_SECONDS * tilesPerSecond(heroStat(hero, 'velocidade'));
  const poder = heroStat(hero, 'poder');
  const n = map.cols * map.rows;
  const dist = distBuf;
  const prev = prevBuf;
  dist.fill(Infinity, 0, n);
  const startK = map.index(hero.x, hero.y);
  dist[startK] = 0;
  prev[startK] = -1;

  let size = 0;
  const push = (k, cost) => {
    let i = size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapCosts[p] <= cost) break;
      heapKeys[i] = heapKeys[p];
      heapCosts[i] = heapCosts[p];
      i = p;
    }
    heapKeys[i] = k;
    heapCosts[i] = cost;
  };
  push(startK, 0);

  while (size > 0) {
    const k = heapKeys[0];
    const cost = heapCosts[0];
    // pop
    size--;
    if (size > 0) {
      const lk = heapKeys[size];
      const lc = heapCosts[size];
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= size) break;
        const r = l + 1;
        const m = r < size && heapCosts[r] < heapCosts[l] ? r : l;
        if (heapCosts[m] >= lc) break;
        heapKeys[i] = heapKeys[m];
        heapCosts[i] = heapCosts[m];
        i = m;
      }
      heapKeys[i] = lk;
      heapCosts[i] = lc;
    }
    if (cost > dist[k]) continue;

    // Célula de bomba válida: sem bomba em cima agora (com bomba, procura outra).
    if (goals.has(k) && !bombs.has(k)) {
      const path = [];
      for (let c = k; c !== startK; c = prev[c]) path.push({ x: c % map.cols, y: Math.floor(c / map.cols) });
      path.reverse();
      return { spot: { x: k % map.cols, y: Math.floor(k / map.cols) }, target: goals.get(k), path };
    }
    const x = k % map.cols;
    const y = (k - x) / map.cols;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= map.cols || ny >= map.rows) continue;
      const nk = ny * map.cols + nx;
      const nc = cost + stepCost(game, poder, nk, bombs, passBlocks, bombStepCost, walkOnly, noWait, avoid);
      if (nc < dist[nk]) {
        dist[nk] = nc;
        prev[nk] = k;
        push(nk, nc);
      }
    }
  }
  return null;
}

function planIsValid(game, hero) {
  const { plan } = hero;
  if (!plan || !focusIsValid(game, hero)) return false;
  if (game.time - plan.createdAt > PLAN_MAX_AGE_SECONDS) return false;
  const t = plan.target;
  return game.map.getObject(t.x, t.y) === t.obj && needsDamage(t.obj);
}

// Escolhe o próximo alvo:
// 1) logo depois de bombar um baú/jaula, com bomba sobrando: o alvo mais
//    próximo da lista de prioridade (as reservas do herói e os livres) que dá
//    para alcançar sem esperar nada — pode ser o mesmo baú por outro lado, o
//    2º mais próximo, o 3º...;
// 2) senão: o alvo atual (rota que pode esperar bombas/blocos);
// 3) senão: o alvo livre mais próximo; 4) sem nenhum livre, ajuda num reservado;
// 5) sem nenhum baú/jaula: o Objeto_Destrutivo mais próximo.
function makePlan(game, hero, avoid = null) {
  pruneClaims(game, hero);
  if (hero.focus && !focusIsValid(game, hero)) hero.focus = null;
  let plan = null;
  let shared = false;
  const spare = hasSpareBomb(hero);
  const focus = hero.focus && !hero.focus.shared ? hero.focus : null;
  const next = hero.nextTarget;
  hero.nextTarget = false;
  if (next && spare) plan = findPlan(game, hero, knownTargets(game, hero), { noWait: true, avoid });
  if (!plan && focus) plan = findPlan(game, hero, [focus]);
  if (!plan) plan = findPlan(game, hero, knownTargets(game, hero));
  if (!plan) {
    plan = findPlan(game, hero, knownTargets(game, hero, { includeClaimed: true }));
    shared = !!plan && claimedByOther(plan.target.obj, hero);
  }
  // Última da última prioridade: quebrar um Objeto_Destrutivo perto dele
  // (até BLOCK_TARGET_MAX_STEPS de caminho), para não se afastar dos baús que
  // ainda vão precisar dele quando as bombas de agora explodirem.
  // Com o mapa já concluído (sem baús e jaulas) não: ele está para resetar, e
  // o reset espera as bombas do mapa explodirem.
  if (!plan && game.hasPriorityLeft() && hero.energy >= heroMaxEnergy(hero) * BLOCK_MIN_ENERGY) {
    plan = findPlan(game, hero, knownBlocks(game, hero), { noWait: true });
    if (plan && plan.cost > BLOCK_TARGET_MAX_STEPS) plan = null;
  }
  if (!plan) {
    hero.focus = null;
    hero.plan = null;
    hero.path = [];
    hero.idle = true;
    hero.thinkCooldown = IDLE_RETHINK_SECONDS;
    return false;
  }
  setFocus(hero, plan.target, shared);
  hero.idle = false;
  hero.plan = { spot: plan.spot, target: plan.target, createdAt: game.time };
  hero.path = plan.path;
  return true;
}

// Caminho travado (bomba, bloco que já vai explodir...): com bomba sobrando,
// segue para o próximo alvo da lista que dá para alcançar andando por
// caminho já aberto, em vez de ficar parado. Não abre caminho novo quebrando
// blocos só para não esperar: nos testes isso gastava a Bateria em blocos e
// destruía bem menos baús. Retorna true se achou outro caminho.
const DETOUR_RETRY_SECONDS = 1;        // sem desvio possível: tenta de novo depois

function detour(game, hero, avoid = null) {
  if (!hasSpareBomb(hero) || game.time < (hero.noDetourUntil || 0)) return false;
  const plan = findPlan(game, hero, knownTargets(game, hero), { noWait: true, walkOnly: true, avoid });
  if (!plan) {
    hero.noDetourUntil = game.time + DETOUR_RETRY_SECONDS;
    return false;
  }
  setFocus(hero, plan.target);
  hero.idle = false;
  hero.plan = { spot: plan.spot, target: plan.target, createdAt: game.time };
  hero.path = plan.path;
  return true;
}

function waitABit(hero, waitingBomb = false) {
  hero.waitingBomb = waitingBomb;
  hero.thinkCooldown = WAIT_RETHINK_SECONDS;
}

function heroThink(game, hero, dt) {
  if (hero.thinkCooldown > 0) {
    hero.thinkCooldown -= dt;
    return;
  }
  hero.waitingBomb = false;
  if (hero.focus && !focusIsValid(game, hero)) hero.focus = null;

  if (!planIsValid(game, hero) && !makePlan(game, hero)) return;

  // Chegou na célula da bomba: bomba o alvo (baú/jaula, ou o bloco do caminho).
  if (!hero.path.length) {
    const target = hero.plan.target.obj;
    const hits = game.canBombCell(hero, hero.x, hero.y) ? usefulHits(game, hero, hero.x, hero.y) : [];
    if (!hits.some((h) => h.obj === target || isPriorityObject(h.obj))) {
      hero.plan = null; // célula ocupada ou alvo já resolvido: procura outro
      return;
    }
    if (game.canPlaceBomb(hero)) {
      game.placeBomb(hero);
      hero.plan = null;
      hero.nextTarget = true;
    } else {
      waitABit(hero, true); // todas as bombas no mapa: espera uma explodir
    }
    return;
  }

  // Seguindo a rota
  const next = hero.path[0];
  if (game.canHeroEnter(hero, next.x, next.y)) {
    hero.path.shift();
    hero.moveTo = next;
    hero.progress = 0;
    return;
  }

  const dx = next.x - hero.x;
  const dy = next.y - hero.y;

  // Bomba no caminho: chuta (Arremessar Bomba) ou espera ela explodir.
  const bomb = game.solidBombAt(next.x, next.y);
  if (bomb && game.map.isEmpty(next.x, next.y)) {
    if (hero.abilities.has(Ability.ARREMESSAR_BOMBA) && (bomb.slide || game.kick(bomb, dx, dy))) {
      hero.thinkCooldown = 0.1; // espera a bomba sair da frente
    } else if (!detour(game, hero)) {
      waitABit(hero);
    }
    return;
  }

  // Bloco no caminho: quebra (ou espera a bomba que já vai quebrá-lo).
  const obj = game.map.getObject(next.x, next.y);
  if (obj && getObjectDef(obj.type).destructible) {
    if (!needsDamage(obj)) {
      if (!detour(game, hero)) waitABit(hero); // bloco já vai explodir
    } else if (game.canPlaceBomb(hero)) {
      game.placeBomb(hero);
    } else if (hero.activeBombs < heroBombCount(hero) && !game.canBombCell(hero, hero.x, hero.y)) {
      // Já tem bomba nesta célula (só cabe 1): procura outra célula livre de
      // onde uma bomba também atinja o bloco, em vez de ficar na fila.
      // Só vale a pena se chegar lá for mais rápido que esperar a bomba daqui explodir.
      const bombHere = game.bombAt(hero.x, hero.y);
      const block = { x: next.x, y: next.y, obj };
      const alt = bombHere && bombHere.timer < 1 ? null : findPlan(game, hero, [block], { walkOnly: true });
      const walkSeconds = alt ? alt.path.length / tilesPerSecond(heroStat(hero, 'velocidade')) : Infinity;
      if (alt && alt.path.length && (!bombHere || walkSeconds < bombHere.timer)) {
        hero.plan = { spot: alt.spot, target: block, createdAt: game.time };
        hero.path = alt.path;
      } else if (!detour(game, hero, new Set([game.map.index(next.x, next.y)]))) {
        // Não há outra célula melhor: espera a bomba daqui explodir.
        hero.waitingBomb = true;
        hero.thinkCooldown = bombHere ? bombHere.timer + 0.05 : IDLE_RETHINK_SECONDS;
      }
    } else {
      waitABit(hero, true);
    }
    return;
  }

  hero.plan = null; // parede ou algo inesperado: recalcula
}
