// Parte da classe Game (src/game.js): Modo Aventura (0.9.92) — chaves,
// progresso das fases e recompensas. A partida em si é AdventureRun
// (src/adventure/run.js); as tabelas ficam em src/adventure/config.js.
// Os métodos entram em Game.prototype via mixIntoGame (mesma ordem de carregamento do index.html).

class GameAdventurePart {
  // Herói do Banco (trabalhando ou descansando) e 1 Chave Vermelha.
  canStartAdventure(hero) {
    return !!hero && this.heroes.includes(hero) && (this.redKeys || 0) > 0;
  }

  // Gasta 1 Chave Vermelha e começa a fase atual. Retorna a partida ou null.
  startAdventure(hero) {
    if (!this.canStartAdventure(hero)) return null;
    this.redKeys--;
    this.stats.adventureRuns = (this.stats.adventureRuns || 0) + 1;
    return new AdventureRun({ hero, phase: this.adventure.phase, rng: this.rng });
  }

  // Fim de uma partida (vitória ou derrota): a Essência dos inimigos fica.
  // Vitória: a fase avança e sai 1 caixa, que vai FECHADA para o Inventário
  // (1.0.0); o jogador abre lá, com "Abrir caixa". Retorna o resumo.
  finishAdventure(run) {
    const out = { won: run.state === 'won', essence: run.essence, kills: run.kills, phase: run.phase, tier: 0 };
    if (run.essence > 0) this.essence.add(run.essence);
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
