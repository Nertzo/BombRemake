// Estado e regras da partida: heróis, bombas, explosões e o tempo.

const BOMB_FUSE_SECONDS = 5;        // tempo até a bomba explodir
const EXPLOSION_VISUAL_SECONDS = 0.55; // só visual: o raio cresce e depois afina até sumir
const KICK_TILES_PER_SECOND = 8;    // velocidade da bomba arremessada (provisório)
// Recuperação passiva de Energia: só para quem está descansando (0,5/min no
// Descanso; na Casa, a taxa do tier). Trabalhando no mapa não há recarga
// passiva (0.9.2v), só a das habilidades.
// A Bateria e o custo da bomba ficam em heroes.js (staminaToEnergy, ENERGY_PER_BOMB).
const REST_ENERGY_PER_MINUTE = 0.5;

function hasEnergyForBomb(hero) {
  return hero.energy + 1e-9 >= heroBombCost(hero);
}

// Bateria 100% cheia.
function isBatteryFull(hero) {
  return hero.energy + 1e-9 >= heroMaxEnergy(hero);
}
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const MAP_RESET_DELAY_SECONDS = 2;   // espera após limpar o mapa antes de gerar outro
const COIN_POPUP_SECONDS = 1.2;

const HeroLocation = Object.freeze({
  MAPA: 'mapa',         // trabalhando no mapa
  CASA: 'casa',         // descansando na casa (taxa do tier)
  RESERVA: 'reserva',   // em Descanso no Banco de Heróis, fora do mapa (recarrega 0,5/min)
  DEPOSITO: 'deposito', // guardado no Depósito (não trabalha nem recarrega a Bateria)
});

const HERO_LIMIT = 15;                     // máximo de heróis no Banco de Heróis
const MAP_ACTIVE_LIMIT = 10;               // máximo de heróis ativos no mapa
const DEPOT_LIMIT = 1000;                  // máximo de heróis no Depósito (0.9.8v: era 300)

// Onde um herói novo foi parar.
const HeroPlace = Object.freeze({
  HEROIS: 'herois',     // aba Heróis (vai direto trabalhar no mapa)
  DEPOSITO: 'deposito', // aba Heróis estava cheia
  LIBERTAR: 'libertar', // Heróis e Depósito cheios: espera em "Libertar" para não se perder
});

// Recompensas por mapas concluídos (0.9.9a). Mapa concluído = todos os
// baús e jaulas destruídos. Várias podem cair no mesmo mapa (ex.: o 50º dá
// as de 5, 25 e 50). heroAmong: herói com raridade sorteada entre essas,
// com a mesma chance. perks: Perk de Upgrade de Herói grátis (acumula).
const MAP_REWARDS = Object.freeze([
  { every: 5, coins: 5 },
  { every: 15, heroAmong: ['Comum', 'Raro'] },
  { every: 25, perks: 1 },
  { every: 50, coins: 100 },
  { every: 100, heroAmong: ['Super Raro', 'Épico', 'Lendário'] },
]);

// Texto curto de onde um herói novo foi parar (para avisos).
function placeNote(place) {
  if (place === HeroPlace.DEPOSITO) return ' (guardado no Depósito de Heróis)';
  if (place === HeroPlace.LIBERTAR) return ' (Depósito de Heróis cheio: esperando em "Libertar")';
  return '';
}

// Evolução: heróis da mesma raridade gastos para subir 1 raridade.
const EVOLUTION_COST = 10; // 0.9.8: 25 heróis; 0.9.9f: 10
// Quantidades do botão ao lado de "Melhorar" (0.9.9c). 'max' = o máximo que
// o dinheiro (e os Perks) pagam, até o nível máximo (100).
const UPGRADE_QUANTITIES = Object.freeze([1, 10, 50, 100, 1000, 'max']);
// Chance de ganhar 1 giro extra da Roleta ao destruir um baú. Desde a
// 0.9.9a só o baú de ouro (BauTier03) pode dar giros.
const WHEEL_SPIN_DROP_CHANCE = 0.001; // 0.9.10: 0,1% (era 10%)
const WHEEL_SPIN_DROP_TYPE = ObjectType.BAU_TIER03;

// Treinador (0.9.14): comprado uma vez na aba Heróis.
const TRAINER_PRICE = 10000;
// 0.9.16: o Treinador só compara Banco e Depósito quando o Depósito recebe
// `batch` heróis novos (ou quando os filtros mudam), e só olha os heróis do
// Depósito que passam nos filtros de raridade e de habilidade.
const TRAINER_BATCH_OPTIONS = Object.freeze([1, 5, 10, 25, 50]);
const TRAINER_DEFAULT_BATCH = 10;
function defaultTrainerFilters() {
  return { rarities: [...Rarity], abilities: Object.values(Ability) };
}
// Herói do Depósito que o Treinador considera: raridade marcada e pelo
// menos uma habilidade marcada.
function trainerAccepts(filters, hero) {
  if (!filters.rarities.includes(hero.rarity)) return false;
  for (const a of hero.abilities) if (filters.abilities.includes(a)) return true;
  return false;
}

// Força de um herói para o Treinador: só os status (Poder + Velocidade +
// Estamina). A Energia não conta, de propósito.
function heroPower(hero) {
  return heroStat(hero, 'poder') + heroStat(hero, 'velocidade') + heroStat(hero, 'estamina');
}

// Vigia: segundos sem colocar bomba (com baús no mapa e Energia) até destravar.
const HERO_STUCK_SECONDS = 45;

// Velocidade 1..30 -> células por segundo (provisório): 1 = 1,0 · 15 = 3,8 · 30 = 6,8
function tilesPerSecond(velocidade) {
  return 0.8 + 0.2 * velocidade;
}

class Game {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.heroes = [];       // todos os heróis adquiridos
    this.wallet = new Wallet();
    this.rebirths = 0; // Renasceres feitos (0.9.11): os bônus nunca resetam
    // Treinador (0.9.14): owned = comprado; active = ligado.
    // 0.9.16: arrivals = heróis que chegaram ao Depósito desde a última
    // validação; batch = quantos disparam a validação; filters = o que ele olha.
    this.trainer = { owned: false, active: true, swaps: 0, arrivals: 0, batch: TRAINER_DEFAULT_BATCH, filters: defaultTrainerFilters(), pending: false };
    // Essência (0.9.10): moeda nova. Todo baú dá entre 0,01 e 1,00.
    this.essence = new Wallet();
    this.house = new House();
    this.shop = new Shop(rng);
    this.wheel = new LuckyWheel();
    this.bombs = [];
    this.explosions = [];
    this.popups = [];       // textos flutuando no mapa ("+0,50", "+1 Herói!")
    this.coinDrops = [];    // baús quebrados com moedas: a interface faz a moeda voar até a carteira
    this.errorLog = [];     // erros capturados (a interface mostra nas Configurações)
    this.cagedHeroes = [];  // heróis das jaulas quebradas, esperando "Libertar"
    this.depot = [];        // heróis guardados no Depósito (até DEPOT_LIMIT)
    // Compra da Loja que passou do espaço livre: dados dos heróis sorteados,
    // esperando o jogador escolher quais excluir.
    this.pendingPurchase = null;
    this.missions = new WeeklyMissions();
    this.upgradePerks = 0;  // Perks de Upgrade de Herói grátis (a cada 25 mapas)
    this.upgradeQuantity = 1; // Melhorar: 1x, 10x, 50x, 100x, 1000x ou 'max'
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

  // Raridade de Baú, Chance de Baú e Chance de Jaula: somam por herói
  // trabalhando no mapa que tem a habilidade e valem para o próximo mapa.
  spawnBonuses() {
    const count = (ability) => this.mapHeroes.filter((h) => h.abilities.has(ability)).length;
    return {
      raridadeBau: count(Ability.RARIDADE_BAU) * ABILITY_VALUES.raridadeBauBonus,
      chanceBau: count(Ability.CHANCE_BAU) * ABILITY_VALUES.chanceBauBonus,
      chanceJaula: count(Ability.CHANCE_JAULA) * ABILITY_VALUES.chanceJaulaBonus,
      renascerBau: this.rebirthBonus.rareChest,
    };
  }

  // ---------- Renascer (0.9.11) ----------
  get rebirthBonus() {
    return rebirthBonuses(this.rebirths);
  }
  get rebirthGoal() {
    return rebirthGoal(this.rebirths);
  }
  // Corte atual de rendimento pelo saldo (0, 0,2, 0,5 ou 0,8).
  get incomeDebuff() {
    return rebirthDebuff(this.wallet.coins, this.rebirthGoal);
  }
  get canRebirth() {
    return this.wallet.coins + 1e-9 >= this.rebirthGoal;
  }
  // Multiplicador de um ganho: o debuff corta só a base; os bônus de
  // porcentagem (habilidades e Renascer) somam por fora, sem corte.
  gainMultiplier(percentBonus = 0) {
    return Math.max(0, 1 - this.incomeDebuff) + percentBonus;
  }
  // Ganho de moedas (baús usam damageAt; aqui: recompensas e Roleta).
  // Retorna o valor que entrou na carteira.
  earnCoins(base) {
    const coins = Math.round(base * this.gainMultiplier(this.rebirthBonus.coins) * 100) / 100;
    this.wallet.add(coins);
    return coins;
  }
  earnEssence(base) {
    const amount = Math.round(base * this.gainMultiplier(this.rebirthBonus.essence) * 100) / 100;
    this.essence.add(amount);
    return amount;
  }
  // O bônus de raridade de heróis vale para todo sorteio de raridade.
  applyRebirthGlobals() {
    rebirthRareHeroBonus = this.rebirthBonus.rareHero;
  }

  newMap() {
    this.map = new GameMap();
    this.mapBonuses = this.spawnBonuses();
    populateMap(this.map, this.rng, this.mapBonuses);
    this.mapNumber++;
    this.resetTimer = null;
    this.bombs = [];
    this.explosions = [];
    this.popups = [];
    for (const hero of this.depot) hero.activeBombs = 0;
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
  // vaga entre os 10 ativos, senão fica em Descanso. Retorna null se o Banco
  // já tiver 15.
  addHero(hero) {
    if (this.isHeroLimitReached) return null;
    const toMap = !this.isMapFull;
    this.heroes.push(hero);
    hero.location = toMap ? HeroLocation.MAPA : HeroLocation.RESERVA;
    hero.autoRest = !toMap; // sem vaga: espera em Descanso e entra sozinho quando abrir vaga
    if (toMap) this.placeHeroRandomly(hero);
    return hero;
  }

  // Botão "Descanso": tira o herói do mapa (ou da casa) e ele descansa fora
  // do mapa, liberando a vaga dele entre os 10 ativos.
  // auto = true: foi descansar sozinho (Bateria esgotada). Esse herói volta a
  // trabalhar sozinho quando a Bateria encher e houver vaga no mapa; quem o
  // jogador manda descansar pelo botão fica descansando até clicar em Trabalho.
  // Descanso automático (Bateria esgotada): Casa se houver, senão Descanso.
  restAutomatically(hero) {
    if (this.hasHouseRoom) {
      this.sendToHouse(hero, true);
      hero.state = 'trabalhando';
    } else {
      this.sendToReserve(hero, true);
    }
  }

  sendToReserve(hero, auto = false) {
    if (!this.heroes.includes(hero) || hero.location === HeroLocation.RESERVA) return false;
    releaseFocus(hero);
    Object.assign(hero, { autoRest: auto, location: HeroLocation.RESERVA, moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false });
    return true;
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
    this.trainer.arrivals++;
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
    hero.state = 'trabalhando';
    this.addHero(hero);
    if (hero.location === HeroLocation.MAPA && !hasEnergyForBomb(hero)) this.sendToReserve(hero);
    return true;
  }

  // Herói do Depósito com o maior Tier (raridade). Empate: o de mais
  // atributos (Poder + Velocidade + Estamina); depois, o mais antigo.
  bestDepotHero() {
    const total = (h) => heroStat(h, 'poder') + heroStat(h, 'velocidade') + heroStat(h, 'estamina');
    let best = null;
    for (const h of this.depot) {
      if (!best) { best = h; continue; }
      const d = Rarity.indexOf(h.rarity) - Rarity.indexOf(best.rarity) || total(h) - total(best) || best.id - h.id;
      if (d > 0) best = h;
    }
    return best;
  }

  // 0.9.3v: com vaga no Banco de Heróis, o Depósito preenche sozinho, sempre
  // com o herói de maior Tier. Retorna os heróis alocados.
  autoAllocateFromDepot() {
    const moved = [];
    while (!this.isHeroLimitReached && this.depot.length) {
      const hero = this.bestDepotHero();
      if (!this.allocateFromDepot(hero)) break;
      moved.push(hero);
    }
    if (moved.length) {
      const names = moved.map((h) => `${h.name} (${h.rarity})`).join(', ');
      this.pushEvent(`Vaga no Banco de Heróis: ${names} ${moved.length > 1 ? 'saíram' : 'saiu'} do Depósito de Heróis.`);
    }
    return moved;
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
    depotHero.state = 'trabalhando';
    if (location === HeroLocation.MAPA) {
      depotHero.x = x;
      depotHero.y = y;
      // Célula com objeto (o herói que saiu atravessava blocos): vai para outra vazia.
      if (!this.map.isEmpty(x, y)) this.placeHeroRandomly(depotHero);
    }
    return true;
  }

  // ---------- Treinador (0.9.14) ----------
  buyTrainer() {
    if (this.trainer.owned || !this.wallet.spend(TRAINER_PRICE)) return false;
    this.trainer.owned = true;
    this.trainer.active = true;
    this.trainer.pending = true; // valida o Depósito logo ao contratar
    return true;
  }

  // Pede uma validação no próximo quadro (ex.: filtros mudaram).
  requestTrainerCheck() {
    this.trainer.pending = true;
  }

  // 1) Vaga no mapa + herói descansando (Descanso ou Casa) com a Bateria
  //    100%: vai trabalhar, mesmo que o jogador o tenha mandado descansar.
  // 2) O melhor herói do Depósito (por status) troca de lugar com o pior do
  //    Banco, se for mais forte. Não olha a Energia: não troca um herói
  //    cansado por um descansado.
  runTrainer(dt) {
    const t = this.trainer;
    if (!t.owned || !t.active) return;
    for (const hero of [...this.houseHeroes, ...this.reserveHeroes]) {
      if (this.isMapFull) break;
      if (isBatteryFull(hero)) this.sendToMap(hero);
    }
    if (!t.pending && t.arrivals < t.batch) return;
    t.pending = false;
    t.arrivals = 0;
    t.checks = (t.checks || 0) + 1;
    // Só os heróis do Depósito que passam nos filtros, ordenados uma vez.
    const pool = this.depot.filter((h) => trainerAccepts(t.filters, h))
      .sort((a, b) => heroPower(b) - heroPower(a));
    for (const best of pool) {
      if (!this.heroes.length) break;
      const worst = this.heroes.reduce((a, h) => (heroPower(h) < heroPower(a) ? h : a));
      if (heroPower(best) <= heroPower(worst)) break;
      if (!this.swapWithDepot(best, worst)) break;
      t.swaps++;
      this.pushEvent(`🧑‍🏫 Treinador: ${best.name} (${best.rarity}) entrou no Banco no lugar de ${worst.name} (${worst.rarity}), que foi para o Depósito.`);
    }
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
  // 0.9.9f: custa a soma de heroFusionCost dos heróis da direita.
  fusionCost(rights) {
    return rights.reduce((sum, r) => sum + heroFusionCost(r), 0);
  }

  fuseMany(left, rights) {
    if (!rights.length || new Set(rights).size !== rights.length) return null;
    if (!rights.every((r) => this.canFuse(left, r))) return null;
    if (!this.wallet.spend(this.fusionCost(rights))) return null;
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
      // Respeita o limite da raridade do herói da esquerda (o resto se perde).
      // 0.9.19: valor fixo pela raridade do herói da direita.
      gained[key] = Math.min(FUSION_STAT_GAIN[right.rarity] || 0, heroStatRoom(left, key));
      const maxBefore = heroMaxEnergy(left);
      left.fusionBonus[key] += gained[key];
      // Estamina recebida: a Energia atual sobe junto com a Bateria.
      if (key === 'estamina') left.energy += heroMaxEnergy(left) - maxBefore;
    }
    // O custo de quem foi fundido passa a fazer parte do custo do herói.
    left.fusionCostExtra = (left.fusionCostExtra || 0) + heroFusionCost(right);
    this.removeOwnedHero(right);
    return gained;
  }

  // Tira um herói do jogo (destruído na Fusão ou na Evolução).
  removeOwnedHero(hero) {
    releaseFocus(hero);
    const list = this.heroes.includes(hero) ? this.heroes : this.depot;
    const i = list.indexOf(hero);
    if (i !== -1) list.splice(i, 1);
    hero.location = null;
  }

  // ---------- Laboratório · Evolução (0.9.8v) ----------
  // O herói principal sobe 1 raridade gastando EVOLUTION_COST heróis da mesma
  // raridade dele. Os atributos base passam a ser os do Tier novo, a
  // Quantidade de Bombas, o Range e o número de habilidades também; os bônus
  // de fusão e upgrade continuam (dentro do limite do Tier novo).
  canEvolve(main, sacrifices) {
    if (!main || !this.ownsHero(main)) return false;
    if (Rarity.indexOf(main.rarity) >= Rarity.length - 1) return false;
    if (sacrifices.length !== EVOLUTION_COST || new Set(sacrifices).size !== EVOLUTION_COST) return false;
    if (this.wallet.coins + 1e-9 < EVOLUTION_COIN_COST[main.rarity]) return false;
    return sacrifices.every((h) => h !== main && this.ownsHero(h) && h.rarity === main.rarity);
  }

  evolveHero(main, sacrifices) {
    if (!this.canEvolve(main, sacrifices)) return null;
    if (!this.wallet.spend(EVOLUTION_COIN_COST[main.rarity])) return null;
    for (const h of sacrifices) this.removeOwnedHero(h);
    const from = main.rarity;
    const to = Rarity[Rarity.indexOf(from) + 1];
    const def = RARITY_DEFS[to];
    const before = heroMaxEnergy(main);
    main.rarity = to;
    for (const key of FUSION_STATS) {
      const [min, max] = def.stats[key];
      // O valor base nunca diminui ao evoluir.
      main.stats[key] = Math.max(main.stats[key], min + Math.floor(this.rng() * (max - min + 1)));
    }
    main.stats.bombas = def.stats.bombas[0];
    main.stats.distancia = def.stats.distancia[0];
    main.abilities = new Set(fillAbilities([...main.abilities], def.abilityCount, this.rng));
    clampHeroStats(main);
    main.energy = Math.min(heroMaxEnergy(main), main.energy + (heroMaxEnergy(main) - before));
    return { from, to };
  }

  // Gira a roleta diária e já entrega o prêmio (moedas na carteira, herói
  // direto no mapa). Retorna { index, slice, coins, hero }, ou null se já girou hoje.
  spinWheel(now = new Date()) {
    const index = this.wheel.spin(this.rng, now);
    if (index === null) return null;
    const slice = WHEEL_SLICES[index]; // todas as fatias com a mesma chance
    const result = { index, slice, coins: 0, hero: null, place: null, coupon: 0, perks: 0, spins: 0, essence: 0 };
    if (slice.type === WheelPrize.MOEDAS) {
      result.coins = this.earnCoins(slice.amount);
    } else if (slice.type === WheelPrize.CUPOM) {
      this.shop.addCoupon(slice.discount);
      result.coupon = slice.discount;
    } else if (slice.type === WheelPrize.PERK) {
      this.upgradePerks += slice.amount;
      result.perks = slice.amount;
    } else if (slice.type === WheelPrize.GIROS) {
      this.wheel.extraSpins += slice.amount;
      result.spins = slice.amount;
    } else if (slice.type === WheelPrize.ESSENCIA) {
      result.essence = this.earnEssence(slice.amount);
    } else if (slice.type === WheelPrize.HEROI) {
      // Sem raridade definida: herói aleatório com as chances da Loja.
      const data = slice.rarities
        ? randomHeroData(this.rng, rollRarityAmong(slice.rarities, this.rng))
        : randomHeroData(this.rng);
      // Com 15 heróis, o prêmio vai para o Depósito.
      Object.assign(result, this.grantHero(data));
    }
    return result;
  }

  canUpgradeHero(hero) {
    if (heroLevelRoom(hero) <= 0) return false;
    return this.upgradePerks > 0 || this.wallet.coins + 1e-9 >= heroUpgradeCost(hero.level);
  }

  // Elevação (0.9.9g): +1 Estrela (até 25 desde a 0.9.10). Cada Estrela dá +50 de nível
  // máximo. Custa 1.000 / 5.000 / 20.000 / 50.000 / 100.000 moedas.
  // As Estrelas são do herói: não passam para outro na Fusão ou Evolução.
  elevateHero(hero) {
    if (!this.ownsHero(hero)) return false;
    const cost = heroElevationCost(hero);
    if (cost === null || !this.wallet.spend(cost)) return false;
    hero.stars = (hero.stars || 0) + 1;
    return true;
  }

  // Re-Roll de Habilidade (0.9.12): troca todas as habilidades por outras
  // sorteadas, no número da raridade. Custa 15 moedas e dobra a cada Re-Roll
  // do herói. Retorna as habilidades antigas, ou null.
  rerollAbilities(hero) {
    if (!this.ownsHero(hero)) return null;
    if (!this.wallet.spend(heroRerollCost(hero))) return null;
    const old = [...hero.abilities];
    hero.abilities = new Set(fillAbilities([], RARITY_DEFS[hero.rarity].abilityCount, this.rng));
    hero.rerolls = (hero.rerolls || 0) + 1;
    return old;
  }

  // Ascensão (0.9.12; +5 desde a 0.9.25) no valor base de Poder, Velocidade e Estamina,
  // gastando Essência. Limite de Ascensões pela raridade.
  ascendHero(hero) {
    if (!this.ownsHero(hero)) return false;
    const cost = heroAscensionCost(hero);
    if (cost === null || !this.essence.spend(cost)) return false;
    const before = heroMaxEnergy(hero);
    hero.ascensions = (hero.ascensions || 0) + 1;
    // A Bateria cresce e a Energia atual sobe junto.
    hero.energy += heroMaxEnergy(hero) - before;
    return true;
  }

  // Quantos upgrades ainda cabem no herói até o nível máximo (100 + 50 por Estrela).
  upgradeRoom(hero) {
    return heroLevelRoom(hero);
  }

  // Custo em moedas de `count` upgrades: os Perks cobrem os primeiros níveis.
  upgradeCoins(hero, count) {
    const free = Math.min(count, this.upgradePerks);
    return heroUpgradeCostMany(hero.level + free, count - free);
  }

  // Quantos upgrades dá para fazer agora: Perks grátis + moedas, até o Nv. 100.
  maxUpgrades(hero) {
    const room = heroLevelRoom(hero);
    const free = Math.min(room, this.upgradePerks);
    let n = free;
    let coins = this.wallet.coins + 1e-9;
    while (n < room) {
      const cost = heroUpgradeCost(hero.level + n);
      if (coins < cost) break;
      coins -= cost;
      n++;
    }
    return n;
  }

  // Vários upgrades de uma vez (0.9.9c). Usa primeiro os Perks grátis e
  // depois as moedas; para no nível máximo (o que não foi feito não é
  // cobrado). Retorna { done, gains, perksUsed, coinsSpent }.
  upgradeHeroMany(hero, count) {
    const out = { done: 0, gains: { poder: 0, velocidade: 0, estamina: 0 }, perksUsed: 0, coinsSpent: 0 };
    for (let i = 0; i < count; i++) {
      const usePerk = this.upgradePerks > 0;
      if (!this.upgradeHero(hero, usePerk)) break;
      out.done++;
      for (const k of HERO_UPGRADE_STATS) out.gains[k] += HERO_UPGRADE_GAIN;
      if (usePerk) out.perksUsed++;
      else out.coinsSpent += heroUpgradeCost(hero.level - 1);
    }
    return out;
  }

  // Upgrade (0.9.9d): até o nível 100. Custa 3 moedas no Nv. 1 e +1 por
  // nível; sobe 1 nível e dá +2 em Poder, Velocidade e Estamina (0.9.10; antes +1 sorteado em
  // Estamina), guardado em upgradeBonus, que pode passar do limite de Status.
  // Retorna o atributo que subiu, ou null.
  // Bombas já colocadas mantêm o poder antigo; as próximas usam o novo.
  // usePerk: gasta 1 Perk de Upgrade grátis no lugar das moedas.
  upgradeHero(hero, usePerk = false) {
    if (!this.heroes.includes(hero)) return null;
    if (heroLevelRoom(hero) <= 0) return null; // nível máximo: nada é cobrado
    if (usePerk) {
      if (this.upgradePerks <= 0) return null;
      this.upgradePerks--;
    } else if (!this.wallet.spend(heroUpgradeCost(hero.level))) return null;
    // 0.9.10: +2 em Poder, Velocidade e Estamina a cada upgrade.
    hero.level++;
    const maxBefore = heroMaxEnergy(hero);
    for (const k of HERO_UPGRADE_STATS) hero.upgradeBonus[k] += HERO_UPGRADE_GAIN;
    // Estamina a mais: a Bateria cresce e a Energia atual sobe junto.
    hero.energy += heroMaxEnergy(hero) - maxBefore;
    return true;
  }

  get houseHeroes() {
    return this.heroes.filter((h) => h.location === HeroLocation.CASA);
  }
  // Cada casa tem um limite de heróis (Quarto Comunitário 4 ... Ilha 15).
  get hasHouseRoom() {
    return this.house.owned && this.houseHeroes.length < this.house.capacity;
  }
  // Heróis além do limite da casa voltam para o Descanso (ex.: saves antigos).
  fitHouseCapacity() {
    const extra = this.houseHeroes.slice(this.house.capacity);
    for (const h of extra) this.sendToReserve(h, h.autoRest);
  }
  upgradeHouse() {
    return this.house.upgrade(this.wallet);
  }

  // Só é possível alocar heróis na casa depois de comprá-la.
  // auto = true: foi descansar sozinho (Bateria esgotada). Como no Descanso,
  // volta sozinho ao mapa com a Bateria 100% (se houver vaga), e o botão
  // Trabalho manda trabalhar antes disso.
  sendToHouse(hero, auto = false) {
    if (!this.hasHouseRoom || hero.location === HeroLocation.CASA) return false;
    releaseFocus(hero);
    hero.location = HeroLocation.CASA;
    hero.autoRest = auto;
    Object.assign(hero, { moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false });
    return true;
  }

  // Botão "Trabalho": o herói vai trabalhar no mapa (máx. 10). Basta ter
  // Energia para 1 bomba; não precisa esperar a Bateria encher.
  canSendToMap(hero) {
    return this.heroes.includes(hero) && hero.location !== HeroLocation.MAPA && !this.isMapFull && hasEnergyForBomb(hero);
  }

  sendToMap(hero) {
    if (!this.canSendToMap(hero)) return false;
    hero.location = HeroLocation.MAPA;
    hero.state = 'trabalhando';
    hero.autoRest = false;
    hero.thinkCooldown = 0;
    this.placeHeroRandomly(hero);
    return true;
  }

  // Energia recarregada por minuto. Passiva só descansando: 0,5 no Descanso,
  // a taxa do tier na Casa, 0 trabalhando no mapa. As habilidades de recarga
  // (Restauração, Regeneração Aprimorada/Master) valem em qualquer lugar, e a
  // Regeneração Acelerada multiplica o total.
  energyPerMinute(hero) {
    let base = 0;
    if (hero.location === HeroLocation.CASA) base = this.house.energyPerMinute;
    else if (hero.location === HeroLocation.RESERVA) base = REST_ENERGY_PER_MINUTE;
    const a = hero.abilities;
    const extra = (a.has(Ability.RESTAURACAO) ? ABILITY_VALUES.restauracaoPorMinuto : 0)
      + (a.has(Ability.REGEN_APRIMORADA) ? ABILITY_VALUES.regenAprimoradaPorMinuto : 0)
      + (a.has(Ability.REGEN_MASTER) ? ABILITY_VALUES.regenMasterPorMinuto : 0);
    // Regeneração Acelerada: +50% sobre tudo (mapa/Descanso/Casa + habilidades).
    // Upgrade da casa: na casa, o tempo de recarga cai 1% por nível.
    const houseSpeed = hero.location === HeroLocation.CASA ? this.house.speedMultiplier : 1;
    return (base + extra) * heroRegenMultiplier(hero) * houseSpeed;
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

  // Mapa concluído: conta, entrega as recompensas de mapa e soma na missão
  // semanal "SpeedRun de Mapa".
  completeMap() {
    this.mapsCompleted++;
    const n = this.mapsCompleted;
    for (const r of MAP_REWARDS) {
      if (n % r.every !== 0) continue;
      if (r.coins) {
        const got = this.earnCoins(r.coins);
        this.pushEvent(`🏁 ${n} mapas concluídos! +${got.toLocaleString('pt-BR')} moedas`);
      }
      if (r.heroAmong) {
        const rarity = r.heroAmong[Math.floor(this.rng() * r.heroAmong.length)];
        const { hero, place } = this.grantHero(randomHeroData(this.rng, rarity));
        this.pushEvent(`🏁 ${n} mapas concluídos! Novo herói ${hero.rarity}: ${hero.name}${placeNote(place)}`);
      }
      if (r.perks) {
        this.upgradePerks += r.perks;
        this.pushEvent(`🏁 ${n} mapas concluídos! +1 Perk de Upgrade de Herói grátis (você tem ${this.upgradePerks})`);
      }
    }
    this.trackMission(MissionCounter.MAPAS);
  }

  // Entrega uma recompensa de missão. Retorna um texto extra para o aviso.
  grantMissionReward(reward) {
    if (reward.coins) {
      const got = this.earnCoins(reward.coins);
      if (Math.abs(got - reward.coins) > 0.001) return ` (${got.toLocaleString('pt-BR')} moedas com bônus/debuff)`;
    }
    if (reward.spins) this.wheel.extraSpins += reward.spins;
    if (reward.hero) {
      const data = reward.hero === 'aleatorio' ? randomHeroData(this.rng) : randomHeroData(this.rng, reward.hero);
      const { hero, place } = this.grantHero(data);
      return `: ${hero.name} (${hero.rarity})${placeNote(place)}`;
    }
    return '';
  }

  // Missões semanais: soma no contador e entrega as etapas alcançadas.
  trackMission(counter, amount = 1) {
    for (const { mission: m, stage, final } of this.missions.add(counter, amount)) {
      const reward = stageRewardAt(m, stage);
      const extra = this.grantMissionReward(reward);
      this.pushEvent(`📜 ${m.label}: etapa ${stage}/${m.goals.length} concluída · ${missionRewardText(reward)}${extra}`);
      if (final) {
        const extraFinal = this.grantMissionReward(m.finalReward);
        this.pushEvent(`🏆 ${m.label} concluída! Recompensa: ${missionRewardText(m.finalReward)}${extraFinal}`);
      }
    }
  }

  // Dano em uma célula. Se destruir o objeto, as moedas dele vão para a carteira.
  // bomb: a bomba que causou o dano (Mais Ganho do dono: +10% de moedas no baú).
  damageAt(x, y, amount, bomb = null) {
    const result = this.map.damage(x, y, amount);
    if (result.destroyed) {
      const def = getObjectDef(result.object.type);
      const bonus = def.category === Category.BAU && bomb ? bomb.coinBonus || 0 : 0;
      // Renascer (0.9.11): debuff corta a base; Mais Ganho e o bônus do
      // Renascer somam por fora.
      const coins = Math.round((def.coins || 0) * this.gainMultiplier(bonus + this.rebirthBonus.coins) * 100) / 100;
      if (coins > 0) {
        this.wallet.add(coins);
        const text = `+${coins.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
        this.popups.push({ x, y, text, color: '#ffd84a', timer: COIN_POPUP_SECONDS });
        if (this.coinDrops.length < 40) this.coinDrops.push({ x, y });
        // Missão "Money! Money! Money!": moedas ganhas no mapa nesta semana.
        if (def.category === Category.BAU) this.trackMission(MissionCounter.MOEDAS, coins);
      }
      // Essência (0.9.10): todo baú dá entre 0,01 e 1,00.
      if (def.category === Category.BAU) {
        const essence = this.earnEssence((1 + Math.floor(this.rng() * 100)) / 100);
        this.popups.push({ x, y: y - 0.35, text: `+${essence.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, color: ESSENCE_COLOR, timer: COIN_POPUP_SECONDS });
      }
      // Só o baú de ouro (BauTier03) tem chance de dar um giro extra da Roleta.
      if (result.object.type === WHEEL_SPIN_DROP_TYPE && this.rng() < WHEEL_SPIN_DROP_CHANCE + this.rebirthBonus.spinTicket) {
        this.wheel.extraSpins++;
        this.popups.push({ x, y, text: '🎡 +1 Giro!', color: '#7ee8ff', timer: COIN_POPUP_SECONDS * 2, duration: COIN_POPUP_SECONDS * 2 });
        this.pushEvent('🎡 Um baú de ouro deu +1 giro na Roleta da Sorte!');
      }
      if (def.category === Category.DESTRUTIVO) {
        this.trackMission(MissionCounter.BLOCOS);
        // 0,1% de chance de cair um cupom de desconto para a Loja de heróis.
        if (this.rng() < COUPON_DROP_CHANCE + this.rebirthBonus.coupon) {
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

  // Nasce numa célula vazia: nunca em parede, Objeto_Destrutivo, baú, jaula
  // ou bomba; e, se houver espaço, longe de outro herói.
  placeHeroRandomly(hero) {
    const taken = new Set(this.mapHeroes.filter((h) => h !== hero).map((h) => this.map.index(h.x, h.y)));
    const free = [];
    const alone = [];
    for (let y = 0; y < this.map.rows; y++) {
      for (let x = 0; x < this.map.cols; x++) {
        if (!this.map.isEmpty(x, y) || this.bombAt(x, y)) continue;
        free.push({ x, y });
        if (!taken.has(this.map.index(x, y))) alone.push({ x, y });
      }
    }
    const pool = alone.length ? alone : free;
    const cell = pool[Math.floor(this.rng() * pool.length)];
    Object.assign(hero, { x: cell.x, y: cell.y, moveTo: null, progress: 0, path: [], plan: null });
    hero.lastActivity = this.time;
  }

  // ---------- Vigia de herói travado (0.9.7v) ----------
  // Um herói no mapa, com Energia, que fica HERO_STUCK_SECONDS sem colocar
  // bomba enquanto ainda há baús ou jaulas é destravado: a IA dele
  // recomeça do zero (alvo, rota, reservas) e a contagem de bombas é
  // conferida com as bombas que estão de fato no mapa. Se travar de novo
  // logo em seguida e estiver parado, ele também muda de lugar no mapa.
  // Também é usado quando a IA de um herói dá erro.
  recoverHero(hero, reason) {
    const standing = !hero.moveTo && !hero.path.length; // parado de fato (não só indo e voltando)
    releaseFocus(hero);
    hero.activeBombs = this.bombs.filter((b) => b.owner === hero).length;
    this.resyncPendingDamage();
    Object.assign(hero, { moveTo: null, progress: 0, path: [], plan: null, idle: false, waitingBomb: false, thinkCooldown: 0 });
    if (hero.state === 'descansando' && hasEnergyForBomb(hero)) hero.state = 'trabalhando';
    const again = hero.lastRecovery !== undefined && this.time - hero.lastRecovery < HERO_STUCK_SECONDS * 3;
    if ((again && standing) || reason === 'erro') this.placeHeroRandomly(hero);
    hero.lastRecovery = this.time;
    hero.lastActivity = this.time;
    this.recoveries = (this.recoveries || 0) + 1;
  }

  checkStuckHero(hero) {
    if (hero.lastActivity === undefined) hero.lastActivity = this.time;
    // A contagem de bombas do herói tem que bater com as bombas dele no mapa
    // (se "achar" que tem bombas no chão que não existem, ele para de bombar).
    if (hero.activeBombs > 0) {
      let owned = 0;
      for (const b of this.bombs) if (b.owner === hero) owned++;
      if (owned !== hero.activeBombs) hero.activeBombs = owned;
    }
    if (this.resetTimer !== null || !hasEnergyForBomb(hero) || !this.hasPriorityLeft()) {
      hero.lastActivity = this.time;
      return;
    }
    if (this.time - hero.lastActivity > HERO_STUCK_SECONDS) this.recoverHero(hero, 'parado');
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
    // Regeneração Explosiva: devolve 0,2 de Energia por bomba (x1,5 com Regeneração Acelerada).
    if (hero.abilities.has(Ability.REGEN_EXPLOSIVA)) {
      const back = ABILITY_VALUES.regenExplosivaPorBomba * heroRegenMultiplier(hero);
      hero.energy = Math.min(heroMaxEnergy(hero), Math.round((hero.energy + back) * 1e6) / 1e6);
    }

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
      coinBonus: hero.abilities.has(Ability.MAIS_GANHO) ? ABILITY_VALUES.maisGanhoBonus : 0,
      slide: null,
      reserved: [],
    };
    hero.activeBombs++;
    hero.lastActivity = this.time;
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

  // Refaz o dano reservado de todos os objetos a partir das bombas que estão
  // de fato no mapa (proteção: corrige qualquer reserva que tenha sobrado).
  resyncPendingDamage() {
    for (const o of this.map.cells) if (o) o.pending = 0;
    for (const b of this.bombs) for (const { obj, dmg } of b.reserved) obj.pending = (obj.pending || 0) + dmg;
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
      for (const { x, y, obj } of blast.hits) this.damageAt(x, y, this.bombDamageTo(bomb, obj), bomb);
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
    this.regenEnergy(hero, dt); // no mapa: só a recarga das habilidades

    if (hero.moveTo) {
      // Proteção (0.9.9i): progresso inválido volta a 0 em vez de travar o herói.
      if (!Number.isFinite(hero.progress) || hero.progress < 0) hero.progress = 0;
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
    if (!Number.isFinite(dt) || dt <= 0) return; // 0.9.9i: tempo inválido não anda o jogo
    this.time += dt;
    for (const bomb of [...this.bombs]) {
      // Uma bomba que explodiu em cadeia neste mesmo quadro já saiu da lista:
      // não pode continuar deslizando nem reservar dano de novo (0.9.9b: isso
      // deixava baús "já condenados" para a IA e travava o mapa).
      if (!this.bombs.includes(bomb)) continue;
      this.updateBomb(bomb, dt);
      if (bomb.timer <= 0) this.explode(bomb);
    }
    for (const e of this.explosions) e.timer -= dt;
    this.explosions = this.explosions.filter((e) => e.timer > 0);
    for (const p of this.popups) p.timer -= dt;
    this.popups = this.popups.filter((p) => p.timer > 0);
    for (const hero of this.mapHeroes) {
      // Um erro na IA de um herói não pode travar o jogo: ele é destravado
      // e o erro fica guardado para a interface mostrar.
      try {
        this.updateHero(hero, dt);
        this.checkStuckHero(hero);
      } catch (err) {
        this.errorLog.push({ time: Date.now(), where: `IA de ${hero.name}`, message: String((err && err.stack) || err) });
        if (this.errorLog.length > 20) this.errorLog.shift();
        this.recoverHero(hero, 'erro');
      }
      // Bateria esgotada: sai do mapa e vai descansar sozinho (libera a vaga):
      // na Casa, se o jogador tiver uma (recarrega mais rápido); senão, no Descanso.
      if (hero.state === 'descansando' || !hasEnergyForBomb(hero)) this.restAutomatically(hero);
    }
    for (const hero of this.houseHeroes) {
      this.regenEnergy(hero, dt);
      if (hero.autoRest && isBatteryFull(hero) && !this.isMapFull) this.sendToMap(hero);
    }
    for (const hero of this.reserveHeroes) {
      // Quem descansa sozinho vai para a Casa assim que o jogador tiver uma.
      if (hero.autoRest && this.hasHouseRoom) {
        this.sendToHouse(hero, true);
        continue;
      }
      this.regenEnergy(hero, dt);
      if (hero.autoRest && isBatteryFull(hero) && !this.isMapFull) this.sendToMap(hero);
    }
    this.autoAllocateFromDepot();
    this.runTrainer(dt);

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
