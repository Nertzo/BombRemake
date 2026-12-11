// Inteligência artificial dos heróis.
//
// O herói procura, pelo caminho que consegue percorrer, a célula mais próxima
// de onde uma bomba dele atingiria algum objeto. Se existir um caminho aberto
// até um ponto que atinja um baú ou uma jaula, esse ponto tem prioridade,
// mesmo que esteja mais longe. Objetos que já vão ser destruídos por bombas
// colocadas são ignorados.

const IDLE_RETHINK_SECONDS = 1;

function isPriorityTarget(obj) {
  const { category } = getObjectDef(obj.type);
  return category === Category.BAU || category === Category.JAULA;
}

// Objetos que uma bomba do herói em (x, y) atingiria e que ainda precisam de dano.
function usefulHits(game, hero, x, y) {
  const pierce = hero.abilities.has(Ability.EXPLOSAO_ATRAVESSAVEL);
  const { hits } = game.computeBlast(x, y, hero.stats.distancia, pierce);
  return hits.filter(({ obj }) => getObjectDef(obj.type).destructible && (obj.pending || 0) < obj.hp);
}

function findPlan(game, hero) {
  const { map } = game;
  const key = (x, y) => y * map.cols + x;
  const canKick = hero.abilities.has(Ability.ARREMESSAR_BOMBA);
  const start = { x: hero.x, y: hero.y };
  const prev = new Map([[key(start.x, start.y), null]]);
  const queue = [start];
  let nearest = null;
  let priority = null;

  while (queue.length) {
    const c = queue.shift();
    if (game.isFreeForBomb(c.x, c.y)) {
      const hits = usefulHits(game, hero, c.x, c.y);
      if (hits.length) {
        const pri = hits.find((h) => isPriorityTarget(h.obj));
        if (pri) { priority = { spot: c, target: pri }; break; }
        if (!nearest) nearest = { spot: c, target: hits[0] };
      }
    }
    for (const [dx, dy] of DIRS) {
      const nx = c.x + dx;
      const ny = c.y + dy;
      if (!map.inBounds(nx, ny) || prev.has(key(nx, ny))) continue;
      let ok = game.canHeroEnter(hero, nx, ny);
      if (!ok && canKick) {
        const bomb = game.bombAt(nx, ny);
        ok = !!bomb && map.isEmpty(nx, ny) && game.canKick(bomb, dx, dy);
      }
      if (!ok) continue;
      prev.set(key(nx, ny), c);
      queue.push({ x: nx, y: ny });
    }
  }

  const chosen = priority || nearest;
  if (!chosen) return null;
  const path = [];
  for (let c = chosen.spot; c && !(c.x === start.x && c.y === start.y); c = prev.get(key(c.x, c.y))) {
    path.unshift({ x: c.x, y: c.y });
  }
  return { spot: chosen.spot, target: chosen.target, path };
}

function heroThink(game, hero, dt) {
  if (hero.thinkCooldown > 0) {
    hero.thinkCooldown -= dt;
    return;
  }

  // Chegou no ponto da bomba
  if (hero.plan && hero.x === hero.plan.spot.x && hero.y === hero.plan.spot.y) {
    if (usefulHits(game, hero, hero.x, hero.y).length === 0 || !game.isFreeForBomb(hero.x, hero.y)) {
      hero.plan = null; // alvo já resolvido por outra bomba: procura outro
    } else if (game.canPlaceBomb(hero)) {
      game.placeBomb(hero);
      hero.plan = null;
      return;
    } else {
      hero.waitingBomb = true; // todas as bombas no mapa: espera uma explodir
      return;
    }
  }
  hero.waitingBomb = false;

  // Seguindo o caminho
  if (hero.plan && hero.path.length) {
    const next = hero.path[0];
    if (game.canHeroEnter(hero, next.x, next.y)) {
      hero.path.shift();
      hero.moveTo = next;
      hero.progress = 0;
      return;
    }
    const bomb = game.bombAt(next.x, next.y);
    if (bomb && hero.abilities.has(Ability.ARREMESSAR_BOMBA)) {
      if (bomb.slide || game.kick(bomb, next.x - hero.x, next.y - hero.y)) {
        hero.thinkCooldown = 0.1; // espera a bomba sair da frente
        return;
      }
    }
    // Caminho bloqueado (ex.: bomba colocada no meio): planeja de novo
  }

  const plan = findPlan(game, hero);
  if (!plan) {
    hero.plan = null;
    hero.path = [];
    hero.idle = true;
    hero.thinkCooldown = IDLE_RETHINK_SECONDS;
    return;
  }
  hero.idle = false;
  hero.plan = { spot: plan.spot, target: plan.target };
  hero.path = plan.path;
}
