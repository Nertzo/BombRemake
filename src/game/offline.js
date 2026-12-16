// Parte da classe Game (src/game.js): ritmo recente e progresso offline instantâneo (0.9.85).
// Os métodos entram em Game.prototype via mixIntoGame (mesma ordem de carregamento do index.html).
//
// Enquanto o jogo roda, cada minuto de jogo vira um registro do que os heróis
// produziram (moedas e Essência na base, com o bônus médio, mapas, baús por
// tipo, blocos, jaulas, cupons, giros e Perks), da Energia que gastaram em
// bombas e do tempo que passaram trabalhando. Os últimos 180 minutos ficam no
// save.
//
// Ao voltar, o tempo fora é entregue na hora, em vez de simular o jogo passo
// a passo (que levava minutos para 24 horas):
//   1. Produção por Energia: o que os heróis produzem para cada ponto de
//      Energia gasto (não depende de estarem trabalhando ou descansando).
//   2. Energia do tempo fora: a Bateria atual dos heróis do Banco mais o que
//      eles gastam em ciclos de trabalhar e recarregar (descanso ou Casa),
//      respeitando as 10 vagas do mapa.
//   3. Produção = produção por Energia × Energia do tempo fora.
// As recompensas que dependem de contagem (mapas, missões, heróis de jaula)
// passam pelas mesmas funções do jogo normal.

const RATE_LOG_MINUTES = 180;          // ritmo dos últimos 180 minutos de jogo
const RATE_MIN_MINUTES = 10;           // menos que isso: simula um pedaço antes
const OFFLINE_ESTIMATE_SLICES = 48;    // fatias: o debuff do Renascer muda ao longo do tempo
const CHEST_TYPES_ORDER = ['BauTier01', 'BauTier02', 'BauTier03', 'BauTier04', 'BauTier05'];
const INCOME_FIELDS = ['coinBase', 'coinBonusW', 'essBase', 'essBonusW', 'maps', 'blocks', 'cages', 'coupons', 'spins', 'perks', 'energy', 'workSec', 'hpW', 'keys'];

function emptyIncomeMinute() {
  const m = { chests: [0, 0, 0, 0, 0] };
  for (const k of INCOME_FIELDS) m[k] = 0;
  return m;
}

// Formato compacto no save: um array de números por minuto.
function packIncomeMinute(m) {
  const r = (v) => Math.round(v * 100) / 100;
  return [...INCOME_FIELDS.map((k) => r(m[k] || 0)), ...m.chests];
}
function unpackIncomeMinute(a) {
  if (!Array.isArray(a) || a.length !== INCOME_FIELDS.length + 5) return null;
  const n = a.map((v) => Number(v) || 0);
  const m = { chests: n.slice(INCOME_FIELDS.length) };
  INCOME_FIELDS.forEach((k, i) => { m[k] = n[i]; });
  return m;
}

class GameOfflinePart {
  // Chamado pelo combate e pelo loop: soma no minuto atual (não durante a entrega offline).
  recordIncome(kind, amount = 1, bonus = 0) {
    if (this.estimatingOffline) return;
    const m = this.incomeMinute || (this.incomeMinute = emptyIncomeMinute());
    if (kind === 'coins') { m.coinBase += amount; m.coinBonusW += amount * bonus; }
    else if (kind === 'essence') { m.essBase += amount; m.essBonusW += amount * bonus; }
    else if (kind === 'chest') { const i = CHEST_TYPES_ORDER.indexOf(amount); if (i >= 0) m.chests[i]++; }
    else if (m[kind] !== undefined) m[kind] += amount;
  }

  // Fecha um minuto a cada 60 segundos de jogo.
  tickIncomeLog(dt) {
    this.incomeClock = (this.incomeClock || 0) + dt;
    if (this.incomeClock < 60) return;
    this.incomeClock -= 60;
    this.rateLog = this.rateLog || [];
    this.rateLog.push(this.incomeMinute || emptyIncomeMinute());
    if (this.rateLog.length > RATE_LOG_MINUTES) this.rateLog.splice(0, this.rateLog.length - RATE_LOG_MINUTES);
    this.incomeMinute = emptyIncomeMinute();
  }

  get rateLogMinutes() {
    return (this.rateLog || []).length;
  }

  // Soma dos minutos registrados (ou null se ainda não há).
  incomeTotals() {
    const log = this.rateLog || [];
    if (!log.length) return null;
    const sum = emptyIncomeMinute();
    for (const m of log) {
      for (const k of INCOME_FIELDS) sum[k] += m[k] || 0;
      m.chests.forEach((v, i) => { sum.chests[i] += v; });
    }
    sum.seconds = log.length * 60;
    return sum;
  }

  // Energia que os heróis do Banco gastam em `seconds` fora. Simula só a
  // Bateria de cada herói, em passos de 1 minuto: no mapa gasta `spend` por
  // segundo até esvaziar; aí descansa (na Casa, se houver vaga) até encher e
  // volta ao mapa, com no máximo 10 no mapa. Devolve { energy, heroes }, com
  // a Energia final de cada herói.
  offlineEnergyBudget(seconds, spend) {
    const STEP = 60;
    const houseCap = this.house.owned ? this.house.capacity : 0;
    const sim = this.heroes.map((h) => ({
      hero: h, e: h.energy, max: heroMaxEnergy(h), cost: heroBombCost(h),
      at: h.location, auto: h.location === HeroLocation.MAPA || h.autoRest,
    }));
    const regen = (x) => this.energyPerMinute(x.hero, x.at) / 60;
    let total = 0;
    for (let t = 0; t < seconds; t += STEP) {
      const dt = Math.min(STEP, seconds - t);
      let onMap = sim.filter((x) => x.at === HeroLocation.MAPA).length;
      let inHouse = sim.filter((x) => x.at === HeroLocation.CASA).length;
      for (const x of sim) {
        if (x.at === HeroLocation.MAPA) {
          const use = Math.min(x.e, spend * dt);
          x.e -= use;
          total += use;
          if (x.e < x.cost) { // sem Energia: vai descansar
            x.at = inHouse < houseCap ? HeroLocation.CASA : HeroLocation.RESERVA;
            if (x.at === HeroLocation.CASA) inHouse++;
            onMap--;
          }
        } else if (x.at === HeroLocation.CASA || x.at === HeroLocation.RESERVA) {
          x.e = Math.min(x.max, x.e + regen(x) * dt);
          if (x.auto && x.e >= x.max && onMap < MAP_ACTIVE_LIMIT) {
            if (x.at === HeroLocation.CASA) inHouse--;
            x.at = HeroLocation.MAPA;
            onMap++;
          }
        }
      }
    }
    return { energy: total, heroes: sim };
  }

  // Entrega `seconds` de jogo na hora. Retorna os segundos entregues.
  applyOfflineEstimate(seconds) {
    const t = this.incomeTotals();
    if (!t || seconds <= 0) return 0;
    // Energia gasta no tempo fora (ciclos de Bateria) e produção por Energia.
    let budget = null;
    let energy;
    if (t.energy > 0 && t.workSec > 0) {
      budget = this.offlineEnergyBudget(seconds, t.energy / t.workSec);
      energy = budget.energy;
    } else {
      energy = 0; // sem bombas registradas: nada a entregar
    }
    if (!(energy > 0)) return seconds;
    const coinBonus = t.coinBase ? t.coinBonusW / t.coinBase : 0;
    const essBonus = t.essBase ? t.essBonusW / t.essBase : 0;
    const loggedHp = t.hpW > 0 ? t.hpW / t.energy : 1; // vida média dos mapas no registro
    this.estimatingOffline = true;
    // Arredonda sorteando a parte quebrada (2,3 vira 2 ou 3; em média 2,3).
    const count = (x) => { const f = Math.floor(x); return f + (this.rng() < x - f ? 1 : 0); };
    try {
      let chestCoins = 0;
      const acc = { blocks: 0, cages: 0, coupons: 0, spins: 0, perks: 0, keys: 0, chests: [0, 0, 0, 0, 0] };
      for (let i = 0; i < OFFLINE_ESTIMATE_SLICES; i++) {
        // A vida dos objetos cresce 1% por mapa: rende menos por Energia a cada mapa.
        const hpFactor = loggedHp / mapHpMultiplier(this.mapsCompleted);
        const part = (energy / OFFLINE_ESTIMATE_SLICES / t.energy) * hpFactor;
        // gainMultiplier lê o debuff do Renascer de agora: ele sobe junto com as moedas.
        const coins = Math.round(t.coinBase * part * this.gainMultiplier(coinBonus) * 100) / 100;
        if (coins > 0) { this.wallet.add(coins); chestCoins += coins; }
        const ess = Math.round(t.essBase * part * this.gainMultiplier(essBonus) * 100) / 100;
        if (ess > 0) this.essence.add(ess);
        const maps = count(t.maps * part);
        for (let k = 0; k < maps; k++) this.completeMap();
        for (const k of ['blocks', 'cages', 'coupons', 'spins', 'perks', 'keys']) acc[k] += t[k] * part;
        t.chests.forEach((v, c) => { acc.chests[c] += v * part; });
      }
      let chests = 0;
      CHEST_TYPES_ORDER.forEach((type, i) => {
        const n = count(acc.chests[i]);
        if (!n) return;
        chests += n;
        this.chestBreaks[type] = (this.chestBreaks[type] || 0) + n;
        this.stats.chests[type] = (this.stats.chests[type] || 0) + n;
      });
      if (chests) this.trackMission(MissionCounter.BAUS, chests);
      if (chestCoins) this.trackMission(MissionCounter.MOEDAS, chestCoins);
      const blocks = count(acc.blocks);
      if (blocks) { this.stats.blocks += blocks; this.trackMission(MissionCounter.BLOCOS, blocks); }
      const cages = count(acc.cages);
      for (let k = 0; k < cages; k++) this.cagedHeroes.push(randomHeroData(this.rng, rollRarity(this.rng)));
      if (cages) { this.stats.cages += cages; this.trackMission(MissionCounter.JAULAS, cages); }
      const coupons = count(acc.coupons);
      for (let k = 0; k < coupons; k++) this.shop.addCoupon(rollCoupon(this.rng));
      this.stats.coupons += coupons;
      const spins = count(acc.spins);
      this.wheel.extraSpins += spins;
      // Baú Vermelho (0.9.92): com 5 chaves ele para de aparecer (1.0.4).
      const keys0 = this.redKeys || 0;
      this.redKeys = Math.max(keys0, Math.min(RED_KEY_CAP, keys0 + count(acc.keys)));
      this.stats.redKeys += this.redKeys - keys0;
      const perks = count(acc.perks);
      this.upgradePerks += perks;
      this.stats.perks += perks;
      // A Bateria de cada herói fica como terminou no cálculo.
      for (const x of budget.heroes) x.hero.energy = Math.max(0, Math.min(x.max, x.e));
      // Quem descansou e encheu volta ao mapa sozinho (como no jogo normal).
      for (const hero of [...this.houseHeroes, ...this.reserveHeroes]) {
        if (hero.autoRest && isBatteryFull(hero) && !this.isMapFull) this.sendToMap(hero);
      }
      this.stats.playSeconds += seconds;
    } finally {
      this.estimatingOffline = false;
    }
    return seconds;
  }
}

mixIntoGame(GameOfflinePart);
