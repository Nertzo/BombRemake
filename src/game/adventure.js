// Parte da classe Game (src/game.js): Modo Aventura (0.9.92) — chaves,
// progresso das fases e recompensas. A partida em si é AdventureRun
// (src/adventure/run.js); as tabelas ficam em src/adventure/config.js.
// Os métodos entram em Game.prototype via mixIntoGame (mesma ordem de carregamento do index.html).

class GameAdventurePart {
  // Jornada em andamento (1.0.3): { heroId, hp, shield } ou null. Some se o
  // herói não estiver mais no Banco (reciclado, fundido...).
  get adventureJourney() {
    const j = this.adventure.journey;
    if (j && !this.heroes.some((h) => h.id === j.heroId)) this.adventure.journey = null;
    return this.adventure.journey || null;
  }

  // Milissegundos que faltam para o herói voltar à Aventura (0 = livre).
  adventureCooldownLeft(hero, now = Date.now()) {
    const until = hero && this.adventure.cooldowns[hero.id];
    if (!until) return 0;
    if (until <= now) { delete this.adventure.cooldowns[hero.id]; return 0; }
    return until - now;
  }

  // Herói do Banco, fora do descanso de 24 h, o mesmo da jornada (se houver)
  // e 1 Chave Vermelha.
  canStartAdventure(hero) {
    if (!hero || !this.heroes.includes(hero) || (this.redKeys || 0) <= 0) return false;
    const j = this.adventureJourney;
    if (j && j.heroId !== hero.id) return false;
    return this.adventureCooldownLeft(hero) === 0;
  }

  // Gasta 1 Chave Vermelha e começa a fase atual. Retorna a partida ou null.
  startAdventure(hero) {
    if (!this.canStartAdventure(hero)) return null;
    this.redKeys--;
    this.stats.adventureRuns = (this.stats.adventureRuns || 0) + 1;
    const j = this.adventureJourney;
    const carry = j ? { hp: j.hp, shield: j.shield } : null;
    const run = new AdventureRun({ hero, phase: this.adventure.phase, rng: this.rng, carry });
    this.adventure.journey = { heroId: hero.id, hp: run.player.hp, shield: run.player.shield };
    return run;
  }

  // Fim de uma partida. Morte: a Essência fica, a jornada acaba e o herói
  // descansa 24 h. Desistir (run.gaveUp): sem recompensa, a jornada segue.
  // Vitória: a fase avança e sai 1 caixa, que vai FECHADA para o Inventário
  // (1.0.0); o jogador abre lá, com "Abrir caixa". Retorna o resumo.
  finishAdventure(run) {
    const gaveUp = !!run.gaveUp;
    const died = run.state === 'lost' && !gaveUp;
    const out = { won: run.state === 'won', gaveUp, died, essence: gaveUp ? 0 : run.essence, kills: run.kills, phase: run.phase, tier: 0 };
    if (died) {
      this.adventure.journey = null;
      this.adventure.cooldowns[run.hero.id] = Date.now() + ADV_DEATH_COOLDOWN_MS;
    } else {
      this.adventure.journey = { heroId: run.hero.id, hp: run.player.hp, shield: run.player.shield };
    }
    if (out.essence > 0) this.essence.add(out.essence);
    if (!out.won) return out;
    this.adventure.phase = run.phase + 1;
    this.adventure.cleared = (this.adventure.cleared || 0) + 1;
    const tier = advRollBoxTier(this.rng);
    this.adventure.boxes[tier - 1] = (this.adventure.boxes[tier - 1] || 0) + 1;
    this.adventure.unopened[tier - 1] = (this.adventure.unopened[tier - 1] || 0) + 1;
    out.tier = tier;
    return out;
  }

  get unopenedBoxCount() {
    return this.adventure.unopened.reduce((s, n) => s + n, 0);
  }

  // Abre caixas fechadas (1.0.0). tier: 1 a 5, ou null = todas, de todos os tiers.
  // count: quantas (null = todas daquele tier). Itens vão para o Inventário;
  // sem espaço, o resto é reciclado em Essência. Retorna null se não houver
  // caixa ou se o Inventário estiver lotado.
  openLootBoxes(tier = null, count = null) {
    if (this.inventoryCount >= this.inventoryCapacity) return { error: 'inventory_full' };
    const tiers = tier ? [tier] : [1, 2, 3, 4, 5];
    const out = { boxes: [], items: [], stored: [], recycled: [], essence: 0, guaranteed: new Set() };
    for (const t of tiers) {
      let n = this.adventure.unopened[t - 1] || 0;
      if (count !== null) n = Math.min(n, count);
      for (let i = 0; i < n; i++) {
        const box = advOpenBox(t, this.rng);
        this.adventure.unopened[t - 1]--;
        out.boxes.push(box);
        box.items.forEach((item, k) => {
          if (k === box.guaranteed) out.guaranteed.add(item);
          out.items.push(item);
          if (this.addItem(item)) out.stored.push(item);
          else {
            const ess = itemRecycleEssence(item);
            this.essence.add(ess);
            out.essence += ess;
            out.recycled.push(item);
          }
        });
      }
    }
    return out.boxes.length ? out : null;
  }
}

mixIntoGame(GameAdventurePart);
