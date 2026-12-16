// Parte da classe Game (src/game.js): Laboratório e melhorias: Fusão, Evolução, Upgrade, Elevação, Re-Roll e Ascensão.
// Os métodos entram em Game.prototype via mixIntoGame (mesma ordem de carregamento do index.html).

// Fusão de raridade (1.0.5): só até Além. Celestial, Divino e Cósmico saem da
// Loja (garantia e sorte), não da Fusão.
const RARITY_FUSION_MAX = 'Além';

class GameLabPart {
  canFuse(left, right) {
    return !!left && !!right && left !== right && this.ownsHero(left) && this.ownsHero(right);
  }

  // Funde vários heróis da direita no da esquerda, um por um.
  // Retorna o total ganho, ou null se algum não puder ser fundido.
  // 0.9.9f: custa a soma de heroFusionCost dos heróis da direita.
  // 0.9.82: com o herói da esquerda, cada fusão sai 1% mais cara que a
  // anterior (heroFusionMultiplier), contando as que ele já recebeu.
  fusionCost(rights, left = null) {
    return rights.reduce((sum, r, i) => sum + Math.ceil(heroFusionCost(r) * heroFusionMultiplier(left, i)), 0);
  }

  fusionEssenceCost(rights) {
    return rights.reduce((sum, r) => sum + heroFusionEssenceCost(r), 0);
  }

  fuseMany(left, rights) {
    if (!rights.length || new Set(rights).size !== rights.length) return null;
    if (!rights.every((r) => this.canFuse(left, r))) return null;
    const essence = this.fusionEssenceCost(rights);
    if (this.essence.coins + 1e-9 < essence) return null;
    if (!this.wallet.spend(this.fusionCost(rights, left))) return null;
    if (essence) this.essence.spend(essence);
    const total = { poder: 0, velocidade: 0, estamina: 0 };
    for (const r of rights) {
      const gained = this.fuseHeroes(left, r);
      for (const k of FUSION_STATS) total[k] += gained[k];
    }
    this.stats.fusions++;
    this.stats.heroesFused += rights.length;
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
    left.fusionCount = (left.fusionCount || 0) + 1;
    this.removeOwnedHero(right);
    return gained;
  }

  // ---------- Laboratório · Fusão de raridade (0.9.89) ----------
  // 10 heróis da mesma raridade viram 1 herói NOVO, sorteado, da raridade
  // seguinte (sem herói principal). Em cascata até a raridade escolhida:
  // os heróis criados entram na raridade seguinte e são fundidos de novo.
  // Gasta primeiro os mais fracos; sobram os mais fortes. Custa moedas pela
  // raridade gastada e, do Além em diante, Essência pela raridade criada.
  // useBank: false = só heróis do Depósito; true = Depósito e Banco.
  // (Até a 0.9.88 isto se chamava Evolução e precisava de um herói principal.)
  rarityFusionPool(useBank = false) {
    return useBank ? [...this.depot, ...this.heroes] : [...this.depot];
  }

  // Plano para chegar à raridade `target`: { steps: [{ from, to, have, count }],
  // coins, essence, stop, final } — final = heróis `target` criados.
  planRarityFusion(target, useBank = false) {
    const ti = Rarity.indexOf(target);
    if (ti <= 0 || ti > Rarity.indexOf(RARITY_FUSION_MAX)) return null;
    const pool = this.rarityFusionPool(useBank);
    let coins = this.wallet.coins + 1e-9;
    let ess = this.essence.coins + 1e-9;
    const plan = { steps: [], coins: 0, essence: 0, stop: null, final: 0 };
    let carried = 0;
    for (let i = 0; i < ti; i++) {
      const r = Rarity[i];
      const have = pool.filter((h) => h.rarity === r).length + carried;
      let count = Math.floor(have / EVOLUTION_COST);
      const c = EVOLUTION_COIN_COST[r];
      const e = evolutionEssenceCost(r);
      const byCoins = Math.floor(coins / c);
      const byEss = e ? Math.floor(ess / e) : Infinity;
      if (byCoins < count || byEss < count) {
        plan.stop = byCoins < count ? 'moedas' : 'Essência';
        count = Math.min(count, byCoins, byEss);
      }
      coins -= count * c;
      ess -= count * e;
      plan.coins += count * c;
      plan.essence += count * e;
      plan.steps.push({ from: r, to: Rarity[i + 1], have, count });
      carried = count;
      if (plan.stop) break;
    }
    plan.final = plan.steps.length === ti ? carried : 0;
    return plan;
  }

  // Faz a Fusão em cascata até `target`. Retorna { steps, final, created } ou null.
  fuseRarity(target, useBank = false) {
    const plan = this.planRarityFusion(target, useBank);
    if (!plan || !plan.steps.some((st) => st.count)) return null;
    const power = (h) => FUSION_STATS.reduce((s, k) => s + heroStat(h, k), 0);
    const done = [];
    let created = [];
    for (const step of plan.steps) {
      if (!step.count) { done.push({ ...step }); created = []; continue; }
      const list = this.rarityFusionPool(useBank).filter((h) => h.rarity === step.from)
        .sort((a, b) => power(a) - power(b) || a.id - b.id); // mais fracos primeiro
      let n = 0;
      created = [];
      for (let k = 0; k < step.count; k++) {
        const group = list.slice(k * EVOLUTION_COST, (k + 1) * EVOLUTION_COST);
        const essCost = evolutionEssenceCost(step.from);
        if (group.length < EVOLUTION_COST || this.essence.coins + 1e-9 < essCost
          || !this.wallet.spend(EVOLUTION_COIN_COST[step.from])) break;
        if (essCost) this.essence.spend(essCost);
        for (const h of group) this.removeOwnedHero(h);
        // O herói novo fica no Depósito (onde os 10 saíram) para seguir na cascata;
        // com o Banco incluído, vai para onde houver vaga, como qualquer herói ganho.
        const data = randomHeroData(this.rng, step.to);
        let hero;
        if (!useBank) {
          hero = createHero(data);
          this.addToDepot(hero);
          this.stats.heroesObtained++;
          this.stats.heroesByRarity[hero.rarity] = (this.stats.heroesByRarity[hero.rarity] || 0) + 1;
        } else {
          hero = this.grantHero(data).hero;
        }
        created.push(hero);
        this.stats.evolutions++;
        n++;
      }
      done.push({ ...step, count: n });
      if (n < step.count) break;
    }
    const final = done.length === plan.steps.length ? done[done.length - 1].count : 0;
    return { steps: done, final, created: final ? created : [] };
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
    if (this.essence.coins + 1e-9 < evolutionEssenceCost(main.rarity)) return false;
    return sacrifices.every((h) => h !== main && this.ownsHero(h) && h.rarity === main.rarity);
  }

  evolveHero(main, sacrifices) {
    if (!this.canEvolve(main, sacrifices)) return null;
    const essenceCost = evolutionEssenceCost(main.rarity);
    if (!this.wallet.spend(EVOLUTION_COIN_COST[main.rarity])) return null;
    if (essenceCost) this.essence.spend(essenceCost);
    for (const h of sacrifices) this.removeOwnedHero(h);
    this.stats.evolutions++;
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
    stripArtifactAbilities(main);
    main.abilities = new Set(fillAbilities([...main.abilities], def.abilityCount, this.rng));
    syncArtifactAbilities(main, this.rng);
    clampHeroStats(main);
    main.energy = Math.min(heroMaxEnergy(main), main.energy + (heroMaxEnergy(main) - before));
    return { from, to };
  }

  canUpgradeHero(hero) {
    if (heroLevelRoom(hero) <= 0) return false;
    return this.upgradePerks > 0 || this.wallet.coins + 1e-9 >= heroUpgradeCost(hero.level);
  }

  // Elevação (0.9.9g): +1 Estrela (até 25 desde a 0.9.10). Cada Estrela dá +50 de nível
  // máximo. Custa Essência desde a 0.9.33: 50, 100, 150… (+50 por Estrela).
  // As Estrelas são do herói: não passam para outro na Fusão ou Evolução.
  elevateHero(hero) {
    if (!this.ownsHero(hero)) return false;
    const cost = heroElevationCost(hero);
    if (cost === null || !this.essence.spend(cost)) return false;
    hero.stars = (hero.stars || 0) + 1;
    this.stats.elevations++;
    return true;
  }

  // Re-Roll de Habilidade (0.9.12): troca todas as habilidades por outras
  // sorteadas, no número da raridade. Custa 15 moedas e dobra a cada Re-Roll
  // do herói. Retorna as habilidades antigas, ou null.
  rerollAbilities(hero) {
    if (!this.ownsHero(hero)) return null;
    if (!this.wallet.spend(heroRerollCost(hero))) return null;
    const old = [...hero.abilities];
    stripArtifactAbilities(hero); // as extras dos Artefatos são sorteadas de novo depois
    hero.abilities = new Set(fillAbilities([], RARITY_DEFS[hero.rarity].abilityCount, this.rng));
    syncArtifactAbilities(hero, this.rng);
    this.unstickHero(hero); // perdeu Atravessar Bloco dentro de um bloco
    hero.rerolls = (hero.rerolls || 0) + 1;
    this.stats.rerolls++;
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
    this.stats.ascensions++;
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
      const key = this.upgradeHero(hero, usePerk);
      if (!key) break;
      out.done++;
      out.gains[key] += HERO_UPGRADE_GAIN;
      if (usePerk) out.perksUsed++;
      else out.coinsSpent += heroUpgradeCost(hero.level - 1);
    }
    return out;
  }

  // Upgrade (0.9.9d): até o nível 100. Custa 3 moedas no Nv. 1 e +1 por
  // nível (0.9.81: +6% por nível); sobe 1 nível e dá +1 em um atributo sorteado (0.9.81; entre a 0.9.10 e a 0.9.80 era +2 em todos;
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
    // 0.9.81: +1 em um atributo sorteado (Poder, Velocidade ou Estamina).
    hero.level++;
    this.stats.upgrades++;
    const maxBefore = heroMaxEnergy(hero);
    const key = HERO_UPGRADE_STATS[Math.floor(this.rng() * HERO_UPGRADE_STATS.length)];
    hero.upgradeBonus[key] += HERO_UPGRADE_GAIN;
    // Estamina a mais: a Bateria cresce e a Energia atual sobe junto.
    hero.energy += heroMaxEnergy(hero) - maxBefore;
    return key;
  }
}

mixIntoGame(GameLabPart);
