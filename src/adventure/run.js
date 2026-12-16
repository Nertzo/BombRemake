// Modo Aventura (0.9.92): uma partida (uma fase). Sem tela: a interface
// (src/ui/adventure-ui.js) chama update(dt, input) e desenha o estado.
// Reaproveita do Caça ao Tesouro: GameMap (paredes), createObject, a regra de
// preenchimento dos blocos (FILL_CHANCE e SPAWN_TABLE, sem baús), temas,
// tilesPerSecond, heroStat/heroBombCount/heroBombRange e o formato de bombas
// e explosões que drawBombs/drawExplosions já sabem desenhar.

// Chance de uma célula livre virar bloco: a mesma do Caça ao Tesouro
// (FILL_CHANCE × parte dos blocos na SPAWN_TABLE), já que aqui não há baús.
function advBlockChance() {
  const total = SPAWN_TABLE.reduce((s, e) => s + e.chance, 0);
  const block = SPAWN_TABLE.find((e) => e.type === ObjectType.DESTRUTIVO).chance;
  return FILL_CHANCE * (block / total) * ADV_BLOCK_FACTOR;
}
const ADV_BLOCK_FACTOR = 0.8; // 1.0.0: 20% menos blocos que o Caça ao Tesouro

const ADV_DIRS = Object.freeze({ up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] });

class AdventureRun {
  // carry: { hp, shield } da fase anterior da jornada (1.0.3), ou null.
  constructor({ hero, phase, rng = Math.random, carry = null }) {
    this.rng = rng;
    this.hero = hero;
    this.phase = phase;
    this.boss = advIsBossPhase(phase);
    this.time = 0;
    this.state = 'playing'; // 'playing' | 'won' | 'lost'
    this.essence = 0;
    this.kills = 0;
    this.bombs = [];
    this.explosions = [];
    this.popups = [];
    this.buildMap();
    this.player = {
      x: 0, y: 0, px: 0, py: 0, move: null, dir: 'down', walk: 0,
      // Vida = Estamina do herói; as bombas dele tiram o Poder inteiro dela.
      hp: advHeroMaxHp(hero), maxHp: advHeroMaxHp(hero), invul: 0, // +Vida: +20% (1.0.4)
      shield: advHeroShield(hero), maxShield: advHeroShield(hero), // 0.9.96: só contra as próprias bombas
      // 0.9.95: Velocidade 1 a 300 → 1 a 7 células/s, em linha reta; 300+ = teto.
      speed: advHeroSpeed(heroStat(hero, 'velocidade')),
      // Dano de cada explosão = Poder do herói (mais Poder, mais dano).
      bombs: heroBombCount(hero), range: heroBombRange(hero), power: Math.max(1, heroStat(hero, 'poder')),
      // Habilidades do Caça ao Tesouro que valem na Aventura (1.0.6).
      pierce: hero.abilities.has(Ability.EXPLOSAO_ATRAVESSAVEL),
      passBlocks: hero.abilities.has(Ability.ATRAVESSAR_BLOCO),
      ghost: hero.abilities.has(Ability.BOMBA_FANTASMA),
      // Artefatos (1.0.6): +% de dano em criaturas (inimigos comuns) e em chefões.
      creatureBonus: heroArtifactValue(hero, ArtifactPower.DANO_CRIATURA) / 100,
      bossBonus: heroArtifactValue(hero, ArtifactPower.DANO_CHEFAO) / 100,
    };
    if (carry) { // a vida e o Escudo continuam da fase anterior
      this.player.hp = Math.max(1, Math.min(this.player.maxHp, Math.ceil(carry.hp)));
      this.player.shield = Math.max(0, Math.min(this.player.maxShield, carry.shield));
    }
    this.enemyType = ENEMY_DEFS[Math.floor(rng() * ENEMY_DEFS.length)].id; // 1 tipo por fase
    this.enemies = [];
    this.spawnPhaseEnemies();
  }

  // ---------- Mapa ----------
  buildMap() {
    const map = new GameMap(ADV_COLS, ADV_ROWS);
    map.theme = randomMapTheme();
    const chance = advBlockChance();
    for (let y = 0; y < map.rows; y++) {
      for (let x = 0; x < map.cols; x++) {
        if (!map.isEmpty(x, y) || x + y < ADV_SPAWN_SAFE) continue; // canto do jogador livre
        if (this.rng() < chance) map.placeObject(x, y, createObject(ObjectType.DESTRUTIVO));
      }
    }
    this.map = map;
    // Portal: escondido em um dos blocos.
    const blocks = [];
    for (let y = 0; y < map.rows; y++) for (let x = 0; x < map.cols; x++) {
      const o = map.getObject(x, y);
      if (o && o.type === ObjectType.DESTRUTIVO && x + y > 6) blocks.push({ x, y });
    }
    const spot = blocks[Math.floor(this.rng() * blocks.length)] || { x: map.cols - 1, y: map.rows - 1 };
    if (!map.getObject(spot.x, spot.y)) map.placeObject(spot.x, spot.y, createObject(ObjectType.DESTRUTIVO));
    this.portal = { x: spot.x, y: spot.y, revealed: false, penalties: 0, indestructible: false };
  }

  get portalActive() {
    return this.portal.revealed && this.enemies.length === 0;
  }

  // Célula bloqueada para andar: parede, bloco ou bomba (fora do mapa também).
  // Bombas Fantasma não bloqueiam ninguém (1.0.6).
  blocked(x, y) {
    if (!this.map.inBounds(x, y)) return true;
    if (this.map.getObject(x, y)) return true;
    return this.bombs.some((b) => b.x === x && b.y === y && !b.ghost);
  }

  // Para o jogador: com Atravessar Bloco (1.0.6), só a parede e a borda bloqueiam.
  playerBlocked(x, y) {
    if (!this.player.passBlocks) return this.blocked(x, y);
    if (!this.map.inBounds(x, y)) return true;
    const obj = this.map.getObject(x, y);
    return !!(obj && obj.type === ObjectType.PAREDE);
  }

  // ---------- Inimigos ----------
  spawnPhaseEnemies() {
    const n = ADV_ENEMY.minCount + Math.floor(this.rng() * (ADV_ENEMY.maxCount - ADV_ENEMY.minCount + 1));
    if (this.boss) {
      const def = ADV_BOSS_DEFS[Math.floor(this.rng() * ADV_BOSS_DEFS.length)];
      this.spawnEnemy(this.freeFarCell(), { boss: def });
      for (let i = 0; i < def.escorts; i++) this.spawnEnemy(this.freeFarCell());
      this.baseCount = def.escorts + 1;
    } else {
      for (let i = 0; i < n; i++) this.spawnEnemy(this.freeFarCell());
      this.baseCount = n;
    }
  }

  // Célula vazia longe do jogador (para nascer inimigo).
  freeFarCell(minDist = 8) {
    const cells = [];
    for (let y = 0; y < this.map.rows; y++) for (let x = 0; x < this.map.cols; x++) {
      if (!this.map.getObject(x, y) && x + y >= minDist) cells.push({ x, y });
    }
    if (!cells.length) return { x: this.map.cols - 1, y: this.map.rows - 1 };
    return cells[Math.floor(this.rng() * cells.length)];
  }

  spawnEnemy(cell, { boss = null, chase = false } = {}) {
    const hp = advEnemyHp(this.phase) * (boss ? boss.hpMultiplier : 1);
    this.enemies.push({
      id: (this.nextEnemyId = (this.nextEnemyId || 0) + 1),
      type: (boss && boss.sprite) || this.enemyType,
      boss, x: cell.x, y: cell.y, px: cell.x, py: cell.y, move: null, dir: 'down', walk: 0,
      hp, maxHp: hp,
      speed: advEnemySpeed(this.phase) * (boss ? boss.speedMultiplier : 1),
      chase: chase || !!(boss && boss.alwaysChase), // penalidade do portal e chefão: sempre perseguem
      hitBy: new Set(),
    });
  }

  // Linha de visão: mesma linha ou coluna, sem parede/bloco no meio.
  seesPlayer(e) {
    const p = this.player;
    const ex = e.x, ey = e.y, tx = Math.round(p.px), ty = Math.round(p.py);
    if (ex !== tx && ey !== ty) return false;
    const dist = Math.abs(ex - tx) + Math.abs(ey - ty);
    if (dist > ADV_ENEMY.sightCells) return false;
    const sx = Math.sign(tx - ex), sy = Math.sign(ty - ey);
    for (let i = 1; i < dist; i++) if (this.map.getObject(ex + sx * i, ey + sy * i)) return false;
    return true;
  }

  // Próximo passo até o jogador (busca em largura), ou null.
  stepToward(e) {
    const cols = this.map.cols;
    const key = (x, y) => y * cols + x;
    const start = key(e.x, e.y);
    const goal = key(Math.round(this.player.px), Math.round(this.player.py));
    if (start === goal) return null;
    const parent = new Map([[start, -1]]);
    const queue = [start];
    for (let qi = 0; qi < queue.length; qi++) {
      const k = queue[qi];
      if (k === goal) {
        let cur = k;
        while (parent.get(cur) !== start) cur = parent.get(cur);
        return { x: cur % cols, y: Math.floor(cur / cols) };
      }
      const x = k % cols, y = Math.floor(k / cols);
      for (const [dx, dy] of Object.values(ADV_DIRS)) {
        const nx = x + dx, ny = y + dy, nk = key(nx, ny);
        if (!this.map.inBounds(nx, ny) || parent.has(nk) || (nk !== goal && this.blocked(nx, ny))) continue;
        parent.set(nk, k);
        queue.push(nk);
      }
    }
    return null;
  }

  chooseEnemyStep(e) {
    let next = null;
    if (e.chase) next = this.stepToward(e);
    else if (this.seesPlayer(e)) {
      const p = this.player;
      next = { x: e.x + Math.sign(Math.round(p.px) - e.x), y: e.y + Math.sign(Math.round(p.py) - e.y) };
      if (this.blocked(next.x, next.y)) next = null;
    }
    if (!next) {
      // Passeio: segue na mesma direção quase sempre; senão, uma direção livre.
      const free = Object.entries(ADV_DIRS).filter(([, [dx, dy]]) => !this.blocked(e.x + dx, e.y + dy));
      if (!free.length) return null;
      const same = free.find(([d]) => d === e.dir);
      const [d, [dx, dy]] = same && this.rng() < 0.75 ? same : free[Math.floor(this.rng() * free.length)];
      e.dir = d;
      return { x: e.x + dx, y: e.y + dy };
    }
    return next;
  }

  // ---------- Movimento em grade (jogador e inimigos) ----------
  // Avança o passo atual e devolve o tempo que sobrou depois de chegar na
  // célula (1.0.0): esse resto já vai para o próximo passo, sem tranco.
  stepMover(m, dt, speed) {
    if (!m.move) return 0;
    m.move.t += speed * dt;
    m.walk += dt;
    let left = 0;
    if (m.move.t >= 1) {
      left = (m.move.t - 1) / speed;
      m.x = m.move.x; m.y = m.move.y; m.move = null;
    }
    m.px = m.move ? m.x + (m.move.x - m.x) * m.move.t : m.x;
    m.py = m.move ? m.y + (m.move.y - m.y) * m.move.t : m.y;
    return left;
  }

  // Jogador (1.0.0): virar para trás no meio do passo vale na hora, e o
  // tempo que sobra ao chegar numa célula já continua para a próxima.
  movePlayer(dt, dir) {
    const p = this.player;
    if (dir) p.dir = dir;
    if (p.move && dir) {
      const [dx, dy] = ADV_DIRS[dir];
      if (dx === -(p.move.x - p.x) && dy === -(p.move.y - p.y)) {
        const ox = p.x, oy = p.y;
        p.x = p.move.x; p.y = p.move.y;
        p.move = { x: ox, y: oy, t: 1 - p.move.t };
      }
    }
    let budget = dt;
    for (let guard = 0; guard < 200 && budget > 0; guard++) {
      if (!p.move) {
        if (!dir) break;
        const [dx, dy] = ADV_DIRS[dir];
        if (this.playerBlocked(p.x + dx, p.y + dy)) break;
        this.startMove(p, p.x + dx, p.y + dy);
      }
      budget = this.stepMover(p, budget, p.speed);
    }
    if (!p.move && !dir) p.walk = 0;
  }

  startMove(m, x, y) {
    const dx = x - m.x, dy = y - m.y;
    m.dir = dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up';
    m.move = { x, y, t: 0 };
  }

  // ---------- Bombas e explosões ----------
  placeBomb() {
    const p = this.player;
    const cx = Math.round(p.px), cy = Math.round(p.py);
    if (this.bombs.filter((b) => b.owner === 'player').length >= p.bombs) return false;
    if (this.map.getObject(cx, cy)) return false;
    // Bomba Fantasma (1.0.6): pode ir numa célula que já tem bomba.
    if (!p.ghost && this.bombs.some((b) => b.x === cx && b.y === cy)) return false;
    this.bombs.push({ x: cx, y: cy, timer: ADV_FUSE_SECONDS, owner: 'player', range: p.range, power: p.power, pierce: p.pierce, ghost: p.ghost });
    return true;
  }

  explode(bomb) {
    this.bombs = this.bombs.filter((b) => b !== bomb);
    const cells = [{ x: bomb.x, y: bomb.y }];
    // Portal já indestrutível (0.9.93) não conta mais como acertado.
    const portalWasOpen = this.portal.revealed && !this.portal.indestructible;
    let portalHit = portalWasOpen && bomb.x === this.portal.x && bomb.y === this.portal.y;
    for (const [dx, dy] of Object.values(ADV_DIRS)) {
      for (let i = 1; i <= bomb.range; i++) {
        const x = bomb.x + dx * i, y = bomb.y + dy * i;
        if (!this.map.inBounds(x, y)) break;
        const obj = this.map.getObject(x, y);
        if (obj && obj.type === ObjectType.PAREDE) break;
        cells.push({ x, y });
        if (portalWasOpen && x === this.portal.x && y === this.portal.y) portalHit = true;
        // Reação em cadeia: as bombas da célula explodem junto. Bomba Fantasma
        // não segura a explosão; Explosão Atravessável (1.0.6) segue até o fim do Range.
        const others = this.bombs.filter((b) => b.x === x && b.y === y);
        for (const other of others) other.timer = Math.min(other.timer, 0.05);
        const solidBomb = others.some((b) => !b.ghost);
        if (obj) {
          this.map.cells[this.map.index(x, y)] = null; // qualquer explosão destrói o bloco
          if (x === this.portal.x && y === this.portal.y) this.portal.revealed = true;
        }
        if ((obj || solidBomb) && !bomb.pierce) break;
      }
    }
    this.explosions.push({ cells, timer: EXPLOSION_VISUAL_SECONDS, power: bomb.power, owner: bomb.owner, hit: new Set() });
    // Penalidade: explosão no portal já revelado = o dobro de inimigos da fase, perseguindo.
    // 0.9.93: o portal destruído reaparece em outro lugar (já à vista) e fica
    // indestrutível: a penalidade acontece uma vez só.
    if (portalHit) {
      this.portal.penalties++;
      for (let i = 0; i < this.baseCount * 2; i++) this.spawnEnemy({ x: this.portal.x, y: this.portal.y }, { chase: true });
      this.popups.push({ x: this.portal.x, y: this.portal.y, text: `+${this.baseCount * 2} inimigos!`, color: '#ff6a6a', timer: 1.6 });
      const spot = this.newPortalSpot();
      Object.assign(this.portal, { x: spot.x, y: spot.y, revealed: true, indestructible: true });
      this.popups.push({ x: spot.x, y: spot.y, text: 'Portal!', color: '#7ff0ff', timer: 1.6 });
    }
  }

  // Lugar novo do portal: célula livre (sem bloco, parede ou bomba), longe
  // do lugar antigo e do jogador quando possível.
  newPortalSpot() {
    const p = this.player, old = this.portal;
    const cells = [];
    for (let y = 0; y < this.map.rows; y++) for (let x = 0; x < this.map.cols; x++) {
      if (this.map.getObject(x, y) || this.bombs.some((b) => b.x === x && b.y === y)) continue;
      if (x === old.x && y === old.y) continue;
      cells.push({ x, y, d: Math.abs(x - old.x) + Math.abs(y - old.y) + Math.abs(x - Math.round(p.px)) + Math.abs(y - Math.round(p.py)) });
    }
    const far = cells.filter((c) => c.d >= 10);
    const pool = far.length ? far : cells;
    return pool.length ? pool[Math.floor(this.rng() * pool.length)] : { x: old.x, y: old.y };
  }

  // Dano das explosões ativas em quem estiver nas células (uma vez por explosão).
  applyExplosionDamage() {
    const p = this.player;
    for (const ex of this.explosions) {
      if (ex.timer < EXPLOSION_VISUAL_SECONDS - 0.4) continue; // só no começo do fogo
      const inFire = (px, py) => ex.cells.some((c) => c.x === Math.round(px) && c.y === Math.round(py));
      if (!ex.hit.has('player') && inFire(p.px, p.py)) {
        ex.hit.add('player');
        this.hurtPlayer(ex.power, ex.owner === 'player'); // dano inteiro; a própria bomba bate antes no Escudo
      }
      for (const e of this.enemies) {
        if (ex.hit.has(e.id) || !inFire(e.px, e.py)) continue;
        ex.hit.add(e.id);
        // Artefatos (1.0.6): +% de dano em criaturas ou em chefões.
        const bonus = ex.owner === 'player' ? (e.boss ? p.bossBonus : p.creatureBonus) : 0;
        const dmg = ex.power * (1 + bonus);
        e.hp -= dmg;
        this.popups.push({ x: e.px, y: e.py - 0.4, text: `-${Math.round(dmg).toLocaleString('pt-BR')}`, color: '#fff', timer: 0.7 });
      }
    }
    for (const e of this.enemies.filter((x) => x.hp <= 0)) this.killEnemy(e);
  }

  killEnemy(e) {
    this.enemies = this.enemies.filter((x) => x !== e);
    this.kills++;
    const [min, max] = e.boss ? e.boss.essence : [ADV_ENEMY.essenceMin, ADV_ENEMY.essenceMax];
    const got = Math.round((min + this.rng() * (max - min)) * 100) / 100;
    this.essence += got;
    this.popups.push({ x: e.px, y: e.py, text: `+${got.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, color: ESSENCE_COLOR, timer: 1.2 });
  }

  // ownBomb: dano da bomba do próprio herói, que o Escudo segura primeiro.
  hurtPlayer(damage = 1, ownBomb = false) {
    const p = this.player;
    if (p.invul > 0 || this.state !== 'playing') return;
    if (ownBomb && p.shield > 0) {
      // Escudo Reforçado (1.0.4): cada ponto de dano gasta 20% menos Escudo.
      const cost = this.hero.abilities.has(Ability.ESCUDO_REFORCADO) ? 1 - ABILITY_VALUES.escudoReforcadoReducao : 1;
      const spent = Math.min(p.shield, damage * cost);
      p.shield -= spent;
      damage = Math.max(0, damage - spent / cost);
      this.popups.push({ x: p.px, y: p.py - 0.8, text: `Escudo -${Math.round(spent).toLocaleString('pt-BR')}`, color: '#7fd0ff', timer: 1 });
      if (damage <= 1e-9) { p.invul = ADV_HIT_INVULNERABLE; return; }
    }
    p.hp = Math.max(0, p.hp - damage);
    p.invul = ADV_HIT_INVULNERABLE;
    this.popups.push({ x: p.px, y: p.py - 0.5, text: `-${Math.round(damage).toLocaleString('pt-BR')}`, color: '#ff5a5a', timer: 1 });
    if (p.hp <= 0) this.state = 'lost';
  }

  // ---------- Quadro ----------
  // input: { dir: 'up'|'down'|'left'|'right'|null, bomb: bool }
  update(dt, input = {}) {
    if (this.state !== 'playing') return;
    this.time += dt;
    const p = this.player;
    p.invul = Math.max(0, p.invul - dt);
    if (input.bomb) this.placeBomb();
    // Jogador: anda de célula em célula; pode sair da bomba em que está.
    this.movePlayer(dt, input.dir || null);

    for (const e of this.enemies) {
      let budget = dt;
      for (let guard = 0; guard < 4 && budget > 0; guard++) {
        if (!e.move) {
          const next = this.chooseEnemyStep(e);
          if (!next) break;
          this.startMove(e, next.x, next.y);
        }
        budget = this.stepMover(e, budget, e.speed);
      }
      // Dano por contato (encostar ou atravessar).
      const reach = 0.6 * (e.boss ? e.boss.scale * 0.8 : 1);
      if (Math.abs(e.px - p.px) < reach && Math.abs(e.py - p.py) < reach) this.hurtPlayer(e.boss ? e.boss.contactDamage : ADV_ENEMY.contactDamage);
    }

    for (const b of [...this.bombs]) {
      b.timer -= dt;
      if (b.timer <= 0 && this.bombs.includes(b)) this.explode(b);
    }
    this.applyExplosionDamage();
    for (const ex of this.explosions) ex.timer -= dt;
    this.explosions = this.explosions.filter((ex) => ex.timer > 0);
    for (const pp of this.popups) pp.timer -= dt;
    this.popups = this.popups.filter((pp) => pp.timer > 0);

    // Portal ativo (todos os inimigos mortos e já revelado): entrar = fase concluída.
    if (this.state === 'playing' && this.portalActive && !p.move
      && p.x === this.portal.x && p.y === this.portal.y) this.state = 'won';
  }
}
