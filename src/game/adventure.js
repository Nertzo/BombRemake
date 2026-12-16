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
  // Vitória: a fase avança e sai 1 caixa (itens no Inventário; sem espaço,
  // o item é reciclado em Essência). Retorna o resumo.
  finishAdventure(run) {
    const out = { won: run.state === 'won', essence: run.essence, kills: run.kills, phase: run.phase, box: null, stored: [], recycled: [] };
    if (run.essence > 0) this.essence.add(run.essence);
    if (!out.won) return out;
    this.adventure.phase = run.phase + 1;
    this.adventure.cleared = (this.adventure.cleared || 0) + 1;
    const tier = advRollBoxTier(this.rng);
    const box = advOpenBox(tier, this.rng);
    this.adventure.boxes[tier - 1] = (this.adventure.boxes[tier - 1] || 0) + 1;
    for (const item of box.items) {
      if (this.addItem(item)) out.stored.push(item);
      else {
        const ess = itemRecycleEssence(item);
        this.essence.add(ess);
        out.recycled.push({ item, essence: ess });
      }
    }
    out.box = box;
    return out;
  }
}

mixIntoGame(GameAdventurePart);
