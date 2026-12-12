// Parte da classe Game (src/game.js): Recompensas: Roleta, fim de mapa, eventos e Missões Semanais.
// Os métodos entram em Game.prototype via mixIntoGame (mesma ordem de carregamento do index.html).

class GameRewardsPart {
  // Gira a roleta diária e já entrega o prêmio (moedas na carteira, herói
  // direto no mapa). Retorna { index, slice, coins, hero }, ou null se já girou hoje.
  spinWheel(now = new Date()) {
    const index = this.wheel.spin(this.rng, now);
    if (index === null) return null;
    const slice = WHEEL_SLICES[index]; // todas as fatias com a mesma chance
    this.stats.spins++;
    const result = { index, slice, coins: 0, hero: null, place: null, coupon: 0, perks: 0, spins: 0, essence: 0 };
    if (slice.type === WheelPrize.MOEDAS) {
      result.coins = this.earnCoins(slice.amount);
    } else if (slice.type === WheelPrize.CUPOM) {
      this.shop.addCoupon(slice.discount);
      this.stats.coupons++;
      result.coupon = slice.discount;
    } else if (slice.type === WheelPrize.PERK) {
      this.upgradePerks += slice.amount;
      this.stats.perks += slice.amount;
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
    this.stats.maps++;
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
        this.stats.perks += r.perks;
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
}

mixIntoGame(GameRewardsPart);
