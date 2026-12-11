// Estado e regras da partida: heróis, bombas, explosões e o tempo.

const BOMB_FUSE_SECONDS = 5;        // tempo até a bomba explodir
const EXPLOSION_VISUAL_SECONDS = 0.4;
const KICK_TILES_PER_SECOND = 8;    // velocidade da bomba arremessada (provisório)
// Recuperação padrão de Energia de todo herói dentro do mapa (sem sair dele).
// A Bateria e o custo da bomba ficam em heroes.js (ENERGY_PER_STAMINA, ENERGY_PER_BOMB).
const MAP_ENERGY_PER_MINUTE = 0.5;

function hasEnergyForBomb(hero) {
  return hero.energy + 1e-9 >= heroBombCost(hero);
}

// Bateria 100% cheia: um herói que esgotou a Energia só volta a trabalhar assim.
function isBatteryFull(hero) {
  return hero.energy + 1e-9 >= heroMaxEnergy(hero);
}
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const MAP_RESET_DELAY_SECONDS = 2;   // espera após limpar o mapa antes de gerar outro
const COIN_POPUP_SECONDS = 1.2;

const HeroLocation = Object.freeze({
  MAPA: 'mapa',         // trabalhando no mapa
  CASA: 'casa',         // descansando na casa (taxa do tier)
  RESERVA: 'reserva',   // no Banco de Heróis, fora do mapa (recarrega 0,5/min)
  DEPOSITO: 'deposito', // guardado no Depósito (não trabalha nem recarrega a Bateria)
});

const HERO_LIMIT = 15;                     // máximo de heróis no Banco de Heróis
const MAP_ACTIVE_LIMIT = 10;               // máximo de heróis ativos no mapa
const DEPOT_LIMIT = 300;                   // máximo de heróis no Depósito

// Onde um herói novo foi parar.
const HeroPlace = Object.freeze({
  HEROIS: 'herois',     // aba Heróis (vai direto trabalhar no mapa)
  DEPOSITO: 'deposito', // aba Heróis estava cheia
  LIBERTAR: 'libertar', // Heróis e Depósito cheios: espera em "Libertar" para não se perder
});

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

// Texto curto de onde um herói novo foi parar (para avisos).
function placeNote(place) {
  if (place === HeroPlace.DEPOSITO) return ' (guardado no Depósito)';
  if (place === HeroPlace.LIBERTAR) return ' (Depósito cheio: esperando em "Libertar")';
  return '';
}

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
    this.depot = [];        // heróis guardados no Depósito (até DEPOT_LIMIT)
    // Compra da Loja que passou do espaço livre: dados dos heróis sorteados,
    // esperando o jogador escolher quais excluir.
    this.pendingPurchase = null;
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

  get reserveHeroes() {
    return this.heroes.filter((h) => h.location === HeroLocation.RESERVA);
  }

  get isMapFull() {
    return this.mapHeroes.length >= MAP_ACTIVE_LIMIT;
  }

  get isHeroLimitReached() {
    return this.heroes.length >= HERO_LIMIT;
  }

  // Adiciona um herói ao Banco de Heróis: vai trabalhar no mapa se houver
  // vaga entre os 10 ativos, senão fica na Reserva. Retorna null se o Banco
  // já tiver 15.
  addHero(hero) {
    if (this.isHeroLimitReached) return null;
    const toMap = !this.isMapFull;
    this.heroes.push(hero);
    hero.location = toMap ? HeroLocation.MAPA : HeroLocation.RESERVA;
    if (toMap) this.placeHeroRandomly(hero);
    return hero;
  }

  // Tira o herói do mapa (ou da casa) e deixa na Reserva do Banco.
  sendToReserve(hero) {
    if (!this.heroes.includes(hero) || hero.location === HeroLocation.RESERVA) return false;
    if (hero.focus) releaseFocus(hero);
    Object.assign(hero, { location: HeroLocation.RESERVA, moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false });
    return true;
  }

  // Troca automática: um herói ativo que esgotou a Bateria sai do mapa e um
  // herói do Banco (Reserva ou Casa) com a Bateria 100% cheia entra no lugar
  // dele, na mesma célula. O que saiu vai para a Casa (se o jogador tiver
  // uma, recarrega mais rápido) ou para a Reserva.
  autoSwapExhausted() {
    for (const tired of this.mapHeroes) {
      if (tired.state !== 'descansando') continue;
      const fresh = this.heroes.find((h) =>
        (h.location === HeroLocation.RESERVA || h.location === HeroLocation.CASA) && isBatteryFull(h));
      if (!fresh) return;
      const { x, y } = tired;
      const freshWasHome = fresh.location === HeroLocation.CASA;
      if (tired.focus) releaseFocus(tired);
      Object.assign(tired, { location: freshWasHome || this.house.owned ? HeroLocation.CASA : HeroLocation.RESERVA,
        moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false });
      Object.assign(fresh, { location: HeroLocation.MAPA, state: 'trabalhando', x, y,
        moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false, thinkCooldown: 0 });
      if (!this.map.isEmpty(x, y) && !this.canHeroEnter(fresh, x, y)) this.placeHeroRandomly(fresh);
    }
  }

  // Liberta o próximo herói das jaulas quebradas: ele entra na lista de
  // heróis e vai trabalhar no mapa. Retorna o herói, ou null se não houver.
  // Liberta todos os heróis das jaulas de uma vez: os primeiros vão para o
  // mapa enquanto houver vaga na aba Heróis, o restante vai para o Depósito.
  // Se o Depósito também encher, os que sobrarem continuam presos.
  // Retorna a lista de { hero, place }.
  releaseAllCagedHeroes() {
    const results = [];
    while (this.cagedHeroes.length && this.freeHeroSlots > 0) {
      results.push(this.grantHero(this.cagedHeroes.shift()));
    }
    return results;
  }

  get isDepotFull() {
    return this.depot.length >= DEPOT_LIMIT;
  }

  // Vagas livres somando a aba Heróis e o Depósito.
  get freeHeroSlots() {
    return Math.max(0, HERO_LIMIT - this.heroes.length) + Math.max(0, DEPOT_LIMIT - this.depot.length);
  }

  // Guarda um herói no Depósito. Retorna false se estiver cheio.
  addToDepot(hero) {
    if (this.isDepotFull) return false;
    Object.assign(hero, { location: HeroLocation.DEPOSITO, moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false });
    this.depot.push(hero);
    return true;
  }

  // Entrega um herói novo: aba Heróis (mapa) se houver vaga, senão Depósito.
  // Com os dois cheios, espera em "Libertar" para não se perder.
  // Retorna { hero, place } (place: HeroPlace).
  grantHero(data) {
    const hero = createHero(data);
    if (this.addHero(hero)) return { hero, place: HeroPlace.HEROIS };
    if (this.addToDepot(hero)) return { hero, place: HeroPlace.DEPOSITO };
    this.cagedHeroes.push(data);
    return { hero, place: HeroPlace.LIBERTAR };
  }

  // Compra na Loja (x1, x10 ou x15).
  // - { error: 'depot_full' }: sem nenhuma vaga (nada é cobrado);
  // - { error: 'no_coins' }: sem saldo;
  // - { results: [{ hero, place }] }: todos couberam;
  // - { pending: true }: passou do espaço livre; os heróis sorteados ficam em
  //   pendingPurchase até o jogador escolher quais excluir (resolvePendingPurchase).
  buyShopHeroes(quantity = this.shop.quantity) {
    if (this.pendingPurchase) return { error: 'pending' };
    const free = this.freeHeroSlots;
    if (free === 0) return { error: 'depot_full' };
    const list = this.shop.buy(this.wallet, quantity);
    if (!list) return { error: 'no_coins' };
    if (list.length <= free) return { results: list.map((data) => this.grantHero(data)) };
    this.pendingPurchase = list;
    return { pending: true };
  }

  // Conclui a compra pendente: `discard` são os índices dos heróis que o
  // jogador quer excluir. O restante precisa caber nas vagas livres.
  resolvePendingPurchase(discard) {
    const list = this.pendingPurchase;
    if (!list) return null;
    const drop = new Set(discard);
    const keep = list.filter((_, i) => !drop.has(i));
    if (keep.length > this.freeHeroSlots) return null;
    this.pendingPurchase = null;
    return keep.map((data) => this.grantHero(data));
  }

  // Alocar num espaço vazio: o herói sai do Depósito e entra no Banco de
  // Heróis (no mapa se houver vaga entre os 10, senão na Reserva).
  // Só quando o Banco tem vaga.
  allocateFromDepot(hero) {
    const idx = this.depot.indexOf(hero);
    if (idx === -1 || this.isHeroLimitReached) return false;
    this.depot.splice(idx, 1);
    hero.thinkCooldown = 0;
    hero.state = isBatteryFull(hero) ? 'trabalhando' : 'descansando';
    this.addHero(hero);
    return true;
  }

  // Alocar no lugar de um herói ativo (troca): o herói do Depósito assume o
  // lugar dele (no mapa, na mesma célula, ou na casa) e o herói ativo vai
  // para o Depósito, na mesma posição da lista.
  swapWithDepot(depotHero, activeHero) {
    const di = this.depot.indexOf(depotHero);
    const ai = this.heroes.indexOf(activeHero);
    if (di === -1 || ai === -1) return false;
    const { location, x, y } = activeHero;
    Object.assign(activeHero, { location: HeroLocation.DEPOSITO, moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false });
    this.depot[di] = activeHero;
    this.heroes[ai] = depotHero;
    Object.assign(depotHero, { location, moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false, thinkCooldown: 0 });
    depotHero.state = isBatteryFull(depotHero) ? 'trabalhando' : 'descansando';
    if (location === HeroLocation.MAPA) {
      depotHero.x = x;
      depotHero.y = y;
      // Célula com bloco (o herói que saiu atravessava blocos): vai para outra.
      if (!this.map.isEmpty(x, y) && !this.canHeroEnter(depotHero, x, y)) this.placeHeroRandomly(depotHero);
    }
    return true;
  }

  // Exclui um herói do Depósito de vez.
  deleteDepotHero(hero) {
    const idx = this.depot.indexOf(hero);
    if (idx === -1) return false;
    this.depot.splice(idx, 1);
    hero.location = null;
    return true;
  }

  buyHouse(tier) {
    return this.house.buy(tier, this.wallet);
  }

  // Laboratório · Fusão: o herói da direita é destruído e o da esquerda recebe
  // o Poder, a Velocidade e a Estamina dele (valores efetivos), guardados como
  // bônus separado dos atributos base.
  // Os dois heróis podem estar na aba Heróis ou no Depósito.
  ownsHero(hero) {
    return this.heroes.includes(hero) || this.depot.includes(hero);
  }

  canFuse(left, right) {
    return !!left && !!right && left !== right && this.ownsHero(left) && this.ownsHero(right);
  }

  // Funde vários heróis da direita no da esquerda, um por um.
  // Retorna o total ganho, ou null se algum não puder ser fundido.
  fuseMany(left, rights) {
    if (!rights.length || new Set(rights).size !== rights.length) return null;
    if (!rights.every((r) => this.canFuse(left, r))) return null;
    const total = { poder: 0, velocidade: 0, estamina: 0 };
    for (const r of rights) {
      const gained = this.fuseHeroes(left, r);
      for (const k of FUSION_STATS) total[k] += gained[k];
    }
    return total;
  }

  fuseHeroes(left, right) {
    if (!this.canFuse(left, right)) return null;
    const gained = {};
    for (const key of FUSION_STATS) {
      gained[key] = heroStat(right, key);
      left.fusionBonus[key] += gained[key];
    }
    const list = this.heroes.includes(right) ? this.heroes : this.depot;
    list.splice(list.indexOf(right), 1);
    right.location = null;
    return gained;
  }

  // Gira a roleta diária e já entrega o prêmio (moedas na carteira, herói
  // direto no mapa). Retorna { index, slice, coins, hero }, ou null se já girou hoje.
  spinWheel(now = new Date()) {
    const index = this.wheel.spin(this.rng, now);
    if (index === null) return null;
    const slice = WHEEL_SLICES[index];
    const result = { index, slice, coins: 0, hero: null, place: null };
    if (slice.type === WheelPrize.MOEDAS) {
      this.wallet.add(slice.amount);
      result.coins = slice.amount;
    } else if (slice.type === WheelPrize.HEROI) {
      const rarity = rollRarityAmong(slice.rarities, this.rng);
      const data = randomHeroData(this.rng, rarity);
      // Com 15 heróis, o prêmio vai para o Depósito.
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
    if (hero.focus) releaseFocus(hero);
    hero.location = HeroLocation.CASA;
    Object.assign(hero, { moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false });
    return true;
  }

  sendToMap(hero) {
    if (hero.location === HeroLocation.MAPA || this.isMapFull) return false;
    hero.location = HeroLocation.MAPA;
    // Com a Bateria cheia volta trabalhando; senão recarrega no mapa até 100%.
    hero.state = isBatteryFull(hero) ? 'trabalhando' : 'descansando';
    hero.thinkCooldown = 0;
    this.placeHeroRandomly(hero);
    return true;
  }

  // Energia recarregada por minuto: no mapa e na Reserva 0,5 (padrão), na casa a taxa
  // do tier. Soma a habilidade Restauração.
  energyPerMinute(hero) {
    const base = hero.location === HeroLocation.CASA ? this.house.energyPerMinute : MAP_ENERGY_PER_MINUTE;
    return base + (hero.abilities.has(Ability.RESTAURACAO) ? ABILITY_VALUES.restauracaoPorMinuto : 0);
  }

  regenEnergy(hero, dt) {
    const perMinute = this.energyPerMinute(hero);
    hero.energy = Math.min(heroMaxEnergy(hero), hero.energy + (perMinute / 60) * dt);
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
      const { hero, place } = this.grantHero(randomHeroData(this.rng));
      this.pushEvent(`${n} mapas concluídos! Novo herói ${hero.rarity}${placeNote(place)}`);
    }
  }

  // Missões diárias: conta o objeto destruído e entrega o que for concluído.
  trackMission(counter) {
    for (const m of this.missions.add(counter)) {
      let extra = '';
      if (m.reward.coins) this.wallet.add(m.reward.coins);
      if (m.reward.hero) {
        const { hero, place } = this.grantHero(randomHeroData(this.rng));
        extra = ` · herói ${hero.rarity}${placeNote(place)}`;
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
      if (def.category === Category.DESTRUTIVO) {
        this.trackMission(MissionCounter.BLOCOS);
        // 0,1% de chance de cair um cupom de desconto para a Loja de heróis.
        if (this.rng() < COUPON_DROP_CHANCE) {
          const discount = rollCoupon(this.rng);
          this.shop.addCoupon(discount);
          this.popups.push({ x, y, text: `🎟️ ${discount}%`, color: '#ff9cf0', timer: COIN_POPUP_SECONDS * 2, duration: COIN_POPUP_SECONDS * 2 });
          this.pushEvent(`Cupom de desconto encontrado: ${discount}% na compra de heróis (Loja)`);
        }
      }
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
      && hasEnergyForBomb(hero)
      && hero.activeBombs < hero.stats.bombas
      && this.isFreeForBomb(hero.x, hero.y);
  }

  placeBomb(hero) {
    if (!this.canPlaceBomb(hero)) return null;

    // Gasta Energia da Bateria (Guardar Energia: 20% a menos). Arredonda para
    // não acumular erro de ponto flutuante (ex.: 5 x 0,8 = 4).
    hero.energy = Math.max(0, Math.round((hero.energy - heroBombCost(hero)) * 1e6) / 1e6);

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

    if (!hasEnergyForBomb(hero)) {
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
    this.regenEnergy(hero, dt); // 0,5 de Energia/min no mapa, sempre

    if (hero.state === 'descansando') {
      // Esgotou a Bateria: só volta a trabalhar com ela 100% cheia.
      if (!isBatteryFull(hero)) return;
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
    for (const hero of this.houseHeroes) this.regenEnergy(hero, dt);
    for (const hero of this.reserveHeroes) this.regenEnergy(hero, dt);
    this.autoSwapExhausted();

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
