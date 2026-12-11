// Estado e regras da partida: heróis, bombas, explosões e o tempo.

const BOMB_FUSE_SECONDS = 5;        // tempo até a bomba explodir
const EXPLOSION_VISUAL_SECONDS = 0.4;
const KICK_TILES_PER_SECOND = 8;    // velocidade da bomba arremessada (provisório)
// Recuperação padrão de todo herói dentro do mapa (sem precisar sair dele).
const MAP_STAMINA_PER_MINUTE = 0.5;
const STAMINA_PER_BOMB = 0.2;            // estamina gasta por bomba colocada

function hasStaminaForBomb(hero) {
  return hero.stamina + 1e-9 >= STAMINA_PER_BOMB;
}
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const MAP_RESET_DELAY_SECONDS = 2;   // espera após limpar o mapa antes de gerar outro
const COIN_POPUP_SECONDS = 1.2;

const HeroLocation = Object.freeze({
  MAPA: 'mapa',         // trabalhando no mapa
  CASA: 'casa',         // descansando na casa (taxa do tier)
});

const HERO_LIMIT = 15;                     // máximo de heróis por jogador

// Recompensas por mapas concluídos (mapa concluído = todos os baús e jaulas destruídos).
const MAP_REWARD_CHEST_EVERY = 5;   // a cada 5 mapas: 5 baús abertos na hora
const MAP_REWARD_CHEST_COUNT = 5;
const MAP_REWARD_HERO_EVERY = 10;   // a cada 10 mapas: 1 herói aleatório
const MAP_REWARD_CHEST_CHANCES = Object.freeze([
  { type: ObjectType.BAU_TIER01, chance: 95 },
  { type: ObjectType.BAU_TIER02, chance: 3 },
  { type: ObjectType.BAU_TIER03, chance: 1.989 },
  { type: ObjectType.BAU_TIER04, chance: 0.01 },
  { type: ObjectType.BAU_TIER05, chance: 0.001 },
]);

// Velocidade 1..30 -> células por segundo (provisório): 1 = 1,0 · 15 = 3,8 · 30 = 6,8
function tilesPerSecond(velocidade) {
  return 0.8 + 0.2 * velocidade;
}

class Game {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.heroes = [];       // todos os heróis adquiridos
    this.wallet = new Wallet();
    this.house = new House();
    this.shop = new Shop(rng);
    this.wheel = new LuckyWheel();
    this.bombs = [];
    this.explosions = [];
    this.popups = [];       // textos flutuando no mapa ("+0,50", "+1 Herói!")
    this.cagedHeroes = [];  // heróis das jaulas quebradas, esperando "Libertar"
    this.missions = new DailyMissions();
    this.events = [];       // avisos para a interface (recompensas, missões)
    this.time = 0;
    this.mapNumber = 0;
    this.mapsCompleted = 0; // mapas concluídos (o "Gerar novo mapa" do admin não conta)
    this.resetTimer = null;
    this.newMap();
  }

  // Heróis que estão trabalhando no mapa (os da casa não aparecem nele).
  get mapHeroes() {
    return this.heroes.filter((h) => h.location === HeroLocation.MAPA);
  }

  newMap() {
    this.map = new GameMap();
    populateMap(this.map, this.rng);
    this.mapNumber++;
    this.resetTimer = null;
    this.bombs = [];
    this.explosions = [];
    this.popups = [];
    for (const hero of this.heroes) {
      hero.activeBombs = 0;
      if (hero.location === HeroLocation.MAPA) this.placeHeroRandomly(hero);
    }
  }

  get isHeroLimitReached() {
    return this.heroes.length >= HERO_LIMIT;
  }

  // Adiciona um herói trabalhando no mapa. Retorna null se já tiver 15.
  addHero(hero) {
    if (this.isHeroLimitReached) return null;
    this.heroes.push(hero);
    hero.location = HeroLocation.MAPA;
    this.placeHeroRandomly(hero);
    return hero;
  }

  // Liberta o próximo herói das jaulas quebradas: ele entra na lista de
  // heróis e vai trabalhar no mapa. Retorna o herói, ou null se não houver.
  releaseCagedHero() {
    if (this.isHeroLimitReached) return null; // continua preso até liberar vaga
    const data = this.cagedHeroes.shift();
    return data ? this.addHero(createHero(data)) : null;
  }

  // Entrega um herói novo: vai para o mapa, ou, com 15 heróis, fica
  // esperando em "Libertar" na aba Heróis. Retorna { hero, caged }.
  grantHero(data) {
    const hero = createHero(data);
    if (this.isHeroLimitReached) {
      this.cagedHeroes.push(data);
      return { hero, caged: true };
    }
    this.addHero(hero);
    return { hero, caged: false };
  }

  // Compra na Loja (x1, x10 ou x15). Retorna a lista de { hero, caged }, ou null sem saldo.
  buyShopHeroes(quantity = this.shop.quantity) {
    const list = this.shop.buy(this.wallet, quantity);
    return list ? list.map((data) => this.grantHero(data)) : null;
  }

  buyHouse(tier) {
    return this.house.buy(tier, this.wallet);
  }

  // Laboratório · Fusão: o herói da direita é destruído e o da esquerda recebe
  // o Poder, a Velocidade e a Estamina dele (valores efetivos), guardados como
  // bônus separado dos atributos base.
  canFuse(left, right) {
    return !!left && !!right && left !== right
      && this.heroes.includes(left) && this.heroes.includes(right);
  }

  fuseHeroes(left, right) {
    if (!this.canFuse(left, right)) return null;
    const gained = {};
    for (const key of FUSION_STATS) {
      gained[key] = heroStat(right, key);
      left.fusionBonus[key] += gained[key];
    }
    this.heroes.splice(this.heroes.indexOf(right), 1);
    right.location = null;
    return gained;
  }

  // Vende um herói por 80% do preço da loja. O jogador sempre mantém pelo
  // menos 1 herói, para não ficar sem ninguém gerando moedas.
  // Bombas que ele já colocou continuam no mapa até explodir.
  sellHero(hero) {
    const idx = this.heroes.indexOf(hero);
    if (idx === -1 || this.heroes.length <= 1) return 0;
    this.heroes.splice(idx, 1);
    hero.location = null;
    const value = heroSellValue(hero);
    this.wallet.add(value);
    return value;
  }

  // Gira a roleta diária e já entrega o prêmio (moedas na carteira, herói
  // direto no mapa). Retorna { index, slice, coins, hero }, ou null se já girou hoje.
  spinWheel(now = new Date()) {
    const index = this.wheel.spin(this.rng, now);
    if (index === null) return null;
    const slice = WHEEL_SLICES[index];
    const result = { index, slice, coins: 0, hero: null, caged: false };
    if (slice.type === WheelPrize.MOEDAS) {
      this.wallet.add(slice.amount);
      result.coins = slice.amount;
    } else if (slice.type === WheelPrize.HEROI) {
      const rarity = rollRarityAmong(slice.rarities, this.rng);
      const data = randomHeroData(this.rng, rarity);
      // Com 15 heróis, o prêmio não se perde: fica esperando em "Libertar".
      Object.assign(result, this.grantHero(data));
    }
    return result;
  }

  canUpgradeHero(hero) {
    return hero.level < HERO_MAX_LEVEL && this.wallet.coins >= HERO_UPGRADE_COST;
  }

  // Upgrade: gasta 3 moedas, sobe 1 nível e dá +1 de Poder.
  // Bombas já colocadas mantêm o poder antigo; as próximas usam o novo.
  upgradeHero(hero) {
    if (!this.heroes.includes(hero) || hero.level >= HERO_MAX_LEVEL) return false;
    if (!this.wallet.spend(HERO_UPGRADE_COST)) return false;
    hero.level++;
    hero.stats.poder += HERO_UPGRADE_POWER;
    return true;
  }

  get houseHeroes() {
    return this.heroes.filter((h) => h.location === HeroLocation.CASA);
  }

  // Só é possível alocar heróis na casa depois de comprá-la.
  sendToHouse(hero) {
    if (!this.house.owned || hero.location === HeroLocation.CASA) return false;
    hero.location = HeroLocation.CASA;
    Object.assign(hero, { moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false });
    return true;
  }

  sendToMap(hero) {
    if (hero.location === HeroLocation.MAPA) return false;
    hero.location = HeroLocation.MAPA;
    // Com estamina para ao menos 1 bomba, volta trabalhando; senão descansa no mapa.
    hero.state = hasStaminaForBomb(hero) ? 'trabalhando' : 'descansando';
    this.placeHeroRandomly(hero);
    return true;
  }

  // Estamina por minuto de um herói: no mapa 0,5 (padrão), na casa a taxa
  // do tier. Soma a habilidade Restauração.
  staminaPerMinute(hero) {
    const base = hero.location === HeroLocation.CASA ? this.house.staminaPerMinute : MAP_STAMINA_PER_MINUTE;
    return base + (hero.abilities.has(Ability.RESTAURACAO) ? ABILITY_VALUES.restauracaoPorMinuto : 0);
  }

  regenStamina(hero, dt) {
    const perMinute = this.staminaPerMinute(hero);
    hero.stamina = Math.min(heroMaxStamina(hero), hero.stamina + (perMinute / 60) * dt);
  }

  // Ainda existe algum baú ou jaula no mapa? Sem eles, o mapa reseta.
  hasPriorityLeft() {
    return this.map.cells.some((o) => o && isPriorityObject(o));
  }

  pushEvent(text) {
    this.events.push({ text, time: this.time });
  }

  // Mapa concluído: conta e entrega as recompensas de 5 em 5 e de 10 em 10.
  completeMap() {
    this.mapsCompleted++;
    const n = this.mapsCompleted;
    if (n % MAP_REWARD_CHEST_EVERY === 0) {
      let coins = 0;
      const opened = [];
      for (let i = 0; i < MAP_REWARD_CHEST_COUNT; i++) {
        const { type } = pickWeighted(MAP_REWARD_CHEST_CHANCES, this.rng);
        coins += getObjectDef(type).coins;
        opened.push(type);
      }
      this.wallet.add(coins);
      this.pushEvent(`${n} mapas concluídos! ${MAP_REWARD_CHEST_COUNT} baús abertos (${opened.join(', ')}): +${coins.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} moedas`);
    }
    if (n % MAP_REWARD_HERO_EVERY === 0) {
      const { hero, caged } = this.grantHero(randomHeroData(this.rng));
      this.pushEvent(`${n} mapas concluídos! Novo herói ${hero.rarity}${caged ? ' (esperando em "Libertar")' : ''}`);
    }
  }

  // Missões diárias: conta o objeto destruído e entrega o que for concluído.
  trackMission(counter) {
    for (const m of this.missions.add(counter)) {
      let extra = '';
      if (m.reward.coins) this.wallet.add(m.reward.coins);
      if (m.reward.hero) {
        const { hero, caged } = this.grantHero(randomHeroData(this.rng));
        extra = ` · herói ${hero.rarity}${caged ? ' (esperando em "Libertar")' : ''}`;
      }
      this.pushEvent(`Missão diária concluída: ${m.label} · ${missionRewardText(m)}${extra}`);
    }
  }

  // Dano em uma célula. Se destruir o objeto, as moedas dele vão para a carteira.
  damageAt(x, y, amount) {
    const result = this.map.damage(x, y, amount);
    if (result.destroyed) {
      const def = getObjectDef(result.object.type);
      const coins = def.coins || 0;
      if (coins > 0) {
        this.wallet.add(coins);
        const text = `+${coins.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
        this.popups.push({ x, y, text, color: '#ffd84a', timer: COIN_POPUP_SECONDS });
      }
      if (def.category === Category.DESTRUTIVO) this.trackMission(MissionCounter.BLOCOS);
      if (def.category === Category.BAU) this.trackMission(MissionCounter.BAUS);
      // Jaula: um herói preso fica esperando ser libertado na aba Heróis.
      // A raridade segue a mesma tabela da Loja.
      if (def.category === Category.JAULA) {
        this.trackMission(MissionCounter.JAULAS);
        this.cagedHeroes.push(randomHeroData(this.rng));
        this.popups.push({ x, y, text: '+1 Herói!', color: '#7ee8ff', timer: COIN_POPUP_SECONDS * 1.5, duration: COIN_POPUP_SECONDS * 1.5 });
      }
    }
    return result;
  }

  placeHeroRandomly(hero) {
    const free = [];
    for (let y = 0; y < this.map.rows; y++) {
      for (let x = 0; x < this.map.cols; x++) if (this.map.isEmpty(x, y)) free.push({ x, y });
    }
    const cell = free[Math.floor(this.rng() * free.length)];
    Object.assign(hero, { x: cell.x, y: cell.y, moveTo: null, progress: 0, path: [], plan: null });
  }

  // ---------- Regras de passagem ----------

  bombAt(x, y) {
    return this.bombs.find((b) => b.x === x && b.y === y) || null;
  }

  // Herói pode entrar na célula? Paredes nunca; objetos e bombas são
  // "Não Atravessáveis", a não ser com a habilidade Atravessar Bloco.
  canHeroEnter(hero, x, y) {
    const passBlocks = hero.abilities.has(Ability.ATRAVESSAR_BLOCO);
    if (!this.map.canPass(x, y, { canPassObstacles: passBlocks })) return false;
    if (this.bombAt(x, y) && !passBlocks) return false;
    return true;
  }

  // Célula livre para uma bomba deslizar ou ser colocada.
  isFreeForBomb(x, y) {
    return this.map.isEmpty(x, y) && !this.bombAt(x, y);
  }

  // ---------- Bombas ----------

  canPlaceBomb(hero) {
    return hero.moveTo === null
      && hasStaminaForBomb(hero)
      && hero.activeBombs < hero.stats.bombas
      && this.isFreeForBomb(hero.x, hero.y);
  }

  placeBomb(hero) {
    if (!this.canPlaceBomb(hero)) return null;

    const saved = hero.abilities.has(Ability.GUARDAR_ENERGIA)
      && this.rng() < ABILITY_VALUES.guardarEnergiaChance;
    // Arredonda para não acumular erro de ponto flutuante (1 - 5 x 0,2 = 0).
    if (!saved) hero.stamina = Math.max(0, Math.round((hero.stamina - STAMINA_PER_BOMB) * 1e6) / 1e6);

    const bomb = {
      owner: hero,
      x: hero.x,
      y: hero.y,
      timer: BOMB_FUSE_SECONDS,
      // Atributos do dono no momento em que a bomba foi colocada
      power: heroStat(hero, 'poder'),
      range: hero.stats.distancia,
      pierce: hero.abilities.has(Ability.EXPLOSAO_ATRAVESSAVEL),
      bauBonus: hero.abilities.has(Ability.DANO_BAU) ? ABILITY_VALUES.danoBauBonus : 0,
      jaulaBonus: hero.abilities.has(Ability.DANO_JAULA) ? ABILITY_VALUES.danoJaulaBonus : 0,
      slide: null,
      reserved: [],
    };
    hero.activeBombs++;
    this.bombs.push(bomb);
    this.reserveDamage(bomb);

    if (!hasStaminaForBomb(hero)) {
      hero.state = 'descansando';
      hero.path = [];
      hero.plan = null;
    }
    return bomb;
  }

  bombDamageTo(bomb, obj) {
    const { category } = getObjectDef(obj.type);
    if (category === Category.BAU) return bomb.power * (1 + bomb.bauBonus);
    if (category === Category.JAULA) return bomb.power * (1 + bomb.jaulaBonus);
    return bomb.power;
  }

  // Células atingidas por uma explosão em (x, y).
  // Para na Objeto_Parede (sem dano). Para no primeiro objeto ou bomba, a não
  // ser com Explosão Atravessável, que segue até o fim da distância.
  computeBlast(x, y, range, pierce) {
    const cells = [{ x, y }];
    const hits = [];
    const bombs = [];
    for (const [dx, dy] of DIRS) {
      for (let i = 1; i <= range; i++) {
        const cx = x + dx * i;
        const cy = y + dy * i;
        if (!this.map.inBounds(cx, cy)) break;
        const obj = this.map.getObject(cx, cy);
        if (obj && obj.type === ObjectType.PAREDE) break;
        cells.push({ x: cx, y: cy });
        const b = this.bombAt(cx, cy);
        if (obj) hits.push({ x: cx, y: cy, obj });
        if (b) bombs.push(b);
        if ((obj || b) && !pierce) break;
      }
    }
    return { cells, hits, bombs };
  }

  // Marca o dano que a bomba vai causar, para a IA não mandar bomba
  // em objeto que já vai ser destruído.
  reserveDamage(bomb) {
    this.releaseDamage(bomb);
    const { hits } = this.computeBlast(bomb.x, bomb.y, bomb.range, bomb.pierce);
    for (const { obj } of hits) {
      if (!getObjectDef(obj.type).destructible) continue;
      const dmg = this.bombDamageTo(bomb, obj);
      obj.pending = (obj.pending || 0) + dmg;
      bomb.reserved.push({ obj, dmg });
    }
  }

  releaseDamage(bomb) {
    for (const { obj, dmg } of bomb.reserved) obj.pending -= dmg;
    bomb.reserved = [];
  }

  explode(first) {
    const queue = [first];
    while (queue.length) {
      const bomb = queue.shift();
      const idx = this.bombs.indexOf(bomb);
      if (idx === -1) continue; // já explodiu (reação em cadeia)
      this.bombs.splice(idx, 1);
      this.releaseDamage(bomb);
      bomb.owner.activeBombs--;

      // A explosão nunca causa dano a personagens.
      const blast = this.computeBlast(bomb.x, bomb.y, bomb.range, bomb.pierce);
      for (const { x, y, obj } of blast.hits) this.damageAt(x, y, this.bombDamageTo(bomb, obj));
      for (const b of blast.bombs) queue.push(b); // explosão detona outras bombas
      this.explosions.push({ cells: blast.cells, timer: EXPLOSION_VISUAL_SECONDS });
    }
  }

  // Arremessar Bomba: o herói anda em direção à bomba e ela desliza até
  // encontrar um objeto, outra bomba ou a borda do mapa.
  canKick(bomb, dx, dy) {
    return !bomb.slide && this.isFreeForBomb(bomb.x + dx, bomb.y + dy);
  }

  kick(bomb, dx, dy) {
    if (!this.canKick(bomb, dx, dy)) return false;
    this.releaseDamage(bomb);
    bomb.slide = { dx, dy, progress: 0 };
    return true;
  }

  updateBomb(bomb, dt) {
    if (bomb.slide) {
      bomb.slide.progress += KICK_TILES_PER_SECOND * dt;
      while (bomb.slide && bomb.slide.progress >= 1) {
        bomb.x += bomb.slide.dx;
        bomb.y += bomb.slide.dy;
        bomb.slide.progress -= 1;
        if (!this.isFreeForBomb(bomb.x + bomb.slide.dx, bomb.y + bomb.slide.dy)) {
          bomb.slide = null;
          this.reserveDamage(bomb);
        }
      }
    }
    bomb.timer -= dt;
  }

  // ---------- Heróis ----------

  updateHero(hero, dt) {
    this.regenStamina(hero, dt); // 0,5/min no mapa, sempre

    if (hero.state === 'descansando') {
      // Volta a agir assim que tiver estamina para 1 bomba (não espera encher).
      if (!hasStaminaForBomb(hero)) return;
      hero.state = 'trabalhando';
    }

    if (hero.moveTo) {
      hero.progress += tilesPerSecond(heroStat(hero, 'velocidade')) * dt;
      if (hero.progress >= 1) {
        hero.x = hero.moveTo.x;
        hero.y = hero.moveTo.y;
        hero.moveTo = null;
        hero.progress = 0;
      }
      return;
    }

    heroThink(this, hero, dt);
  }

  update(dt) {
    this.time += dt;
    for (const bomb of [...this.bombs]) {
      this.updateBomb(bomb, dt);
      if (bomb.timer <= 0) this.explode(bomb);
    }
    for (const e of this.explosions) e.timer -= dt;
    this.explosions = this.explosions.filter((e) => e.timer > 0);
    for (const p of this.popups) p.timer -= dt;
    this.popups = this.popups.filter((p) => p.timer > 0);
    for (const hero of this.mapHeroes) this.updateHero(hero, dt);
    for (const hero of this.houseHeroes) this.regenStamina(hero, dt);

    // Todos os baús e jaulas destruídos: mapa concluído. Gera um novo sozinho
    // (depois das últimas bombas explodirem).
    if (this.resetTimer === null) {
      if (this.bombs.length === 0 && !this.hasPriorityLeft()) {
        this.resetTimer = MAP_RESET_DELAY_SECONDS;
        this.completeMap();
      }
    } else {
      this.resetTimer -= dt;
      if (this.resetTimer <= 0) this.newMap();
    }
  }
}
