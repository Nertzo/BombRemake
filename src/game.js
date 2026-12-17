// Estado e regras da partida: heróis, bombas, explosões e o tempo.

const BOMB_FUSE_SECONDS = 5;        // tempo até a bomba explodir
const EXPLOSION_VISUAL_SECONDS = 0.55; // só visual: o raio cresce e depois afina até sumir
const KICK_TILES_PER_SECOND = 8;    // velocidade da bomba arremessada (provisório)
// Recuperação passiva de Energia: só para quem está descansando (0,5/min no
// Descanso; na Casa, a taxa do tier). Trabalhando no mapa não há recarga
// passiva (0.9.2v), só a das habilidades.
// A Bateria e o custo da bomba ficam em heroes.js (staminaToEnergy, ENERGY_PER_BOMB).
// Descanso (0.9.38): 0,5% da Bateria máxima por minuto (~3h20 do zero ao cheio).
const REST_RECHARGE_PCT = 0.005;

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
const DEPOT_LIMIT = 10000;                 // máximo de heróis no Depósito (0.9.90; antes 1.000, e 300 até a 0.9.8v)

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
  { every: 15, heroAmong: ['Comum', 'Incomum'] },
  { every: 25, perks: 1 },
  { every: 50, coins: 100 },
  { every: 100, heroAmong: ['Raro', 'Lendário', 'Imortal'] },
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
    this.coinsSinceRebirth = 0; // moedas ganhas desde o último Renascer (debuff, 0.9.38)
    // Treinador (0.9.14): owned = comprado; active = ligado.
    // 0.9.16: arrivals = heróis que chegaram ao Depósito desde a última
    // validação; batch = quantos disparam a validação; filters = o que ele olha.
    this.trainer = { owned: false, active: true, swaps: 0, arrivals: 0, batch: TRAINER_DEFAULT_BATCH, filters: defaultTrainerFilters(), pending: false, autoEquip: true };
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
    this.redKeys = 0;       // Chaves Vermelhas (0.9.92): pagam partidas do Modo Aventura
    this.adventure = { phase: 1, cleared: 0, boxes: [0, 0, 0, 0, 0], unopened: [0, 0, 0, 0, 0], journey: null, cooldowns: {}, inRun: null }; // progresso do Modo Aventura
    this.cagedHeroes = [];  // heróis das jaulas quebradas, esperando "Libertar"
    this.depot = [];        // heróis guardados no Depósito (até DEPOT_LIMIT)
    this.inventory = createInventory(); // Inventário de itens (0.9.46)
    // Compra da Loja que passou do espaço livre: dados dos heróis sorteados,
    // esperando o jogador escolher quais excluir.
    this.pendingPurchase = null;
    this.missions = new WeeklyMissions();
    this.chestBreaks = {};  // baús quebrados por tipo nesta sessão (resumo ao voltar, 0.9.33)
    this.upgradePerks = 0;
    // Estatísticas (0.9.34): moedas e Essência ganhas/gastas vêm da carteira.
    this.stats = createStats();
    this.wallet.onAdd = (v) => { this.stats.coinsEarned += v; this.coinsSinceRebirth += v; };
    this.wallet.onSpend = (v) => { this.stats.coinsSpent += v; };
    this.essence.onAdd = (v) => { this.stats.essenceEarned += v; };
    this.essence.onSpend = (v) => { this.stats.essenceSpent += v; };  // Perks de Upgrade de Herói grátis (a cada 25 mapas)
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

  // Raridade de Baú, Chance de Baú e Chance de Jaula valem para o próximo
  // mapa. Chance de Baú e de Jaula contam uma vez só (0.9.39), se algum herói
  // trabalhando no mapa tiver a habilidade. Raridade de Baú (0.9.42) soma por
  // herói: +50% na chance dos baús Tier 2 a 5 para cada um.
  spawnBonuses() {
    const count = (ability) => (this.mapHeroes.some((h) => h.abilities.has(ability)) ? 1 : 0);
    const each = (ability) => this.mapHeroes.filter((h) => h.abilities.has(ability)).length;
    return {
      raridadeBau: each(Ability.RARIDADE_BAU) * ABILITY_VALUES.raridadeBauBonus,
      chanceBau: count(Ability.CHANCE_BAU) * ABILITY_VALUES.chanceBauBonus,
      chanceJaula: count(Ability.CHANCE_JAULA) * ABILITY_VALUES.chanceJaulaBonus,
    };
  }

  newMap() {
    this.map = new GameMap();
    this.mapBonuses = this.spawnBonuses();
    populateMap(this.map, this.rng, { ...this.mapBonuses, redKeys: this.redKeys || 0 }); // 1.0.4: limite de chaves
    scaleMapHp(this.map, mapHpMultiplier(this.mapsCompleted));
    this.map.theme = randomMapTheme();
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
    this.stats.playSeconds += dt;
    this.tickIncomeLog(dt); // ritmo recente para o progresso offline (0.9.85)
    // Segundos de herói no mapa com Energia para bombas (gasto por segundo trabalhando).
    let working = 0;
    for (const h of this.mapHeroes) if (hasEnergyForBomb(h)) working++;
    this.recordIncome('workSec', working * dt);
    if (this.wallet.coins > this.stats.bestCoins) this.stats.bestCoins = this.wallet.coins;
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
      // Favorito descansando fora (casa estava cheia de favoritos): tenta de novo.
      if (hero.autoRest && hero.houseFavorite && this.sendFavoriteToHouse(hero)) continue;
      this.regenEnergy(hero, dt);
      if (hero.autoRest && isBatteryFull(hero) && !this.isMapFull) this.sendToMap(hero);
    }
    // 0.9.91: o Depósito não preenche mais vagas do Banco sozinho; só o
    // Treinador (runTrainer) ou o jogador (Alocar). Loja, jaula e recompensas
    // já entregam heróis no Banco primeiro.
    this.runTrainer(dt);

    // Todos os baús e jaulas destruídos: mapa concluído. Gera um novo sozinho
    // (depois das últimas bombas explodirem).
    if (this.resetTimer === null) {
      if (this.bombs.length === 0 && !this.hasPriorityLeft()) {
        this.resetTimer = MAP_RESET_DELAY_SECONDS;
        this.completeMap();
        this.recordIncome('maps');
      }
    } else {
      this.resetTimer -= dt;
      if (this.resetTimer <= 0) this.newMap();
    }
  }
}

// A classe Game é dividida em partes (src/game/*.js). Cada parte é uma classe
// auxiliar cujos métodos (e getters) são copiados para Game.prototype.
function mixIntoGame(cls) {
  for (const [key, desc] of Object.entries(Object.getOwnPropertyDescriptors(cls.prototype))) {
    if (key === 'constructor') continue;
    if (Object.prototype.hasOwnProperty.call(Game.prototype, key)) throw new Error(`Game.${key} definido duas vezes`);
    Object.defineProperty(Game.prototype, key, desc);
  }
}
